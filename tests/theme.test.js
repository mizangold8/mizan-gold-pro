// اختبار هوية اللون: البرنامج كحلي غامق بالكامل — لا أثر للبرتقالي (amber) في أي عنصر.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('لا توجد أي كلاسات برتقالية (amber) في الصفحة', () => {
    assert.ok(!html.includes('amber-'), 'يجب ألا يتبقى أي لون amber في index.html');
    assert.ok(!html.includes('#d97706') && !html.includes('#b45309'), 'يجب إزالة برتقالي الهيدر القديم');
});

test('الهيدر الرئيسي بتدرج كحلي غامق', () => {
    assert.ok(html.includes('#1D2739'), 'يجب وجود درجة الكحلي المأخوذة من لوحة الأسعار المرجعية #1D2739');
    assert.ok(html.includes('#141D2B'), 'يجب وجود الدرجة الأغمق #141D2B في التدرج');
    assert.match(html, /\.gold-gradient\s*\{[^}]*#1D2739[^}]*#141D2B/, 'تدرج الهيدر يجب أن يكون كحليًا غامقًا بدرجة اللوحة المرجعية');
});

test('البرنامج فاتح وصف الأزرار كحلي غامق بدرجة اللوحة المرجعية', () => {
    assert.match(html, /body\s*\{[^}]*background-color:\s*#F1F5F9/, 'خلفية البرنامج فاتحة');
    assert.match(html, /<nav class="bg-\[#1B2436\]/, 'صف الأزرار كحلي غامق بدرجة #1B2436 المأخوذة من اللوحة');
    assert.match(html, /<section id="tab-sales"[\s\S]*?bg-white/, 'شاشات العمل الداخلية فاتحة (كروت بيضاء)');
});

test('الشاشة الرئيسية تحتفظ بشكلها الغامق المعتمد', () => {
    const dashStart = html.indexOf('id="tab-dashboard"');
    const dashEnd = html.indexOf('id="tab-customers"');
    assert.ok(dashStart !== -1 && dashEnd > dashStart, 'يجب وجود قسم الشاشة الرئيسية');
    const dash = html.slice(dashStart, dashEnd);
    assert.match(dash, /bg-\[#12284B\][^"]*p-5/, 'كروت الشاشة الرئيسية تظل غامقة كما اعتمدها صاحب المحل');
    assert.match(dash, /text-\[#D4AF37\]/, 'قيم الشاشة الرئيسية تظل ذهبية على الغامق');
});

test('الشاشة الرئيسية بلا كارت نظرة عامة أسفل الكروت', () => {
    assert.ok(!html.includes('نظرة عامة على النظام'), 'يجب حذف عنوان كارت النظرة العامة من أسفل الرئيسية');
    assert.ok(!html.includes('هذا هو الشكل النهائي المعتمد'), 'يجب حذف نص النظرة العامة من أسفل الرئيسية');
});

test('الهيدر وصف الأزرار ثابتان أثناء النزول بالصفحة (غلاف sticky واحد)', () => {
    const headStart = html.indexOf('<div class="sticky top-0 z-40">');
    const headerIdx = html.indexOf('<header');
    const navIdx = html.indexOf('<nav');
    const mainIdx = html.indexOf('<!-- المحتوى -->');
    assert.ok(headStart !== -1 && headStart < headerIdx && headerIdx < navIdx && navIdx < mainIdx, 'غلاف التثبيت يجب أن يضم الهيدر وصف الأزرار معًا قبل المحتوى');
    assert.ok(!/<header[^>]*sticky/.test(html), 'الهيدر نفسه لا يحمل sticky منفصلًا');
    assert.ok(!/<nav[^>]*sticky/.test(html), 'صف الأزرار نفسه لا يحمل sticky منفصلًا');
});

test('سعر بيع كارت اللوحة بالأخضر وسعر الشراء بالذهبي كما في اللوحة المرجعية', () => {
    assert.match(html, /id="gold-approved-sell-21" class="[^"]*text-\[#6EE7B7\]/, 'سعر البيع المعتمد أخضر #6EE7B7');
    assert.match(html, /id="gold-approved-buy-21" class="[^"]*text-\[#D4AF37\]/, 'سعر الشراء المعتمد ذهبي #D4AF37');
});

test('جملة السعر المعتمد الآن بالذهبي العريض في منتصف السعرين', () => {
    const titleMatch = html.match(/<h2 class="[^"]*font-black text-\[#D4AF37\][^"]*">السعر المعتمد الآن · جرام عيار 21<\/h2>/);
    assert.ok(titleMatch, 'الجملة يجب أن تكون بالذهبي العريض');
    const buyIdx = html.indexOf('id="gold-approved-buy-21"');
    const titleIdx = html.indexOf('السعر المعتمد الآن · جرام عيار 21');
    const sellIdx = html.indexOf('id="gold-approved-sell-21"');
    assert.ok(buyIdx !== -1 && titleIdx > buyIdx && sellIdx > titleIdx, 'الجملة في المنتصف بين صندوقي الشراء والبيع');
});

test('كارت أسعار 21 ملاصق لصف الأزرار وفاتح بسيطًا بتباين واضح', () => {
    assert.match(html, /\.price-hero\s*\{[^}]*#31435F[^}]*#24344D/, 'خلفية كارت السعر فاتحة بسيطًا بدرجتي كحلي أفتح من الغامق الأساسي');
    assert.match(html, /<section id="tab-goldprices" class="[^"]*-mt-6/, 'القسم ملاصق لصف الأزرار بلا فجوة علوية');
    assert.match(html, /class="price-hero border-x-2 border-b-2[^"]*rounded-b-2xl/, 'الكارت ملتصق من الأعلى ومستدير من الأسفل فقط');
    assert.match(html, /id="gold-approved-meta" class="[^"]*text-\[#F1DC9A\]/, 'سطر آخر اعتماد بذهبي فاتح واضح على الخلفية الفاتحة بسيطًا');
});

test('اسم البرنامج في الهيدر بالإنجليزية Mizan Gold Pro', () => {
    assert.ok(html.includes('Mizan Gold Pro'), 'يجب أن يكون الاسم Mizan Gold Pro');
    assert.ok(!html.includes('ميزان جولد PRO'), 'يجب إزالة الاسم العربي القديم من الهيدر');
});

test('الأزرار ثلاثية الأبعاد: ذهبية بكتابة سوداء وتنزل عند الضغط عليها', () => {
    assert.match(html, /\.btn-3d\s*\{[^}]*#D4AF37[^}]*color:\s*#000/, 'الزرار ثلاثي الأبعاد ذهبي وكتابته سوداء');
    assert.match(html, /\.btn-3d:active\s*\{[^}]*translateY\(4px\)/, 'الزرار ينزل لأسفل عند الضغط عليه');
    assert.match(html, /\.btn-3d:active\s*\{[^}]*0 1px 0/, 'ظل الزرار ينكمش عند الضغط لنحاكي النزول');
    assert.match(html, /\.btn-3d-secondary:active\s*\{[^}]*translateY\(4px\)/, 'الأزرار الثانوية أيضًا تنزل عند الضغط');
});

test('الأزرار في مجموعات بإطار ذهبي والتبويب النشط مضغوط ذهبي', () => {
    assert.match(html, /\.btn-group\s*\{[^}]*border:[^}]*212,175,55|border:\s*2px solid rgba\(212,175,55/, 'مجموعة الأزرار بإطار ذهبي');
    assert.match(html, /\.tab-btn\.tab-active\s*\{[^}]*#D4AF37[^}]*color:\s*#000/, 'التبويب النشط ذهبي بكتابة سوداء');
    assert.ok(html.includes('class="btn-group'), 'يجب وجود مجموعات أزرار فعلية في الواجهة');
    const switchFnStart = html.indexOf('function switchTab');
    const switchFn = html.slice(switchFnStart, html.indexOf('function changeStoreName', switchFnStart));
    assert.match(switchFn, /toggle\('tab-active'/, 'التبديل بين التبويبات يضبط كلاس النشط ثلاثي الأبعاد');
    assert.ok(!switchFn.includes('bg-blue-50'), 'يجب إزالة كلاسات النشط القديمة الفاتحة');
});

test('أزرار الإجراءات الأساسية تستخدم كلاس btn-3d', () => {
    const count = (html.match(/<button[^>]*class="[^"]*\bbtn-3d\b(?!-)/g) || []).length;
    assert.ok(count >= 10, 'يجب أن تكون أزرار الإجراءات الأساسية ثلاثية الأبعاد، وُجد: ' + count);
});

test('حدود الأزرار كلها باللون الذهبي', () => {
    assert.match(html, /\.btn-3d\s*\{[^}]*border:\s*2px solid #D4AF37/, 'حد زرار الإجراء الأساسي ذهبي واضح');
    assert.match(html, /\.btn-3d-secondary\s*\{[^}]*border:\s*2px solid #D4AF37/, 'حد الزرار الثانوي ذهبي واضح');
    assert.match(html, /\.tab-btn\s*\{[^}]*border:\s*2px solid rgba\(212,175,55/, 'حد أزرار التبويبات ذهبي');
    assert.match(html, /\.tab-btn\.tab-active\s*\{[^}]*border:\s*2px solid #D4AF37/, 'حد التبويب النشط ذهبي كامل');
});

test('زرار أسعار الذهب بين الرئيسية والعملاء في صف الأزرار', () => {
    const dashIdx = html.indexOf('data-tab="dashboard"');
    const goldIdx = html.indexOf('data-tab="goldprices"');
    const custIdx = html.indexOf('data-tab="customers"');
    assert.ok(dashIdx !== -1 && goldIdx !== -1 && custIdx !== -1, 'يجب وجود الأزرار الثلاثة');
    assert.ok(dashIdx < goldIdx && goldIdx < custIdx, 'ترتيب الأزرار: الرئيسية ثم أسعار الذهب ثم العملاء');
    assert.strictEqual((html.match(/data-tab="goldprices"/g) || []).length, 1, 'زرار أسعار الذهب مرة واحدة فقط');
});
