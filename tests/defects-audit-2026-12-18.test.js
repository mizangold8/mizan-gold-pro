// اختبارات انحدار للعيوب الستة المراجَعة في 2026-12-18 (بعد لوحة الشكل الجديدة):
// حذف الحركات، المحل الثابت، الطوابير التالفة، بنود الفواتير، طريقة السداد، حذف الحساب.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const config = fs.readFileSync(new URL('../supabase-config.js', import.meta.url), 'utf8');

test('1) لا حد 500 صامت ولا حذف سحابي مبني على قائمة محلية', () => {
    assert.ok(!/\.limit\(500\)/.test(db), 'ممنوع حد 500 صامت على الحركات');
    assert.ok(!/function pruneMissing/.test(db), 'ممنوع pruneMissing (حذف سحابي مبني على قائمة محلية)');
    assert.ok(!/pruneMissing\(/.test(db), 'ممنوع أي استدعاء لـ pruneMissing');
    assert.match(db, /async function fetchAllRows\(/, 'يجب تحميل السجلات بالصفحات');
    assert.match(db, /\.range\(from, from \+ PAGE_SIZE - 1\)/, 'التحميل يجب أن يستخدم range على صفحات');
    assert.match(db, /async function deleteRows\(/, 'الحذف السحابي يجب أن يكون بمعرفات محددة فقط');
});

test('2) محل المستخدم من بروفايله في mg_profiles مع الرجوع للافتراضي', () => {
    assert.match(db, /let activeStoreId = null/, 'يجب تخزين محل المستخدم المستخرج من البروفايل');
    assert.match(db, /function storeId\(\) \{ return activeStoreId \|\| cfg\(\)\.defaultStoreId; \}/, 'المحل الفعلي أولًا ثم الافتراضي');
    assert.match(db, /async function resolveStoreId\(/, 'يجب قراءة المحل من بروفايل المستخدم');
    assert.match(db, /from\(cfg\(\)\.tables\.profiles\)/, 'القراءة من جدول البروفايلات');
    assert.match(db, /activeStoreId = profile\.store_id/, 'المحل يُؤخذ من store_id في البروفايل');
    assert.match(config, /defaultStoreId: '11111111-1111-1111-1111-111111111111'/, 'المحل الافتراضي يبقى كاحتياط فقط');
    assert.match(html, /await window\.MizanDB\.signIn[\s\S]{0,600}await initCloudData\(\)/, 'بعد تسجيل الدخول تُحمَّل بيانات محل المستخدم من بروفايله');
});

test('3) الطوابير التالفة تظهر كخطأ وتمنع علامة التزامن', () => {
    assert.match(html, /function readQueueEntries\(/, 'قراءة الطوابير يجب أن تمر بدالة واحدة تكتشف التلف');
    assert.match(html, /return \{ ok: false, entries: \[\], error:/, 'التلف يجب أن يُعاد كخطأ صريح لا كقائمة فاضية');
    assert.match(html, /_corrupt_backup_/, 'يجب حفظ نسخة احتياطية من الطابور التالف');
    assert.match(html, /state === 'error'/, 'حالة المزامنة يجب أن تحتوي خطأ ظاهرًا');
    assert.match(html, /⚠️ خطأ — لم تتم المزامنة/, 'نص حالة الخطأ يجب أن يكون واضحًا للمستخدم');
    assert.match(html, /function pendingQueuesError\(/, 'فحص الطوابير قبل أي مزامنة');
    assert.match(html, /if \(!queues\.ok\) \{[\s\S]{0,200}reportQueueCorruption/, 'المزامنة تتوقف وتُظهر الخطأ عند تلف طابور');
    assert.ok(!/function readPendingInvoiceQueue\(\) \{\s*try \{\s*const raw/.test(html), 'ممنوع الرجوع لقائمة فاضية صامتة عند تلف الطابور');
});

test('4) بنود الفواتير تُقرأ من السحابة وتُربط بفاتورتها', () => {
    assert.match(db, /load\(cfg\(\)\.tables\.invoiceItems, 'بنود الفواتير'/, 'loadAll يجب أن يحمّل mg_invoice_items');
    assert.match(db, /invoiceItems: invoiceItems/, 'loadAll يجب أن يرجع بنود الفواتير');
    assert.match(html, /remote\.invoiceItems/, 'التطبيق يجب أن يطبّق بنود الفواتير الواردة');
    assert.match(html, /tx\.items = items/, 'البنود تُربط بالحركة');
    assert.match(html, /البنود \(\$\{t\.items\.length\}\)/, 'البنود تظهر للمستخدم في قائمة الحركات');
});

test('5) زر «إضافة طريقة سداد» يضيف صف سداد فعلي ويُرحّل مبالغه', () => {
    assert.ok(!/function addPaymentMethod\(\) \{\s*alert\('تم تفعيل نظام سداد متعدد الطرق\.'\);/.test(html), 'ممنوع أن يكون الزر تنبيهًا فقط');
    assert.match(html, /data-payment-row/, 'صف السداد يجب أن يكون عنصرًا حقيقيًا');
    assert.match(html, /class="pay-amount/, 'صف السداد يجب أن يحتوي مبلغًا قابلًا للكتابة');
    assert.match(html, /function invoicePaymentSummary\(/, 'يجب تجميع أجزاء السداد قبل الحفظ');
    assert.match(html, /function removePaymentMethod\(/, 'يجب إمكانية حذف صف سداد');
    assert.match(html, /invoiceTx\.payments = postedParts/, 'الفاتورة تحفظ تفصيل أجزاء السداد');
    assert.match(html, /id="inv-payment-rows"/, 'حاوية صفوف السداد موجودة في شاشة المبيعات');
});

test('6) حذف الحساب محظور عند وجود رصيد أو حركات برسالة توضح السبب', () => {
    assert.match(html, /function accountNonZeroBalances\(/, 'يجب فحص أرصدة الحساب قبل الحذف');
    assert.match(html, /function accountTransactions\(/, 'يجب فحص حركات الحساب قبل الحذف');
    assert.match(html, /عليه أرصدة غير مصفّرة/, 'رسالة السبب يجب أن تذكر الأرصدة');
    assert.match(html, /حركة مسجلة في دفتر الحركات/, 'رسالة السبب يجب أن تذكر الحركات');
    assert.match(html, /لا يمكن حذف حساب «' \+ account\.name/, 'الرسالة تذكر اسم الحساب');
    assert.match(html, /deleteCloudRow\('accounts'/, 'الحذف المسموح يُبلَّغ للسحابة بمعرف واحد فقط');
});
