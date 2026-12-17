// اختبارات تعديلات المصوغات بالمحل:
// 1) الصنف المباع يختفي من قائمة المخزن.
// 2) المصنعية نسبة مئوية تُستدعى تلقائيًا عند بيع القطعة، مع حد أدنى يمنع النزول عنه دون موافقة صاحب المحل بكلمة مروره.
// 3) توليد باركود فريد بزرار، ومعاينة طباعة ملصق مناسب للدوران حول القطعة قبل تنفيذ الطباعة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/20261217040000_labor_percent.sql', import.meta.url), 'utf8');

function extractFn(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    let i = html.indexOf('{', start);
    let depth = 0;
    let j = i;
    for (; j < html.length; j++) {
        if (html[j] === '{') depth++;
        else if (html[j] === '}') { depth--; if (depth === 0) break; }
    }
    return html.slice(start, j + 1).replace(/\r/g, '');
}

function fnBody(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    const nextFn = html.indexOf('\n        function ', start + 1);
    const nextAsync = html.indexOf('\n        async function ', start + 1);
    const candidates = [nextFn, nextAsync].filter(v => v > start);
    const end = candidates.length ? Math.min(...candidates) : html.length;
    return html.slice(start, end);
}

test('الصنف المباع لا يظهر في قائمة المصوغات بالمحل', () => {
    const grid = fnBody('renderInventoryGrid');
    assert.match(grid, /item\.status === 'متاح' &&/, 'الشبكة تحصر العرض في القطع المتاحة فقط');
    assert.match(grid, /لا توجد أصناف في هذه المجموعة بعد/, 'رسالة الفراغ تبقى واضحة بعد إخفاء المباع');
});

test('توليد الباركود الفريد لا يكرر باركودًا موجودًا', () => {
    const fn = new Function(extractFn('generateUniqueBarcodeValue') + '\nreturn generateUniqueBarcodeValue;')();
    const first = fn([], 1734500000000);
    assert.match(first, /^MG[0-9A-Z]+$/, 'الباركود المولد يبدأ بـ MG وحروف وأرقام قابلة للمسح');
    assert.strictEqual(fn([first], 1734500000000), first + '-1', 'عند التكرار يُضاف لاحقة مميزة');
    assert.strictEqual(fn([first, first + '-1'], 1734500000000), first + '-2');
    assert.throws(() => fn([], 'ليس رقمًا'), /غير صالح/);
    assert.match(html, /onclick="generateItemBarcode\(\)"/, 'يجب وجود زرار توليد باركود فريد بجانب حقل الباركود');
    assert.match(html, /توليد باركود فريد/, 'نص زرار التوليد واضح');
});

test('نموذج الصنف فيه نسبة المصنعية والحد الأدنى وحفظهما مع التحقق', () => {
    assert.match(html, /id="inv-labor-percent"/, 'يجب وجود حقل نسبة المصنعية');
    assert.match(html, /id="inv-labor-min-percent"/, 'يجب وجود حقل الحد الأدنى للمصنعية');
    assert.ok(!html.includes('id="inv-labor"'), 'يجب إزالة حقل مبلغ المصنعية القديم لكل جرام');
    const save = fnBody('saveInventoryItem');
    assert.match(save, /parseScaledDecimal\(.*نسبة المصنعية/, 'نسبة المصنعية تُتحقق بدقة منزلتين');
    assert.match(save, /الحد الأدنى للمصنعية لا يمكن أن يكون أكبر من نسبة المصنعية/, 'الحد الأدنى لا يتجاوز النسبة نفسها عند الإضافة');
    assert.match(save, /laborPercent: laborPercentText/, 'النسبة تُحفظ مع الصنف');
    assert.match(save, /laborMinPercent: laborMinPercentText/, 'الحد الأدنى يُحفظ مع الصنف');
});

test('بيع القطعة يستدعي نسبتها تلقائيًا ويعرض مبلغ المصنعية محسوبًا', () => {
    const add = fnBody('addItemToInvoice');
    assert.match(add, /item\.laborPercent/, 'النسبة المحفوظة بالقطعة تُقرأ عند البيع');
    assert.match(add, /percentHundredthsFromPerGram/, 'القطع القديمة تُستنتج نسبتها من مبلغها لكل جرام');
    assert.match(add, /laborPerGramPiastres/, 'مبلغ مصنعية الجرام يُحسب من النسبة المستدعاة');
    const render = fnBody('renderInvoiceTable');
    assert.match(render, /invoiceRowPercent/, 'إجمالي السطر يُحسب بالنسبة لا بمبلغ ثابت لكل جرام');
    assert.match(render, /updateItemRow\(\$\{index\}, 'laborPercent'/, 'حقل تعديل المصنعية بالفاتورة بالنسبة المئوية');
    assert.match(html, /<th class="p-3">المصنعية \(%\)<\/th>/, 'عنوان عمود المصنعية بالنسبة');
});

test('النزول تحت الحد الأدنى يتطلب موافقة صاحب المحل بكلمة مروره حتى لصاحب المحل نفسه', () => {
    const update = fnBody('updateItemRow');
    assert.match(update, /pctHundredths < minHundredths/, 'المقارنة مع الحد الأدنى للمصنعية قبل التطبيق');
    assert.match(update, /await approveLaborBelowMinimum\(item, pctHundredths\)/, 'لا تطبيق تحت الحد الأدنى دون موافقة موثقة');
    const approve = fnBody('approveLaborBelowMinimum');
    assert.match(approve, /prompt\(/, 'اسم مستخدم صاحب المحل يُطلب عند التخفيض');
    assert.match(approve, /كلمة مرور صاحب المحل/, 'كلمة مرور صاحب المحل تُطلب صراحة للموافقة');
    assert.match(approve, /verifyShopOwnerCredentials\(ownerEmail, ownerPassword\)/, 'الموافقة تتحقق فعليًا من بيانات صاحب المحل في السحابة');
    assert.match(approve, /رفضت الموافقة/, 'الرفض يُعاد للنسبة السابقة برسالة واضحة');
    assert.match(db, /async function verifyShopOwnerCredentials/, 'التحقق يتم بعميل منفصل لا يمس جلسة البائع');
    assert.match(db, /persistSession: false/, 'جلسة التحقق مؤقتة لا تُخزَّن ولا تستبدل جلسة المستخدم');
    assert.match(db, /role !== 'shop_owner'/, 'لا يُقبل إلا حساب صاحب محل للموافقة');
    assert.match(db, /verifyShopOwnerCredentials: verifyShopOwnerCredentials/, 'الدالة مصدّرة في طبقة الاتصال');
});

test('الزيادة فوق الحد الأدنى حرة بلا طلب موافقة', () => {
    const update = fnBody('updateItemRow');
    const approvalGateIdx = update.indexOf('approveLaborBelowMinimum(item, pctHundredths)');
    const applyIdx = update.indexOf('item.laborPercent =');
    assert.ok(approvalGateIdx !== -1 && applyIdx > approvalGateIdx, 'التطبيق بعد بوابة الموافقة المشروطة فقط');
    assert.match(update, /if \(pctHundredths < minHundredths\)/, 'طلب الموافقة مشروط بالنزول تحت الحد الأدنى فقط');
});

test('معاينة طباعة ملصق الباركود قبل التنفيذ بمقاس مناسب للدوران حول القطعة', () => {
    assert.match(html, /id="barcode-modal"/, 'يجب وجود نافذة معاينة الطباعة');
    assert.match(html, /id="barcode-print-label"[^>]*width:55mm/, 'ملصق الطباعة بمقاس 55 مم مناسب للصق حول القطعة');
    assert.match(html, /barcode-label-shop/, 'الملصق يعرض اسم المحل');
    assert.match(html, /barcode-label-meta/, 'الملصق يعرض وزن القطعة وعيارها');
    assert.match(html, /window\.print\(\)/, 'زرار الطباعة ينفذ الطباعة بعد المعاينة فقط');
    assert.match(html, /@media print/, 'قواعد طباعة تعزل الملصق عن باقي الصفحة');
    const open = fnBody('openBarcodePrint');
    assert.match(open, /JsBarcode/, 'الباركود يُرسم كودًا قابلًا للمسح CODE128');
    assert.match(open, /CODE128/, 'صيغة الباركود CODE128 القياسية');
    assert.match(open, /drawFallbackBarcodeBars/, 'بديل توضيحي عند غياب المكتبة مع تحذير');
    assert.match(html, /onclick="openBarcodePrint\(/, 'زرار طباعة الباركود في كارت كل قطعة');
    assert.match(html, /معاينة طباعة باركود الصنف/, 'المعاينة تعرض الملصق قبل تنفيذ الطباعة');
});

test('نسب المصنعية محفوظة سحابيًا بهجرة مستقلة', () => {
    assert.match(migration, /add column if not exists labor_percent/, 'الهجرة تضيف نسبة المصنعية');
    assert.match(migration, /add column if not exists labor_min_percent/, 'الهجرة تضيف الحد الأدنى');
    assert.match(db, /labor_percent: item\.laborPercent/, 'النسبة تُرفع للسحابة مع الصنف');
    assert.match(db, /labor_min_percent: item\.laborMinPercent/, 'الحد الأدنى يُرفع للسحابة مع الصنف');
    assert.match(db, /invoiceRowPercent/, 'بنود الفاتورة السحابية تُحسب بالنسبة عند وجودها');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
});
