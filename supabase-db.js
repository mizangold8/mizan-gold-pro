// طبقة البيانات السحابية بـ Supabase — مزامنة كاملة (رفع/تنزيل) لجداول mg_* مع المحل الافتراضي.
// أي فشل يُسجَّل بوضوح في الكونسول ويُعاد في نتائج الدوال (لا أخطاء صامتة)،
// والتطبيق يظل يعمل بالنسخة المحلية (LocalStorage) عند أي انقطاع.
(function () {
    'use strict';

    let client = null;

    const ACCOUNT_TYPES = ['عميل', 'تاجر', 'أبونيه', 'ورشة', 'خزينة'];
    const GOLD_CATEGORIES = ['السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر', 'سبائك فضة'];
    const KARATS = [24, 21, 18, 14];
    const TX_TYPES = ['بيع', 'شراء', 'فاتورة مبيعات', 'قبض نقدى', 'صرف نقدى', 'تسليم أبونيه', 'استلام أبونيه', 'تسليم ورشة', 'استلام ورشة'];
    const PAYMENT_METHODS = ['نقدى', 'محفظة إلكترونية', 'بنكى', 'ذهب'];

    function cfg() { return window.MIZAN_SUPABASE; }
    function storeId() { return cfg().defaultStoreId; }
    function isUuid(value) {
        return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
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

    function createClientOnce() {
        if (!cfg()) throw new Error('إعدادات Supabase غير موجودة (ملف supabase-config.js غير محمّل)');
        if (!window.supabase || typeof window.supabase.createClient !== 'function') {
            throw new Error('مكتبة Supabase JS غير محمّلة من CDN');
        }
        if (!client) client = window.supabase.createClient(cfg().url, cfg().anonKey);
        return client;
    }

    async function init() {
        try {
            const c = createClientOnce();
            const { data, error } = await c
                .from(cfg().tables.stores)
                .select('id,name')
                .eq('id', storeId())
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('المحل الافتراضي غير موجود في جدول mg_stores بالمعرف: ' + storeId());
            let userEmail = null;
            try {
                const sessionRes = await c.auth.getSession();
                userEmail = sessionRes.data && sessionRes.data.session && sessionRes.data.session.user ? sessionRes.data.session.user.email : null;
            } catch (sessionError) {
                console.error('تعذّر قراءة جلسة تسجيل الدخول:', sessionError);
            }
            window.MIZAN_SUPABASE_STATUS = { ok: true, store: data, user: userEmail, checkedAt: new Date().toISOString() };
            console.info('تم الاتصال بـ Supabase بنجاح — المحل الافتراضي:', data.name);
            return window.MIZAN_SUPABASE_STATUS;
        } catch (error) {
            console.error('فشل الاتصال بـ Supabase:', error);
            window.MIZAN_SUPABASE_STATUS = {
                ok: false,
                user: null,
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

    async function pruneMissing(table, validIds, label, errors) {
        try {
            const { data, error } = await client.from(table).select('id').eq('store_id', storeId());
            if (error) throw error;
            const stale = (data || []).map(r => r.id).filter(id => !validIds.has(id));
            if (stale.length) {
                const del = await client.from(table).delete().in('id', stale);
                if (del.error) throw del.error;
                console.info('تم حذف سجلات سحابية لم تعد موجودة محليًا من', label, ':', stale.length);
            }
        } catch (error) {
            console.error('فشل تنظيف السجلات المحذوفة محليًا من جدول', label, ':', error);
            errors.push(label + ' (تنظيف): ' + (error.message || error));
        }
    }

    function mapAccount(a) {
        if (!isUuid(a.id)) throw new Error('معرف الحساب ليس UUID صالحًا: ' + a.id);
        if (!ACCOUNT_TYPES.includes(a.type)) throw new Error('نوع حساب غير معروف: ' + a.type);
        return {
            id: a.id,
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

    function mapInventoryItem(item) {
        if (!isUuid(item.id)) throw new Error('معرف الصنف ليس UUID صالحًا: ' + item.id);
        if (!GOLD_CATEGORIES.includes(item.category)) throw new Error('تصنيف ذهب غير معروف للصنف ' + item.name + ': ' + item.category);
        const isSilver = item.category === 'سبائك فضة' || item.metal === 'فضة';
        const karatValue = Number(item.karat);
        if (isSilver) {
            if (karatValue !== 0) throw new Error('عيار سبائك الفضة يجب أن يكون صفرًا للصنف ' + item.name + ': ' + item.karat);
        } else if (!KARATS.includes(karatValue)) {
            throw new Error('عيار غير مسموح للصنف ' + item.name + ': ' + item.karat);
        }
        return {
            id: item.id,
            store_id: storeId(),
            name: item.name,
            category: item.category,
            karat: isSilver ? 0 : karatValue,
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
        if (!isUuid(t.id)) throw new Error('معرف الحركة ليس UUID صالحًا: ' + t.id);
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
            id: t.id,
            store_id: storeId(),
            account_id: matched && isUuid(matched.id) ? matched.id : null,
            type: type,
            payment_method: PAYMENT_METHODS.includes(t.payment) ? t.payment : 'نقدى',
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

    async function syncAll(data) {
        const errors = [];
        const counts = { accounts: 0, inventory: 0, transactions: 0 };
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
        let accOk = errors.length === 0;
        try {
            if (accRows.length) await upsertInChunks(cfg().tables.accounts, accRows);
            counts.accounts = accRows.length;
        } catch (e) { accOk = false; console.error('فشل رفع الحسابات إلى Supabase:', e); errors.push('mg_accounts: ' + (e.message || e)); }
        if (accOk) await pruneMissing(cfg().tables.accounts, new Set(accRows.map(r => r.id)), 'mg_accounts', errors);

        const invRows = [];
        const invErrorsBefore = errors.length;
        inventory.forEach(item => {
            try { invRows.push(mapInventoryItem(item)); }
            catch (e) { console.error('تعذر تجهيز صنف للمزامنة:', item && item.name, e); errors.push('صنف ' + (item && item.name) + ': ' + e.message); }
        });
        let invOk = errors.length === invErrorsBefore;
        try {
            if (invRows.length) await upsertInChunks(cfg().tables.inventory, invRows);
            counts.inventory = invRows.length;
        } catch (e) { invOk = false; console.error('فشل رفع المخزون إلى Supabase:', e); errors.push('mg_inventory: ' + (e.message || e)); }
        if (invOk) await pruneMissing(cfg().tables.inventory, new Set(invRows.map(r => r.id)), 'mg_inventory', errors);

        const txRows = [];
        const txErrorsBefore = errors.length;
        transactions.forEach(t => {
            try { txRows.push(mapTransaction(t, accounts)); }
            catch (e) { console.error('تعذر تجهيز حركة للمزامنة:', t && t.type, e); errors.push('حركة ' + (t && t.type) + ': ' + e.message); }
        });
        let txOk = errors.length === txErrorsBefore;
        try {
            if (txRows.length) await upsertInChunks(cfg().tables.transactions, txRows);
            counts.transactions = txRows.length;
        } catch (e) { txOk = false; console.error('فشل رفع الحركات إلى Supabase:', e); errors.push('mg_transactions: ' + (e.message || e)); }
        if (txOk) await pruneMissing(cfg().tables.transactions, new Set(txRows.map(r => r.id)), 'mg_transactions', errors);

        return { ok: errors.length === 0, errors, counts };
    }

    async function loadAll() {
        await ensureReady();
        const [accRes, invRes, txRes] = await Promise.all([
            client.from(cfg().tables.accounts).select('*').eq('store_id', storeId()).order('created_at', { ascending: true }),
            client.from(cfg().tables.inventory).select('*').eq('store_id', storeId()).order('created_at', { ascending: true }),
            client.from(cfg().tables.transactions).select('*').eq('store_id', storeId()).order('tx_date', { ascending: false }).order('created_at', { ascending: false }).limit(500)
        ]);
        if (accRes.error) { console.error('فشل تحميل الحسابات من Supabase:', accRes.error); throw accRes.error; }
        if (invRes.error) { console.error('فشل تحميل المخزون من Supabase:', invRes.error); throw invRes.error; }
        if (txRes.error) { console.error('فشل تحميل الحركات من Supabase:', txRes.error); throw txRes.error; }
        return { accounts: accRes.data || [], inventory: invRes.data || [], transactions: txRes.data || [] };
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
        if (window.MIZAN_SUPABASE_STATUS) window.MIZAN_SUPABASE_STATUS.user = data && data.user ? data.user.email : null;
        return data;
    }

    async function signOut() {
        if (!client) return;
        const { error } = await client.auth.signOut();
        if (error) throw error;
        if (window.MIZAN_SUPABASE_STATUS) window.MIZAN_SUPABASE_STATUS.user = null;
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
        loadAll: loadAll,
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
