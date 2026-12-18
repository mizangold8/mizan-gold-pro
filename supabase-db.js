// طبقة البيانات السحابية بـ Supabase — مزامنة كاملة (رفع/تنزيل) لجداول mg_* مع المحل الافتراضي.
// أي فشل يُسجَّل بوضوح في الكونسول ويُعاد في نتائج الدوال (لا أخطاء صامتة)،
// والتطبيق يظل يعمل بالنسخة المحلية (LocalStorage) عند أي انقطاع.
(function () {
    'use strict';

    let client = null;
    // معرّف المحل الفعلي: من بروفايل المستخدم الداخل (mg_profiles.store_id)، وإن غاب (مالك البرنامج مثلًا) من جدول المحلات،
    // والرجوع للمحل الافتراضي في آخر الحالات.
    let activeStoreId = null;
    // التحميل بالصفحات: لا يوجد أي حد أقصى صامت لعدد الحركات، وأي قراءة جزئية لا تُبنى عليها أي عملية حذف سحابي.
    const PAGE_SIZE = 500;
    const MAX_PAGE_ROWS = 100000;

    const ACCOUNT_TYPES = ['عميل', 'تاجر', 'أبونيه', 'ورشة', 'خزينة'];
    const GOLD_CATEGORIES = ['السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر', 'سبائك فضة', 'كسر فضة'];
    const SILVER_PURITIES = [999, 958, 925, 900];
    const KARATS = [24, 21, 18, 14];
    const TX_TYPES = ['بيع', 'شراء', 'فاتورة مبيعات', 'قبض نقدى', 'صرف نقدى', 'تسليم أبونيه', 'استلام أبونيه', 'تسليم ورشة', 'استلام ورشة'];
    const PAYMENT_METHODS = ['نقدى', 'محفظة إلكترونية', 'بنكى', 'ذهب'];

    function cfg() { return window.MIZAN_SUPABASE; }
    function storeId() { return activeStoreId || cfg().defaultStoreId; }
    function isUuid(value) {
        return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
    }

    // معرّف UUID ثابت مشتق من معرّف قديم غير صالح — نفس المدخل يعطي نفس الـUUID دائمًا،
    // فالبيانات القديمة تترفع من غير ما نغيّر معرّفاتها المحلية ولا ارتباطاتها.
    function stableUuidFrom(value) {
        const text = String(value === undefined || value === null ? '' : value);
        let h1 = 0x811c9dc5, h2 = 0x01000193, h3 = 0x9e3779b9, h4 = 0x85ebca6b;
        for (let i = 0; i < text.length; i++) {
            const c = text.charCodeAt(i);
            h1 = (h1 ^ c) * 16777619 >>> 0;
            h2 = (h2 + c * (i + 7)) >>> 0;
            h3 = (h3 ^ (c << (i % 5))) * 2246822519 >>> 0;
            h4 = (h4 + (c * (i + 13)) ^ (h4 >>> 5)) >>> 0;
        }
        const hex = function (n, len) { return (n >>> 0).toString(16).padStart(8, '0').slice(0, len); };
        const a = hex(h1, 8);
        const b = hex(h2, 4);
        const c = '4' + hex(h3, 3);
        const d = ((parseInt(hex(h4, 2), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0') + hex(h4 >>> 8, 2);
        const e = hex(h3, 8) + hex(h4, 4).slice(0, 4);
        return a + '-' + b + '-' + c + '-' + d + '-' + e;
    }

    function syncId(value) {
        return isUuid(value) ? value : stableUuidFrom(value);
    }

    function plainFromPiastres(piastres) {
        const neg = piastres < 0n;
        const abs = neg ? -piastres : piastres;
        return (neg ? '-' : '') + (abs / 100n).toString() + '.' + (abs % 100n).toString().padStart(2, '0');
    }

    function plainMoney(value, label) {
        if (!window.GoldMath) throw new Error('مكتبة الحسابات الدقيقة (gold-math.js) غير محمّلة');
        let v = value;
        if (typeof v === 'string') v = v.replace(/,/g, '').replace('ج.م', '').trim();
        if (v === undefined || v === null || v === '') v = 0;
        return plainFromPiastres(window.GoldMath.parseScaledDecimal(v, 2, label || 'المبلغ'));
    }

    function plainGrams(value, label) {
        if (!window.GoldMath) throw new Error('مكتبة الحسابات الدقيقة (gold-math.js) غير محمّلة');
        let v = value;
        if (typeof v === 'string') v = v.replace(/,/g, '').trim();
        if (v === undefined || v === null || v === '') v = 0;
        return window.GoldMath.formatGrams(window.GoldMath.parseScaledDecimal(v, 3, label || 'الوزن بالجرام'));
    }

    function plainFromScaled(scaled) {
        if (!window.GoldMath) throw new Error('مكتبة الحسابات الدقيقة (gold-math.js) غير محمّلة');
        return plainFromPiastres(window.GoldMath.divRoundHalfUp(scaled, window.GoldMath.MONEY_SCALE));
    }

    // مهلة شبكة حقيقية: أي طلب لـSupabase يتقطع بعد 25 ثانية بدل ما يعلّق الشاشة في «جارٍ التحقق».
    const NETWORK_TIMEOUT_MS = 25000;
    function fetchWithTimeout(input, init) {
        try {
            const controller = new AbortController();
            const timer = setTimeout(function () { controller.abort(); }, NETWORK_TIMEOUT_MS);
            const options = Object.assign({}, init || {}, { signal: controller.signal });
            return window.fetch(input, options).then(function (response) {
                clearTimeout(timer);
                return response;
            }, function (error) {
                clearTimeout(timer);
                throw error;
            });
        } catch (error) {
            return Promise.reject(error);
        }
    }

    function createClientOnce() {
        if (!cfg()) throw new Error('إعدادات Supabase غير موجودة (ملف supabase-config.js غير محمّل)');
        if (!window.supabase || typeof window.supabase.createClient !== 'function') {
            throw new Error('مكتبة Supabase JS غير محمّلة من CDN');
        }
        if (!client) client = window.supabase.createClient(cfg().url, cfg().anonKey, { global: { fetch: fetchWithTimeout } });
        return client;
    }

    // مصدر محل المستخدم: profile (من بروفايله) أو stores (من جدول المحلات) أو default (المحل الافتراضي).
    let storeSource = 'default';

    // محل المستخدم الداخل من بروفايله في mg_profiles — لا محل ثابت مشترك بين كل المحلات.
    // مالك البرنامج (program_owner) قيد mg_profiles_check بيمنع إن يكون له store_id، فمحله بيتحدد من جدول المحلات:
    // المحل الافتراضي إن كان موجودًا، وإلا أقدم محل مسجَّل — من غير الاعتماد على profiles.store_id.
    async function resolveStoreFromStores(c) {
        const { data, error } = await c
            .from(cfg().tables.stores)
            .select('id,name,created_at')
            .order('created_at', { ascending: true })
            .limit(5);
        if (error) {
            console.error('تعذّر قراءة جدول المحلات لتحديد محل الحساب — سيُستخدم المحل الافتراضي:', error);
            return null;
        }
        const list = (Array.isArray(data) ? data : (data ? [data] : [])).filter(function (row) { return row && isUuid(row.id); });
        if (!list.length) {
            console.warn('جدول المحلات فاضي — سيُستخدم المحل الافتراضي:', cfg().defaultStoreId);
            return null;
        }
        const preferred = list.filter(function (row) { return row.id === cfg().defaultStoreId; })[0];
        const chosen = preferred || list[0];
        console.info('البروفايل بدون store_id — تم تحديد المحل من جدول المحلات:', chosen.name, '| store_id:', chosen.id);
        return chosen.id;
    }

    async function resolveStoreId(c) {
        activeStoreId = null;
        storeSource = 'default';
        let userId = null;
        try {
            const sessionRes = await c.auth.getSession();
            const session = sessionRes && sessionRes.data ? sessionRes.data.session : null;
            userId = session && session.user ? session.user.id : null;
        } catch (sessionError) {
            console.error('تعذّر قراءة جلسة تسجيل الدخول لتحديد محل المستخدم:', sessionError);
            return null;
        }
        if (!userId) return null;
        const { data: profile, error } = await c
            .from(cfg().tables.profiles)
            .select('store_id,role')
            .eq('id', userId)
            .maybeSingle();
        if (error) {
            console.error('تعذّر قراءة بروفايل المستخدم لتحديد المحل — سيُجرَّب جدول المحلات:', error);
            const fromStores = await resolveStoreFromStores(c);
            if (fromStores) { activeStoreId = fromStores; storeSource = 'stores'; }
            return activeStoreId;
        }
        if (profile && isUuid(profile.store_id)) {
            activeStoreId = profile.store_id;
            storeSource = 'profile';
            return activeStoreId;
        }
        if (!profile) {
            console.warn('لا يوجد بروفايل للمستخدم الداخل — سيُجرَّب جدول المحلات:', userId);
        } else {
            console.warn('البروفايل (' + String(profile.role || 'بدون دور') + ') بدون store_id صالح — سيُجرَّب جدول المحلات');
        }
        const fromStores = await resolveStoreFromStores(c);
        if (fromStores) { activeStoreId = fromStores; storeSource = 'stores'; }
        return activeStoreId;
    }

    // قراءة سطر المحل: محل المستخدم إن وُجد فعلًا في mg_stores، وإلا المحل الافتراضي.
    async function loadStoreRow(c) {
        const findStore = async function (id) {
            const { data, error } = await c.from(cfg().tables.stores).select('id,name').eq('id', id).maybeSingle();
            if (error) throw error;
            return data || null;
        };
        if (activeStoreId) {
            const own = await findStore(activeStoreId);
            if (own) return own;
            console.error('محل المستخدم غير موجود في جدول mg_stores وسيُستخدم المحل الافتراضي:', activeStoreId);
            activeStoreId = null;
        }
        const fallback = await findStore(cfg().defaultStoreId);
        if (!fallback) throw new Error('المحل الافتراضي غير موجود في جدول mg_stores بالمعرف: ' + cfg().defaultStoreId);
        return fallback;
    }

    async function init() {
        try {
            const c = createClientOnce();
            await resolveStoreId(c);
            const storeRow = await loadStoreRow(c);
            let userEmail = null;
            try {
                const sessionRes = await c.auth.getSession();
                userEmail = sessionRes.data && sessionRes.data.session && sessionRes.data.session.user ? sessionRes.data.session.user.email : null;
            } catch (sessionError) {
                console.error('تعذّر قراءة جلسة تسجيل الدخول:', sessionError);
            }
            window.MIZAN_SUPABASE_STATUS = { ok: true, store: storeRow, storeId: storeId(), storeSource: storeSource, user: userEmail, checkedAt: new Date().toISOString() };
            console.info('تم الاتصال بـ Supabase بنجاح — المحل:', storeRow.name, '| store_id:', storeId());
            return window.MIZAN_SUPABASE_STATUS;
        } catch (error) {
            console.error('فشل الاتصال بـ Supabase:', error);
            window.MIZAN_SUPABASE_STATUS = {
                ok: false,
                user: null,
                storeId: storeId(),
                error: String(error && error.message ? error.message : error),
                checkedAt: new Date().toISOString()
            };
            return window.MIZAN_SUPABASE_STATUS;
        }
    }

    async function ensureReady() {
        if (client && window.MIZAN_SUPABASE_STATUS && window.MIZAN_SUPABASE_STATUS.ok) return client;
        const status = await init();
        if (!status.ok) throw new Error('الاتصال بـ Supabase غير جاهز: ' + (status.error || 'خطأ غير معروف'));
        return client;
    }

    async function upsertInChunks(table, rows) {
        for (let i = 0; i < rows.length; i += 100) {
            const chunk = rows.slice(i, i + 100);
            const { error } = await client.from(table).upsert(chunk, { onConflict: 'id' });
            if (error) throw error;
        }
    }

    // جداول ممنوع الحذف منها نهائيًا من البرنامج: حسابات الدخول والمحلات والأجهزة.
    // الحماية في القاعدة نفسها (revoke delete + مفيش سياسة DELETE على mg_profiles)، وده حاجز تاني في الكود.
    const PROTECTED_TABLES = ['mg_profiles', 'mg_stores', 'mg_devices'];

    // حذف سحابي مباشر لسجلات محددة بمعرفاتها فقط (لا مقارنة قوائم، ولا حذف مبني على قراءة جزئية).
    async function deleteRows(table, ids) {
        try {
            if (PROTECTED_TABLES.indexOf(String(table)) !== -1) {
                const blocked = 'ممنوع الحذف من جدول محمي: ' + table + ' — حسابات الدخول والمحلات والأجهزة مش بتتمسح من البرنامج.';
                console.error(blocked);
                return { ok: false, error: blocked, blocked: true };
            }
            await ensureReady();
            const clean = (Array.isArray(ids) ? ids : [ids]).filter(isUuid);
            if (!clean.length) return { ok: true, deleted: 0 };
            const { error } = await client.from(table).delete().in('id', clean).eq('store_id', storeId());
            if (error) throw error;
            console.info('تم حذف سجلات من السحابة:', table, clean.length);
            return { ok: true, deleted: clean.length };
        } catch (error) {
            console.error('فشل حذف سجلات من السحابة في جدول ' + table + ':', error);
            return { ok: false, error: String(error && error.message ? error.message : error) };
        }
    }


    function mapAccount(a) {
        if (!ACCOUNT_TYPES.includes(a.type)) throw new Error('نوع حساب غير معروف: ' + a.type);
        return {
            id: syncId(a.id),
            store_id: storeId(),
            name: a.name,
            type: a.type,
            parent_abony_id: isUuid(a.parent_abony_id) ? a.parent_abony_id : null,
            phone: a.phone || null,
            balance_cash: plainMoney(a.cash, 'رصيد نقدي'),
            balance_wallet: plainMoney(a.wallet, 'رصيد محفظة'),
            balance_bank: plainMoney(a.bank, 'رصيد بنكي'),
            gold_bullion: plainGrams(a.bullion, 'رصيد سبائك'),
            gold_coin: plainGrams(a.coin, 'رصيد جنيهات'),
            gold_jewelry: plainGrams(a.jewelry, 'رصيد مشغولات'),
            gold_scrap: plainGrams(a.scrap, 'رصيد كسر'),
            updated_at: new Date().toISOString()
        };
    }

    function intMgString(value, label) {
        const text = value === undefined || value === null || String(value).trim() === '' ? '0' : String(value).trim();
        if (!/^-?\d+$/.test(text)) throw new Error(label + ' يجب أن يكون عدد مليجرامات صحيحًا: ' + value);
        return text;
    }

    function plainMoneyFromPiastresString(value, label) {
        const text = value === undefined || value === null || String(value).trim() === '' ? '0' : String(value).trim();
        if (!/^-?\d+$/.test(text)) throw new Error(label + ' يجب أن يكون قروشًا صحيحة: ' + value);
        return plainFromPiastres(BigInt(text));
    }

    function mapInventoryItem(item) {
        // معرّف الصنف يُرفع بمعرّف ثابت مشتق لو كان قديمًا غير صالح.
        if (!GOLD_CATEGORIES.includes(item.category)) throw new Error('تصنيف ذهب غير معروف للصنف ' + item.name + ': ' + item.category);
        const isSilver = item.category === 'سبائك فضة' || item.category === 'كسر فضة' || item.metal === 'فضة';
        const karatValue = Number(item.karat);
        if (isSilver) {
            if (!(karatValue === 0 || SILVER_PURITIES.includes(karatValue))) throw new Error('نقاوة الفضة للصنف ' + item.name + ' يجب أن تكون إحدى ' + SILVER_PURITIES.join('/') + ' (أو صفرًا قديمًا): ' + item.karat);
        } else if (!KARATS.includes(karatValue)) {
            throw new Error('عيار غير مسموح للصنف ' + item.name + ': ' + item.karat);
        }
        return {
            id: syncId(item.id),
            store_id: storeId(),
            name: item.name,
            category: item.category,
            karat: isSilver ? (karatValue === 0 ? 999 : karatValue) : karatValue,
            barcode: item.barcode ? String(item.barcode) : null,
            photo: item.photo ? String(item.photo) : null,
            labor_percent: item.laborPercent === undefined || item.laborPercent === null || item.laborPercent === '' ? null : plainMoney(item.laborPercent, 'نسبة مصنعية الصنف'),
            labor_min_percent: item.laborMinPercent === undefined || item.laborMinPercent === null || item.laborMinPercent === '' ? null : plainMoney(item.laborMinPercent, 'الحد الأدنى لنسبة مصنعية الصنف'),
            weight: plainGrams(item.weight, 'وزن الصنف'),
            labor_per_gram: plainMoney(item.labor, 'المصنعية لكل جرام'),
            status: item.status === 'مباع' ? 'مباع' : 'متاح',
            updated_at: new Date().toISOString()
        };
    }

    function mapTransaction(t, accounts) {
        // معرّف الحركة يُرفع بمعرّف ثابت مشتق لو كان قديمًا غير صالح، بدل ما يوقف الرفع.
        const goldText = String(t.gold || '');
        let goldCategory = null;
        for (const cat of GOLD_CATEGORIES) {
            if (goldText.includes(cat) || goldText.includes(cat.replace('الذهب ', ''))) { goldCategory = cat; break; }
        }
        let goldWeight = '0.000';
        const wm = goldText.match(/(\d+(?:\.\d+)?)\s*جم/);
        if (wm) goldWeight = plainGrams(wm[1], 'وزن ذهب الحركة');
        let karat = 21;
        const km = goldText.match(/عيار\s*(24|21|18|14)\b/);
        if (km) karat = Number(km[1]);
        let type = t.type;
        if (!TX_TYPES.includes(type)) {
            console.error('نوع حركة غير معروف وسيُحفظ كـ«بيع» في السحابة:', t.type);
            type = 'بيع';
        }
        const matched = t.account ? accounts.find(a => a.name === t.account) : null;
        const notesParts = [];
        if (t.account) notesParts.push('الطرف: ' + t.account);
        if (goldText) notesParts.push('الذهب: ' + goldText);
        if (t.notes) notesParts.push(String(t.notes));
        if (t.cashPosted) notesParts.push('تم ترحيل نقدية الفاتورة إلى الرصيد');
        const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(String(t.date || ''));
        const cashPlain = plainMoney(t.cash, 'مبلغ الحركة النقدي');
        return {
            id: syncId(t.id),
            store_id: storeId(),
            account_id: matched ? syncId(matched.id) : null,
            type: type,
            // «آجل» مفيش في قيد قاعدة البيانات، فبيتخزن null والملاحظات بتثبت إنه آجل (marker: دفع آجل).
            payment_method: t.payment === 'آجل' ? null : (PAYMENT_METHODS.includes(t.payment) ? t.payment : 'نقدى'),
            cash_amount: cashPlain,
            gold_category: goldCategory,
            gold_weight: goldWeight,
            karat: karat,
            labor_per_gram: '0.00',
            labor_total: '0.00',
            total_amount: cashPlain,
            notes: notesParts.length ? notesParts.join(' — ') : null,
            tx_date: dateOk ? t.date : new Date().toISOString().slice(0, 10)
        };
    }

    function mapTraderPiece(piece) {
        if (!(piece.direction === 'given' || piece.direction === 'taken')) throw new Error('اتجاه قطعة تاجر غير معروف للقطعة ' + piece.name + ': ' + piece.direction);
        if (!GOLD_CATEGORIES.includes(piece.category)) throw new Error('تصنيف قطعة تاجر غير معروف للقطعة ' + piece.name + ': ' + piece.category);
        const isSilver = piece.category === 'سبائك فضة' || piece.category === 'كسر فضة' || piece.metal === 'فضة';
        const karatValue = Number(piece.karat);
        if (isSilver) {
            if (!(karatValue === 0 || SILVER_PURITIES.includes(karatValue))) throw new Error('نقاوة فضة قطعة التاجر ' + piece.name + ' يجب أن تكون إحدى ' + SILVER_PURITIES.join('/') + ': ' + piece.karat);
        } else if (!KARATS.includes(karatValue)) {
            throw new Error('عيار قطعة التاجر ' + piece.name + ' غير مسموح: ' + piece.karat);
        }
        const weightPlain = plainGrams(piece.weight, 'وزن قطعة التاجر');
        if (weightPlain === '0.000') throw new Error('وزن قطعة التاجر ' + piece.name + ' يجب أن يكون أكبر من صفر');
        const dateText = piece.priceDate ? String(piece.priceDate) : (piece.createdAt ? String(piece.createdAt).slice(0, 10) : '');
        return {
            id: syncId(piece.id),
            store_id: storeId(),
            trader_account_id: syncId(piece.traderId),
            direction: piece.direction,
            inventory_id: piece.inventoryId ? syncId(piece.inventoryId) : null,
            name: piece.name,
            category: piece.category,
            metal: isSilver ? 'فضة' : 'ذهب',
            karat: isSilver ? (karatValue === 0 ? 999 : karatValue) : karatValue,
            weight: weightPlain,
            barcode: piece.barcode ? String(piece.barcode) : null,
            wage_amount: (piece.wageAmount === undefined || piece.wageAmount === null || String(piece.wageAmount).trim() === '') ? null : plainMoney(piece.wageAmount, 'أجر قطعة التاجر'),
            settled_gold_equiv21_mg: intMgString(piece.settledEquiv21Mg, 'المسدد من جرامات قطعة التاجر (معادل 21)'),
            settled_silver_equiv999_mg: intMgString(piece.settledEquiv999Mg, 'المسدد من جرامات قطعة التاجر (معادل 999)'),
            settled_wage_amount: plainMoneyFromPiastresString(piece.settledWagePiastres, 'الأجر المسدد سابقًا لقطعة التاجر'),
            price21_buy: (piece.price21Buy === undefined || piece.price21Buy === null || String(piece.price21Buy).trim() === '') ? null : plainMoney(piece.price21Buy, 'سعر شراء 21 يوم أخذ القطعة'),
            silver_price999_buy: (piece.silverPrice999Buy === undefined || piece.silverPrice999Buy === null || String(piece.silverPrice999Buy).trim() === '') ? null : plainMoney(piece.silverPrice999Buy, 'سعر شراء فضة 999 يوم أخذ القطعة'),
            price_date: /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? dateText : null,
            source_invoice_id: piece.sourceInvoiceId ? syncId(piece.sourceInvoiceId) : null,
            settlement_id: piece.settlementId ? syncId(piece.settlementId) : null,
            last_settlement_id: piece.lastSettlementId ? syncId(piece.lastSettlementId) : null,
            updated_at: new Date().toISOString()
        };
    }

    function mapTraderSettlement(record) {
        const gold = record.gold || {};
        const silver = record.silver || {};
        const payerOf = function (payer) { return (payer === 'trader' || payer === 'me' || payer === 'none') ? payer : 'none'; };
        const deliveredPurity = Number(silver.deliveredPurity || 925);
        if (!SILVER_PURITIES.includes(deliveredPurity)) throw new Error('نقاوة كسر الفضة المسدد في التسوية يجب أن تكون إحدى ' + SILVER_PURITIES.join('/') + ': ' + silver.deliveredPurity);
        return {
            id: syncId(record.id),
            store_id: storeId(),
            trader_account_id: record.traderId,
            settlement_date: /^\d{4}-\d{2}-\d{2}$/.test(String(record.settlementDate || '')) ? record.settlementDate : new Date().toISOString().slice(0, 10),
            gold_net_mg: intMgString(gold.netMg, 'صافي جرامات ذهب التسوية'),
            gold_wage_net: plainMoneyFromPiastresString(gold.wageNetPiastres, 'صافي أجر ذهب التسوية'),
            gold_net_value: plainMoneyFromPiastresString(gold.netValuePiastres, 'قيمة صافي مديونية ذهب التسوية'),
            gold_payer: payerOf(gold.payer),
            gold_scrap21_mg: intMgString(gold.scrap21Mg, 'كسر 21 المسدد في التسوية'),
            gold_scrap18_mg: intMgString(gold.scrap18Mg, 'كسر 18 المسدد في التسوية'),
            gold_cash: plainMoneyFromPiastresString(gold.cashPiastres, 'نقدي ذهب التسوية'),
            gold_payments_value: plainMoneyFromPiastresString(gold.paymentsValuePiastres, 'قيمة مدفوعات ذهب التسوية'),
            silver_net999_mg: intMgString(silver.netMg, 'صافي جرامات فضة التسوية'),
            silver_wage_net: plainMoneyFromPiastresString(silver.wageNetPiastres, 'صافي أجر فضة التسوية'),
            silver_net_value: plainMoneyFromPiastresString(silver.netValuePiastres, 'قيمة صافي مديونية فضة التسوية'),
            silver_payer: payerOf(silver.payer),
            silver_scrap_mg: intMgString(silver.scrapSilverMg, 'كسر الفضة المسدد في التسوية'),
            silver_scrap_purity: deliveredPurity,
            silver_cash: plainMoneyFromPiastresString(silver.cashPiastres, 'نقدي فضة التسوية'),
            silver_payments_value: plainMoneyFromPiastresString(silver.paymentsValuePiastres, 'قيمة مدفوعات فضة التسوية'),
            created_at: record.createdAt ? new Date(record.createdAt).toISOString() : new Date().toISOString()
        };
    }

    function deterministicLineUuid(settlementId, pieceId, metal) {
        const seed = String(settlementId) + '|' + String(pieceId) + '|' + String(metal);
        let hash = 2166136261;
        const hex = function () {
            let out = '';
            for (let i = 0; i < 8; i++) {
                hash ^= hash >>> 13;
                hash = Math.imul(hash, 16777619);
                out += ((hash >>> (i * 4)) & 15).toString(16);
            }
            return out;
        };
        return hex().slice(0, 8) + '-' + hex().slice(0, 4) + '-4' + hex().slice(0, 3) + '-a' + hex().slice(0, 3) + '-' + hex() + hex().slice(0, 4);
    }

    function mapTraderSettlementLines(record) {
        const lines = [];
        const one = function (portion, metal) {
            if (!portion) return;
            lines.push({
                id: deterministicLineUuid(record.id, portion.pieceId, metal),
                settlement_id: record.id,
                piece_id: syncId(portion.pieceId),
                metal: metal,
                settle_equiv_mg: intMgString(portion.settleEquivMg, 'جرامات بند التسوية المسددة الآن'),
                price_piastres: intMgString(portion.pricePiastres, 'سعر تقييم بند التسوية'),
                grams_value: plainMoneyFromPiastresString(portion.gramsValuePiastres, 'قيمة جرامات بند التسوية'),
                wage_total: plainMoneyFromPiastresString(portion.wageTotalPiastres, 'الأجر الكلي لبند التسوية'),
                wage_settled_now: plainMoneyFromPiastresString(portion.wageSettlePiastres, 'أجر بند التسوية المسدد الآن'),
                created_at: new Date().toISOString()
            });
        };
        (record.gold && record.gold.portions || []).forEach(function (p) { one(p, 'ذهب'); });
        (record.silver && record.silver.portions || []).forEach(function (p) { one(p, 'فضة'); });
        return lines;
    }

    // تشخيص الرفع: يجرّب تجهيز كل جدول بنفس دوال الرفع الحقيقية، ويقول كام سجل صالح
    // وكام مرفوض واسم أول 10 مرفوضين وسبب كل واحد — من غير أي كتابة على السحابة.
    function diagnose(data) {
        const report = { tables: [], storeId: null, storeError: null };
        try { report.storeId = storeId(); } catch (e) { report.storeError = String(e && e.message ? e.message : e); }
        const add = function (key, label, rows, mapper) {
            const entry = { key: key, label: label, total: (rows || []).length, valid: 0, rejected: [] };
            (rows || []).forEach(function (row) {
                try {
                    mapper(row);
                    entry.valid++;
                } catch (e) {
                    if (entry.rejected.length < 10) {
                        entry.rejected.push({ name: row && (row.name || row.type || row.id) ? String(row.name || row.type || row.id) : 'بدون اسم', reason: String(e && e.message ? e.message : e) });
                    }
                    entry.rejectedCount = (entry.rejectedCount || 0) + 1;
                }
            });
            entry.rejectedCount = entry.rejectedCount || 0;
            report.tables.push(entry);
        };
        const accounts = (data && data.accounts) || [];
        add('accounts', 'الحسابات', accounts, mapAccount);
        add('inventory', 'الأصناف', (data && data.inventory) || [], mapInventoryItem);
        add('transactions', 'الحركات', (data && data.transactions) || [], function (t) { return mapTransaction(t, accounts); });
        add('traderPieces', 'قطع التجار', (data && data.traderPieces) || [], mapTraderPiece);
        add('traderSettlements', 'التسويات', (data && data.traderSettlements) || [], mapTraderSettlement);
        return report;
    }

    async function syncAll(data) {
        const errors = [];
        const counts = { accounts: 0, inventory: 0, transactions: 0, traderSettlements: 0, traderPieces: 0, traderSettlementLines: 0 };
        try {
            await ensureReady();
        } catch (error) {
            console.error('المزامنة لم تبدأ لعدم جاهزية الاتصال بـ Supabase:', error);
            return { ok: false, errors: ['الاتصال: ' + (error.message || error)], counts };
        }
        const accounts = (data && data.accounts) || [];
        const inventory = (data && data.inventory) || [];
        const transactions = (data && data.transactions) || [];

        const accRows = [];
        accounts.forEach(a => {
            try { accRows.push(mapAccount(a)); }
            catch (e) { console.error('تعذر تجهيز حساب للمزامنة:', a && a.name, e); errors.push('حساب ' + (a && a.name) + ': ' + e.message); }
        });
        try {
            if (accRows.length) await upsertInChunks(cfg().tables.accounts, accRows);
            counts.accounts = accRows.length;
        } catch (e) { console.error('فشل رفع الحسابات إلى Supabase:', e); errors.push('mg_accounts: ' + (e.message || e)); }

        const invRows = [];
        const invErrorsBefore = errors.length;
        inventory.forEach(item => {
            try { invRows.push(mapInventoryItem(item)); }
            catch (e) { console.error('تعذر تجهيز صنف للمزامنة:', item && item.name, e); errors.push('صنف ' + (item && item.name) + ': ' + e.message); }
        });
        try {
            if (invRows.length) await upsertInChunks(cfg().tables.inventory, invRows);
            counts.inventory = invRows.length;
        } catch (e) { console.error('فشل رفع المخزون إلى Supabase:', e); errors.push('mg_inventory: ' + (e.message || e)); }
        if (errors.length > invErrorsBefore) console.error('بعض الأصناف لم تُرفع ولم تُحذف أي سجلات سحابية بسبب ذلك');

        const txRows = [];
        const txErrorsBefore = errors.length;
        transactions.forEach(t => {
            try { txRows.push(mapTransaction(t, accounts)); }
            catch (e) { console.error('تعذر تجهيز حركة للمزامنة:', t && t.type, e); errors.push('حركة ' + (t && t.type) + ': ' + e.message); }
        });
        try {
            if (txRows.length) await upsertInChunks(cfg().tables.transactions, txRows);
            counts.transactions = txRows.length;
        } catch (e) { console.error('فشل رفع الحركات إلى Supabase:', e); errors.push('mg_transactions: ' + (e.message || e)); }
        if (errors.length > txErrorsBefore) console.error('بعض الحركات لم تُرفع — ولن يُحذف أي سجل سحابي بسبب قراءة ناقصة');

        const settlementRecords = (data && data.traderSettlements) || [];
        const traderPieces = (data && data.traderPieces) || [];
        const setErrorsBefore = errors.length;
        const setRows = [];
        const setLineRows = [];
        settlementRecords.forEach(record => {
            try { setRows.push(mapTraderSettlement(record)); }
            catch (e) { console.error('تعذر تجهيز تسوية تاجر للمزامنة:', record && record.id, e); errors.push('تسوية تاجر ' + (record && record.id) + ': ' + e.message); }
            try { mapTraderSettlementLines(record).forEach(row => setLineRows.push(row)); }
            catch (e) { console.error('تعذر تجهيز بنود تسوية تاجر للمزامنة:', record && record.id, e); errors.push('بنود تسوية تاجر ' + (record && record.id) + ': ' + e.message); }
        });
        try {
            if (setRows.length) await upsertInChunks(cfg().tables.traderSettlements, setRows);
            counts.traderSettlements = setRows.length;
        } catch (e) { console.error('فشل رفع تسويات التجار إلى Supabase:', e); errors.push('mg_trader_settlements: ' + (e.message || e)); }

        const pieceErrorsBefore = errors.length;
        const pieceRows = [];
        traderPieces.forEach(piece => {
            try { pieceRows.push(mapTraderPiece(piece)); }
            catch (e) { console.error('تعذر تجهيز قطعة عهدة تاجر للمزامنة:', piece && piece.name, e); errors.push('قطعة تاجر ' + (piece && piece.name) + ': ' + e.message); }
        });
        try {
            if (pieceRows.length) await upsertInChunks(cfg().tables.traderPieces, pieceRows);
            counts.traderPieces = pieceRows.length;
        } catch (e) { console.error('فشل رفع قطع عهد التجار إلى Supabase:', e); errors.push('mg_trader_pieces: ' + (e.message || e)); }

        try {
            if (setLineRows.length) await upsertInChunks(cfg().tables.traderSettlementLines, setLineRows);
            counts.traderSettlementLines = setLineRows.length;
        } catch (e) { console.error('فشل رفع بنود تسويات التجار إلى Supabase:', e); errors.push('mg_trader_settlement_lines: ' + (e.message || e)); }

        // أخطاء السجلات المفردة تُبلَّغ لكنها لا توقف الرفع ولا تعلّق حالة المزامنة.
        const recordErrors = errors.filter(function (e) { return /^(حساب|صنف|حركة) /.test(String(e)); });
        const fatalErrors = errors.filter(function (e) { return recordErrors.indexOf(e) === -1; });
        const summary = { ok: fatalErrors.length === 0, errors, recordErrors, counts, finishedAt: new Date().toISOString() };
        return summary;
    }

    // قراءة كل سجلات جدول للمحل الحالي بالصفحات — بلا حد أقصى صامت (limit) وبلا قراءة جزئية.
    async function fetchAllRows(table, label, applyOrder) {
        const rows = [];
        for (let from = 0; ; from += PAGE_SIZE) {
            let query = client.from(table).select('*').eq('store_id', storeId());
            if (typeof applyOrder === 'function') query = applyOrder(query);
            const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
            if (error) throw error;
            const batch = data || [];
            for (const row of batch) rows.push(row);
            if (batch.length < PAGE_SIZE) return rows;
            if (rows.length >= MAX_PAGE_ROWS) {
                throw new Error('عدد سجلات ' + label + ' تجاوز الحد الآمن (' + MAX_PAGE_ROWS + ') — لم يكتمل التحميل ولن يُبنى عليه أي حذف');
            }
        }
    }

    async function loadAll() {
        await ensureReady();
        const byCreatedAsc = function (q) { return q.order('created_at', { ascending: true }).order('id', { ascending: true }); };
        const load = async function (table, label, order) {
            try {
                return await fetchAllRows(table, label, order);
            } catch (error) {
                console.error('فشل تحميل ' + label + ' من Supabase:', error);
                throw error;
            }
        };
        const results = await Promise.all([
            load(cfg().tables.accounts, 'الحسابات', byCreatedAsc),
            load(cfg().tables.inventory, 'المخزون', byCreatedAsc),
            load(cfg().tables.transactions, 'الحركات', function (q) {
                return q.order('tx_date', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: true });
            }),
            load(cfg().tables.traderSettlements, 'تسويات التجار', function (q) {
                return q.order('settlement_date', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: true });
            }),
            load(cfg().tables.traderPieces, 'قطع عهد التجار', byCreatedAsc),
            load(cfg().tables.invoiceItems, 'بنود الفواتير', function (q) {
                return q.order('transaction_id', { ascending: true }).order('created_at', { ascending: true }).order('id', { ascending: true });
            })
        ]);
        const accounts = results[0];
        const inventory = results[1];
        const transactions = results[2];
        const traderSettlements = results[3];
        const traderPieces = results[4];
        const invoiceItems = results[5];
        // بنود التسويات ليس لها store_id مباشرة: تُجلب بمعرفات التسويات المحملة، بدفعات معرفات.
        let settlementLines = [];
        const settlementIds = traderSettlements.map(r => r.id).filter(isUuid);
        for (let i = 0; i < settlementIds.length; i += 100) {
            const chunk = settlementIds.slice(i, i + 100);
            const linesRes = await client.from(cfg().tables.traderSettlementLines).select('*').in('settlement_id', chunk).order('created_at', { ascending: true }).order('id', { ascending: true });
            if (linesRes.error) { console.error('فشل تحميل بنود تسويات التجار من Supabase:', linesRes.error); throw linesRes.error; }
            settlementLines = settlementLines.concat(linesRes.data || []);
        }
        return {
            accounts: accounts,
            inventory: inventory,
            transactions: transactions,
            traderSettlements: traderSettlements,
            traderPieces: traderPieces,
            traderSettlementLines: settlementLines,
            invoiceItems: invoiceItems
        };
    }

    async function insertInvoiceItems(txId, items) {
        try {
            await ensureReady();
            if (!isUuid(txId)) throw new Error('معرف حركة الفاتورة ليس UUID صالحًا: ' + txId);
            if (!Array.isArray(items) || !items.length) throw new Error('لا توجد بنود لحفظها في الفاتورة');
            if (!window.GoldMath) throw new Error('مكتبة الحسابات الدقيقة (gold-math.js) غير محمّلة');
            const rows = items.map(item => {
                const calc = (item.laborPercent !== undefined && item.laborPercent !== null && item.laborPercent !== '')
                    ? window.GoldMath.invoiceRowPercent(item.weight, item.goldPrice, item.laborPercent)
                    : window.GoldMath.invoiceRow(item.weight, item.goldPrice, item.laborAmount);
                return {
                    transaction_id: txId,
                    store_id: storeId(),
                    inventory_id: isUuid(item.id) ? item.id : null,
                    item_name: item.name,
                    category: GOLD_CATEGORIES.includes(item.category) ? item.category : null,
                    karat: KARATS.includes(Number(item.karat)) ? Number(item.karat) : 21,
                    weight: plainGrams(item.weight, 'وزن البند'),
                    gold_price_per_gram: plainMoney(item.goldPrice, 'سعر جرام الذهب'),
                    gold_value: plainFromScaled(calc.goldScaled),
                    labor_per_gram: plainMoney(item.laborAmount, 'المصنعية لكل جرام'),
                    labor_total: plainFromScaled(calc.laborScaled),
                    line_total: plainFromScaled(calc.totalScaled)
                };
            });
            const { error } = await client.from(cfg().tables.invoiceItems).insert(rows);
            if (error) throw error;
            console.info('تم حفظ بنود الفاتورة في Supabase:', rows.length);
            return { ok: true, count: rows.length };
        } catch (error) {
            console.error('فشل حفظ بنود الفاتورة في Supabase:', error);
            return { ok: false, error: String(error && error.message ? error.message : error) };
        }
    }

    async function signIn(email, password) {
        await ensureReady();
        const { data, error } = await client.auth.signInWithPassword({ email: String(email || '').trim(), password: password });
        if (error) throw error;
        // بعد الدخول يُعاد تحديد محل المستخدم من بروفايله قبل أي قراءة أو كتابة.
        const previousStore = storeId();
        await resolveStoreId(client);
        if (window.MIZAN_SUPABASE_STATUS) {
            window.MIZAN_SUPABASE_STATUS.user = data && data.user ? data.user.email : null;
            window.MIZAN_SUPABASE_STATUS.storeId = storeId();
            window.MIZAN_SUPABASE_STATUS.storeSource = storeSource;
        }
        if (previousStore !== storeId()) console.info('تغيّر محل المستخدم بعد تسجيل الدخول:', previousStore, '→', storeId());
        return data;
    }

    async function signOut() {
        if (!client) return;
        const { error } = await client.auth.signOut();
        if (error) throw error;
        activeStoreId = null;
        if (window.MIZAN_SUPABASE_STATUS) {
            window.MIZAN_SUPABASE_STATUS.user = null;
            window.MIZAN_SUPABASE_STATUS.storeId = storeId();
        }
    }

    // معلومات حساب الدخول الحالي وصلاحيته في هرمية الحسابات:
    // مالك البرنامج (program_owner) / صاحب محل (shop_owner) بكوتا موظفيه / موظف (employee).
    async function getMyAccountInfo() {
        await ensureReady();
        const { data: userData, error: userError } = await client.auth.getUser();
        if (userError || !userData || !userData.user) return null;
        const { data: profile, error: profileError } = await client
            .from(cfg().tables.profiles)
            .select('*')
            .eq('id', userData.user.id)
            .maybeSingle();
        if (profileError) throw profileError;
        if (!profile) return { user: { id: userData.user.id, email: userData.user.email }, profile: null };
        let employeeCount = null;
        let maxUsers = null;
        if (profile.role === 'shop_owner' && profile.store_id) {
            const countRes = await client
                .from(cfg().tables.profiles)
                .select('id', { count: 'exact', head: true })
                .eq('store_id', profile.store_id)
                .eq('role', 'employee');
            if (countRes.error) throw countRes.error;
            employeeCount = countRes.count || 0;
            const storeRes = await client
                .from(cfg().tables.stores)
                .select('max_users')
                .eq('id', profile.store_id)
                .maybeSingle();
            if (storeRes.error) throw storeRes.error;
            maxUsers = storeRes.data ? Number(storeRes.data.max_users || 0) : 0;
        }
        return {
            user: { id: userData.user.id, email: userData.user.email },
            profile: profile,
            employeeCount: employeeCount,
            maxUsers: maxUsers
        };
    }

    // إنشاء حساب دخول جديد عبر بوابة السيرفر create-account فقط.
    // الطالب نفسه يتحقق منه السيرفر: مالك البرنامج ينشئ أصحاب محلات بكوتا، وصاحب المحل ينشئ موظفين في حدود كوتاه.
    // الأجهزة لا تنشئ حسابات بنفسها أبدًا (لا توجد أي دالة تسجيل ذاتي هنا).
    async function createAccount(payload) {
        await ensureReady();
        const { data, error } = await client.functions.invoke('create-account', { body: payload });
        if (error) {
            let message = error.message || 'تعذر إنشاء الحساب';
            try {
                if (error.context && typeof error.context.clone === 'function') {
                    const text = await error.context.clone().text();
                    const parsed = JSON.parse(text);
                    if (parsed && parsed.error) message = parsed.error;
                }
            } catch (parseError) {
                console.error('تعذر قراءة رسالة خطأ بوابة إنشاء الحسابات من السيرفر:', parseError);
            }
            throw new Error(message);
        }
        return data;
    }

    // اعتماد أسعار الذهب: سجل واحد لكل اعتماد كامل (لقطة أسعار العيارات الأربعة) مع اسم الحساب المعتمِد ووقته.
    // الأسعار تُمرَّر كنصوص جنيه بخانتين عشريتين وتُعاد تطبيعها هنا بدقة قروش صحيحة قبل الحفظ.
    function normalizeGoldPricesPayload(prices) {
        if (!prices || typeof prices !== 'object') throw new Error('أسعار الذهب المعتمدة مفقودة في الحمولة');
        const clean = {};
        KARATS.forEach(function (karat) {
            const row = prices[String(karat)];
            if (!row || typeof row !== 'object') throw new Error('سعر العيار ' + karat + ' مفقود في اعتماد الأسعار');
            const buy = plainMoney(row.buy, 'سعر شراء عيار ' + karat);
            const sell = plainMoney(row.sell, 'سعر بيع عيار ' + karat);
            if (buy === '0.00' || sell === '0.00') throw new Error('أسعار العيار ' + karat + ' يجب أن تكون أكبر من صفر');
            clean[String(karat)] = { buy: buy, sell: sell, source: row.source === 'يدوي' ? 'يدوي' : 'تلقائي' };
        });
        return clean;
    }

    async function saveGoldPriceApproval(entry) {
        try {
            await ensureReady();
            if (!entry || typeof entry !== 'object') throw new Error('بيانات اعتماد سعر الذهب مفقودة');
            const prices = normalizeGoldPricesPayload(entry.prices);
            const approvedBy = String(entry.approvedBy || 'غير مسجل').trim() || 'غير مسجل';
            const approvedAtDate = new Date(entry.approvedAt || Date.now());
            if (isNaN(approvedAtDate.getTime())) throw new Error('تاريخ اعتماد سعر الذهب غير صالح: ' + entry.approvedAt);
            const row = {
                store_id: storeId(),
                prices: prices,
                approved_by: approvedBy,
                approved_at: approvedAtDate.toISOString()
            };
            const { data, error } = await client.from(cfg().tables.goldPrices).insert(row).select('*').maybeSingle();
            if (error) throw error;
            console.info('تم حفظ اعتماد أسعار الذهب في Supabase بواسطة ' + approvedBy + ':', data && data.id);
            return { ok: true, id: data ? data.id : null };
        } catch (error) {
            console.error('فشل حفظ اعتماد أسعار الذهب في Supabase:', error);
            return { ok: false, error: String(error && error.message ? error.message : error) };
        }
    }

    async function loadLatestGoldPriceApproval() {
        await ensureReady();
        const { data, error } = await client
            .from(cfg().tables.goldPrices)
            .select('*')
            .eq('store_id', storeId())
            .order('approved_at', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
        if (error) throw error;
        if (!data) return null;
        return {
            prices: normalizeGoldPricesPayload(data.prices),
            approvedBy: String(data.approved_by || 'غير مسجل'),
            approvedAt: data.approved_at || data.created_at || ''
        };
    }

    // التحقق من كلمة مرور صاحب المحل لاعتماد تخفيض المصنعية تحت الحد الأدنى عند البيع:
    // تسجيل دخول مؤقت بعميل منفصل لا يمس جلسة المستخدم الحالي، ثم يُغلق فورًا.
    // يُقبل فقط حساب صاحب محل (shop_owner) لنفس المحل الافتراضي — حتى لو كان الدخول الحالي بصاحب المحل نفسه.
    async function verifyShopOwnerCredentials(email, password) {
        try {
            await ensureReady();
            if (!window.supabase || typeof window.supabase.createClient !== 'function') {
                throw new Error('مكتبة Supabase JS غير محمّلة من CDN');
            }
            const cleanEmail = String(email || '').trim().toLowerCase();
            if (!cleanEmail) throw new Error('بريد صاحب المحل مفقود للتحقق من الموافقة');
            if (!password) throw new Error('كلمة مرور صاحب المحل مفقودة للتحقق من الموافقة');
            const verifyClient = window.supabase.createClient(cfg().url, cfg().anonKey, {
                auth: { persistSession: false, autoRefreshToken: false, storageKey: 'mizan-owner-verify-session' }
            });
            const { data, error } = await verifyClient.auth.signInWithPassword({ email: cleanEmail, password: password });
            if (error) {
                console.error('رفض التحقق من بيانات صاحب المحل (بيانات دخول غير صحيحة):', error.message);
                return { ok: false, error: 'بيانات صاحب المحل المدخلة غير صحيحة' };
            }
            const userId = data && data.user ? data.user.id : null;
            const { data: profile, error: profileError } = await verifyClient
                .from(cfg().tables.profiles)
                .select('role,store_id')
                .eq('id', userId)
                .maybeSingle();
            await verifyClient.auth.signOut();
            if (profileError) throw profileError;
            if (!profile || profile.role !== 'shop_owner') {
                console.error('محاولة موافقة مصنعية بحساب ليس صاحب محل:', cleanEmail);
                return { ok: false, error: 'الحساب المدخل ليس حساب صاحب محل لهذا البرنامج' };
            }
            if (profile.store_id && profile.store_id !== storeId()) {
                console.error('محاولة موافقة مصنعية بصاحب محل من محل آخر:', cleanEmail);
                return { ok: false, error: 'حساب صاحب المحل المدخل لا يخص هذا المحل' };
            }
            console.info('تم التحقق من موافقة صاحب المحل على تخفيض المصنعية:', cleanEmail);
            return { ok: true, email: cleanEmail };
        } catch (error) {
            console.error('فشل التحقق من بيانات صاحب المحل:', error);
            return { ok: false, error: String(error && error.message ? error.message : error) };
        }
    }

    window.MizanDB = {
        init: init,
        getClient: function () { return client; },
        syncAll: syncAll,
        diagnose: diagnose,
        loadAll: loadAll,
        getStoreId: function () { return storeId(); },
        getStoreSource: function () { return storeSource; },
        deleteRows: deleteRows,
        insertInvoiceItems: insertInvoiceItems,
        signIn: signIn,
        signOut: signOut,
        getMyAccountInfo: getMyAccountInfo,
        createAccount: createAccount,
        saveGoldPriceApproval: saveGoldPriceApproval,
        loadLatestGoldPriceApproval: loadLatestGoldPriceApproval,
        verifyShopOwnerCredentials: verifyShopOwnerCredentials
    };
})();
