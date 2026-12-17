// اختبارات لوحة أسعار الذهب:
// - عيار 21 يُدخل يدويًا، وباقي العيارات = سعر 21 × (العيار ÷ 21) بقروش صحيحة (تلقائي) أو تعديل يدوي لكل عيار.
// - زر اعتماد السعر يحفظ لقطة الأسعار مع تاريخ/ساعة الاعتماد واسم الحساب المعتمِد في سطر أسفل الجدول وسجل الاعتمادات.
// - فاتورة البيع تستخدم سعر بيع العيار المعتمد، والشراء التلقائي (مبلغ صفر) يستخدم سعر شراء العيار المعتمد.
// - الاعتماد يُزامَن سحابيًا في جدول mg_gold_price_approvals مع قائمة انتظار أوفلاين.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const cfg = fs.readFileSync(new URL('../supabase-config.js', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/20261217020000_gold_price_approvals.sql', import.meta.url), 'utf8');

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
    return nextFn > start ? html.slice(start, nextFn) : html.slice(start);
}

// نفس مكتبة الحسابات التي يستخدمها المتصفح
const mathCode = fs.readFileSync(new URL('../gold-math.js', import.meta.url), 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(mathCode, sandbox);
assert.ok(sandbox.GoldMath, 'gold-math.js يجب أن يعرّف GoldMath');

const pureCode = [
    'var GOLD_KARATS = [24, 21, 18, 14];',
    "var FALLBACK_GOLD_PRICE_21 = '4150.00';",
    extractFn('piastresToPlainText'),
    extractFn('deriveKaratPriceFrom21'),
    extractFn('sanitizeGoldPriceMap'),
    extractFn('sanitizeGoldPrices'),
    extractFn('approvedGoldPriceFrom'),
    extractFn('approvedGoldPriceText'),
    extractFn('purchaseGoldAutoPiastres')
].join('\n');

function runPure(body) {
    return new Function('GoldMath', pureCode + '\n' + body)(sandbox.GoldMath);
}

test('حساب العيارات من 21: سعر العيار × (العيار ÷ 21) مثل اللوحة المرجعية', () => {
    const vals = runPure('return { b24: deriveKaratPriceFrom21("5775.00", 24), b18: deriveKaratPriceFrom21("5775.00", 18), b14: deriveKaratPriceFrom21("5775.00", 14), s24: deriveKaratPriceFrom21("5825.00", 24), s18: deriveKaratPriceFrom21("5825.00", 18), s14: deriveKaratPriceFrom21("5825.00", 14) };');
    assert.strictEqual(vals.b24, '6600.00');
    assert.strictEqual(vals.b18, '4950.00');
    assert.strictEqual(vals.b14, '3850.00');
    assert.strictEqual(vals.s24, '6657.14');
    assert.strictEqual(vals.s18, '4992.86');
    assert.strictEqual(vals.s14, '3883.33');
});

test('سعر العيار للفاتورة: المعتمد أولًا ثم مشتق 21 ثم المسودة اليدوية ثم الافتراضي', () => {
    const out = runPure([
        'var board = { approved: { prices: { "21": { buy: "5775.00", sell: "5825.00", source: "يدوي" }, "18": { buy: "4900.00", sell: "4990.00", source: "يدوي" } }, approvedBy: "adel@mizan.app", approvedAt: "2026-12-16T01:25:29Z" }, draft: { "24": { buy: "7000.00", sell: "7100.00", source: "يدوي" } }, history: [] };',
        'var out = {};',
        'out.sell18 = approvedGoldPriceFrom(board, 18, "بيع");',
        'out.sell24Derived = approvedGoldPriceFrom({ approved: board.approved, draft: null, history: [] }, 24, "بيع");',
        'out.buy24Draft = approvedGoldPriceFrom({ approved: null, draft: board.draft, history: [] }, 24, "شراء");',
        'out.fallback18 = approvedGoldPriceFrom({ approved: null, draft: null, history: [] }, 18, "بيع");',
        'return out;'
    ].join('\n'));
    assert.strictEqual(out.sell18, '4990.00', 'سعر بيع عيار 18 اليدوي المعتمد يُستخدم كما هو');
    assert.strictEqual(out.sell24Derived, '6657.14', 'غياب 24 المعتمد يُشتق من معتمد عيار 21 (5825 × 24/21)');
    assert.strictEqual(out.buy24Draft, '7000.00', 'بدون اعتماد يُستخدم سعر المسودة اليدوي');
    assert.strictEqual(out.fallback18, '3557.14', 'الملاذ الأخير: مشتق من الافتراضي 4150 (4150 × 18/21)');
});

test('مبلغ الشراء التلقائي = الوزن × سعر شراء العيار المعتمد (وعيار 21 افتراضي)', () => {
    const out = runPure([
        'var store = { goldPrices: { approved: { prices: { "21": { buy: "5775.00", sell: "5825.00", source: "يدوي" }, "18": { buy: "4950.00", sell: "4992.86", source: "تلقائي" } }, approvedBy: "adel@mizan.app", approvedAt: "2026-12-16T01:25:29Z" }, draft: null, history: [] } };',
        'return {',
        '  k18: purchaseGoldAutoPiastres("10 جرام عيار 18"),',
        '  k21: purchaseGoldAutoPiastres("12.5 جم عيار 21"),',
        '  def21: purchaseGoldAutoPiastres("10 جرام المشغولات الذهبية"),',
        '  none: purchaseGoldAutoPiastres("ذهب بدون وزن")',
        '};'
    ].join('\n'));
    assert.strictEqual(out.k18, 4950000n, '10 جم عيار 18 × 4950.00 شراء = 49500.00 جنيه');
    assert.strictEqual(out.k21, 7218750n, '12.5 جم عيار 21 × 5775.00 شراء = 72187.50 جنيه');
    assert.strictEqual(out.def21, 5775000n, 'غياب العيار في النص يعني عيار 21');
    assert.strictEqual(out.none, null, 'غياب الوزن يعني عدم إمكان الحساب التلقائي (لا سعر مخترع)');
});

test('تنظيف أسعار الذهب المحفوظة: الصالح يُعاد تطبيعه والفاسد يُسقط بلا مسح باقي البيانات', () => {
    const clean = runPure([
        'return sanitizeGoldPrices({',
        '  draft: { "21": { buy: "5775", sell: "5825.0", source: "يدوي" }, "18": { buy: "abc", sell: "4992.86", source: "يدوي" } },',
        '  approved: { prices: { "21": { buy: "5700.00", sell: "5750.00", source: "يدوي" } }, approvedBy: "samir@mizan.app", approvedAt: "2026-12-15T10:00:00.000Z" },',
        '  history: [{ prices: { "21": { buy: "5600.00", sell: "5650.00", source: "يدوي" } }, approvedBy: "adel@mizan.app", approvedAt: "2026-12-14T09:00:00.000Z" }]',
        '});'
    ].join('\n'));
    assert.strictEqual(clean.draft['21'].buy, '5775.00');
    assert.strictEqual(clean.draft['21'].sell, '5825.00');
    assert.ok(!clean.draft['18'], 'صف عيار به سعر فاسد يُسقط كاملًا ولا يُستخدم سعر مخترع');
    assert.strictEqual(clean.approved.approvedBy, 'samir@mizan.app');
    assert.strictEqual(clean.history.length, 1);
    assert.strictEqual(clean.history[0].prices['21'].sell, '5650.00');
});

test('تبويب أسعار الذهب مستقل بزر تنقل ولوحة خاصة به', () => {
    assert.match(html, /data-tab="goldprices" onclick="switchTab\('goldprices'\)"/, 'يجب وجود زرار تبويب مستقل للأسعار');
    assert.match(html, /<section id="tab-goldprices"/, 'يجب وجود لوحة أسعار الذهب');
    assert.match(html, /id="gold-price-rows"/, 'يجب وجود جدول العيارات');
    assert.match(html, /onclick="approveGoldPrices\(\)"/, 'يجب وجود زر اعتماد السعر');
    assert.match(html, /id="gold-price-approval-line"/, 'يجب وجود سطر الاعتماد أسفل الجدول');
    assert.match(html, /id="gold-price-history"/, 'يجب عرض سجل الاعتمادات');
});

test('جدول الأسعار: مدخلات شراء/بيع لكل عيار ومصدر وإعادة حساب من 21 وتعديل يدوي', () => {
    const render = fnBody('renderGoldPriceBoard');
    assert.match(render, /gp-buy-/, 'يجب وجود مدخل سعر شراء لكل عيار');
    assert.match(render, /gp-sell-/, 'يجب وجود مدخل سعر بيع لكل عيار');
    assert.match(render, /gp-source-/, 'يجب عرض مصدر كل سعر (يدوي/تلقائي)');
    assert.match(render, /recalcGoldPriceFrom21\(/, 'يجب وجود زرار إعادة حساب العيار من 21');
    assert.match(render, /focusGoldPriceInput\(/, 'يجب وجود زرار تعديل يدوي لكل عيار');
    assert.match(html, /function recalcAllGoldPricesFrom21\(/, 'يجب وجود إعادة حساب كل العيارات من 21');
    assert.match(html, /function markGoldPriceManual\(/, 'تعديل أي عيار يدويًا يغير مصدره ليدوي');
    assert.match(html, /function deriveKaratPriceFrom21\(/, 'الحساب التلقائي من 21 يجب أن يكون دالة صريحة');
    assert.match(html, /سعر 21 × \(العيار ÷ 21\)/, 'يجب شرح معادلة الحساب من 21 في الواجهة');
});

test('اعتماد السعر يسجل التاريخ والساعة واسم الحساب ويضيف الاعتماد للسجل', () => {
    const approve = fnBody('approveGoldPrices');
    assert.match(approve, /readGoldPriceDraftFromInputs\(\)/, 'الاعتماد يقرأ الأسعار الحالية من الجدول');
    assert.match(approve, /approvedBy: currentGoldPriceAccountName\(\)/, 'الاعتماد يسجل اسم الحساب المعتمِد');
    assert.match(approve, /approvedAt: new Date\(\)\.toISOString\(\)/, 'الاعتماد يسجل تاريخ وساعة الاعتماد');
    assert.match(approve, /store\.goldPrices\.history\.unshift\(entry\)/, 'الاعتماد يُضاف لأعلى سجل الاعتمادات');
    assert.match(approve, /enqueueGoldApproval\(entry\)/, 'الاعتماد يدخل قائمة الرفع السحابي (أوفلاين أولًا)');
    const nameFn = fnBody('currentGoldPriceAccountName');
    assert.match(nameFn, /MIZAN_SUPABASE_STATUS/, 'اسم الحساب يأتي من جلسة الدخول الحالية');
    const render = fnBody('renderGoldPriceBoard');
    assert.match(render, /gold-price-approval-line/, 'سطر أسفل الجدول يعرض آخر اعتماد');
    assert.match(render, /بواسطة/, 'السطر يعرض اسم الحساب الذي قام بالتعديل');
});

test('فاتورة البيع تستخدم سعر بيع العيار المعتمد والشراء التلقائي يستخدم سعر الشراء', () => {
    const add = fnBody('addItemToInvoice');
    assert.match(add, /approvedGoldPriceText\(item\.karat, 'بيع'\)/, 'سطر الفاتورة يأخذ سعر بيع نفس العيار من اللوحة المعتمدة');
    assert.ok(!html.includes('GOLD_PRICE_PER_GRAM'), 'يجب إزالة السعر الثابت القديم لكل العيارات');
    const modal = fnBody('openTransactionModal');
    assert.match(modal, /purchaseGoldAutoPiastres\(gold\)/, 'الشراء بمبلغ صفر يُحسب تلقائيًا من لوحة الأسعار');
    assert.match(modal, /amountPiastres === 0n/, 'الحساب التلقائي يعمل فقط عند ترك مبلغ الشراء صفرًا (المبلغ اليدوي له الأولوية)');
    assert.match(modal, /شراء/, 'الحساب التلقائي خاص بحركات الشراء');
});

test('مزامنة اعتمادات الأسعار: حفظ وتحميل أحدث اعتماد وقائمة انتظار أوفلاين', () => {
    assert.match(cfg, /goldPrices: 'mg_gold_price_approvals'/, 'يجب ربط جدول اعتمادات الأسعار في الإعدادات');
    assert.match(db, /async function saveGoldPriceApproval/, 'يجب وجود حفظ اعتماد الأسعار في طبقة الاتصال');
    assert.match(db, /async function loadLatestGoldPriceApproval/, 'يجب وجود تحميل أحدث اعتماد في طبقة الاتصال');
    assert.match(db, /normalizeGoldPricesPayload/, 'أسعار الاعتماد تُطبع بقروش صحيحة قبل الحفظ السحابي');
    assert.match(html, /processPendingGoldApprovals/, 'اعتمادات الأسعار المعلقة تُرفع عند عودة الاتصال');
    assert.match(migration, /create table if not exists public\.mg_gold_price_approvals/, 'يجب وجود هجرة جدول اعتمادات الأسعار');
    assert.match(migration, /approved_by/, 'الجدول يحفظ اسم الحساب المعتمِد');
    assert.match(migration, /approved_at/, 'الجدول يحفظ وقت الاعتماد');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
});
