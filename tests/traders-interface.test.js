// اختبارات واجهة التجار (المحلات المجاورة) وصفحة حساب التاجر:
// - كروت صغيرة 4 عرضًا في الشاشات الكبيرة بلا مربعات الأرصدة/الذهب القديمة للتاجر فقط، وبقية الأنواع كما هي.
// - الضغط المزدوج يفتح صفحة التاجر: يمين «أديت له» من المصوغات بالمحل، ويسار «أخذت منه» مسجلة يدويًا.
// - بحث حر فوري بالباركود/الاسم/الوزن لا يتأثر بالهمزات ولا بنقطتي الياء، مع تصنيفات قابلة للفتح ومسح باركود.
// - الأجر مبلغ ثابت اختياري (فراغ = غير محدد)، والقطع قابلة للتعديل، و«ارجاع» بلا أي فرق أو أجر أو ترحيل.
// - تحويل الجرامات بين العيارات (21/24...) بالمليجرام الصحيح استعدادًا لتسوية لم تُشرح بعد.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const mathCode = fs.readFileSync(new URL('../gold-math.js', import.meta.url), 'utf8');

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(mathCode, sandbox);
const GoldMath = sandbox.GoldMath;
assert.ok(GoldMath, 'gold-math.js يجب أن يعرّف GoldMath');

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

test('تحويل الجرامات بين العيارات يحفظ الذهب الخالص بدقة مليجرام صحيحة', () => {
    assert.strictEqual(GoldMath.convertWeightBetweenKarats('24.000', 21, 24), 21000n, '24 جم عيار 21 تُرد 21 جم عيار 24');
    assert.strictEqual(GoldMath.convertWeightBetweenKarats('24.000', 21, 18), 28000n, '24 جم عيار 21 = 28 جم عيار 18');
    assert.strictEqual(GoldMath.convertWeightBetweenKarats('10.000', 18, 21), 8571n, '10 جم عيار 18 = 8.571 جم عيار 21 لأقرب مليجرام');
    assert.strictEqual(GoldMath.convertWeightBetweenKarats('1.000', 14, 24), 583n, 'تدوير نصف لأعلى مرة واحدة عند الناتج النهائي فقط');
    assert.strictEqual(GoldMath.convertWeightBetweenKarats('7.250', 21, 21), 7250n, 'نفس العيار يعيد الوزن كما هو');
    assert.strictEqual(GoldMath.convertWeightBetweenKarats('0.000', 21, 24), 0n);
    assert.strictEqual(GoldMath.formatGrams(GoldMath.convertWeightBetweenKarats('24.000', 21, 24)), '21.000');
    assert.throws(() => GoldMath.convertWeightBetweenKarats('-1.000', 21, 24), /سالب/);
    assert.throws(() => GoldMath.convertWeightBetweenKarats('1.000', 0, 24), /عيار المصدر خارج النطاق/);
    assert.throws(() => GoldMath.convertWeightBetweenKarats('1.000', 21, 25), /عيار الهدف خارج النطاق/);
    assert.throws(() => GoldMath.convertWeightBetweenKarats('1.000', '21.5', 24), /عددًا صحيحًا/);
});

test('تطبيع البحث الحر: الهمزات ونقطتا الياء والألف المقصورة والتشكيل والأرقام العربية لا تؤثر', () => {
    const normalize = new Function(extractFn('normalizeArabicSearchText') + '\nreturn normalizeArabicSearchText;')();
    assert.strictEqual(normalize('إسورة'), normalize('اسورة'), 'الهمزة على الألف لا تؤثر');
    assert.strictEqual(normalize('أسورة'), normalize('اسورة'));
    assert.strictEqual(normalize('آسية'), normalize('اسيه'));
    assert.strictEqual(normalize('حلى'), normalize('حلي'), 'الياء بنقطتين والألف المقصورة متكافئتان في البحث');
    assert.strictEqual(normalize('حلي'), 'حلي');
    assert.strictEqual(normalize('مُحَمَّد'), normalize('محمد'), 'التشكيل يُزال');
    assert.strictEqual(normalize('١٢.٥'), '12.5', 'الأرقام العربية تُحوّل للأرقام الغربية');
    assert.strictEqual(normalize('إسوِرة'), normalize('اسوره'));
    const normalizeBarcode = new Function(
        extractFn('normalizeArabicSearchText') + '\n' + extractFn('normalizeBarcodeSearchText') + '\nreturn normalizeBarcodeSearchText;'
    )();
    assert.strictEqual(normalizeBarcode('MG-ABC-1'), 'mgabc1');
    assert.strictEqual(normalizeBarcode('mg abc 1'), 'mgabc1', 'مسافات وفواصل الباركود لا تؤثر');
});

test('البحث الحر يطابق بالباركود أو الاسم أو الوزن مع كل حرف جديد', () => {
    const code = [
        extractFn('normalizeArabicSearchText'),
        extractFn('normalizeBarcodeSearchText'),
        extractFn('traderItemWeightText'),
        extractFn('traderItemMatchesSearch')
    ].join('\n');
    const factory = new Function(
        'GoldMath', 'inventoryGroupOf', 'inventoryGroupLabel',
        code + '\nreturn { normalizeArabicSearchText: normalizeArabicSearchText, traderItemMatchesSearch: traderItemMatchesSearch };'
    );
    const api = factory(GoldMath, () => 'jewelry21', () => 'ذهب عيار 21');
    const earring = { name: 'إسورة ذهب', barcode: 'MG-ABC-1', weight: '12.500', karat: 21, category: 'المشغولات الذهبية' };
    assert.strictEqual(api.traderItemMatchesSearch(earring, api.normalizeArabicSearchText('اسورة')), true, 'بحث بالاسم رغم همزة الصنف');
    assert.strictEqual(api.traderItemMatchesSearch(earring, api.normalizeArabicSearchText('MGABC')), true, 'بحث جزئي بالباركود');
    assert.strictEqual(api.traderItemMatchesSearch(earring, api.normalizeArabicSearchText('12.5')), true, 'بحث بالوزن');
    assert.strictEqual(api.traderItemMatchesSearch(earring, ''), true, 'خانة فارغة تعرض الكل');
    assert.strictEqual(api.traderItemMatchesSearch(earring, api.normalizeArabicSearchText('سلسلة')), false, 'غير المطابق يُستبعد');
    const pendant = { name: 'حلى', barcode: null, weight: '3.250', karat: 18, category: 'المشغولات الذهبية' };
    assert.strictEqual(api.traderItemMatchesSearch(pendant, api.normalizeArabicSearchText('حلي')), true, 'حلي بنقطتين تجد حلى بالألف المقصورة');
});

test('الأجر مبلغ ثابت اختياري بقروش صحيحة وليس نسبة، والفراغ يُحفظ غير محدد', () => {
    const parseWage = new Function('GoldMath', extractFn('parseTraderWageAmount') + '\nreturn parseTraderWageAmount;')(GoldMath);
    assert.strictEqual(parseWage(''), null, 'الحفظ بدون مبلغ أجر مقبول');
    assert.strictEqual(parseWage('   '), null);
    assert.strictEqual(parseWage('1500'), '1500.00');
    assert.strictEqual(parseWage('1500.5'), '1500.50');
    assert.strictEqual(parseWage('0'), '0.00', 'صفر صريح يختلف عن الفراغ');
    assert.throws(() => parseWage('-5'), /الأجر لا يمكن أن يكون سالبًا/);
    assert.throws(() => parseWage('10.999'), /خانات عشرية/, 'أكثر من خانتين عشريتين يُرفض بدل التدوير الصامت');
    assert.match(html, /الأجر \(ج\.م\)/, 'حقل الأجر معنون بالمبلغ بالجنيه');
    assert.ok(!html.includes('الأجر مبلغ ثابت بالجنيه عن كل قطعة وليس نسبة مئوية'), 'بلا شرح داخل خانات التجار — حقل الأجر معنون بالمبلغ فقط');
    assert.match(html, /id="trader-taken-wage"[^>]*placeholder="غير محدد بعد"/, 'يُقبل الفراغ في حقل الأجر');
});

test('شبكة التجار 4 عرضًا في الشاشات الكبيرة وبطاقة التاجر صغيرة بلا مربعات الأرصدة والذهب', () => {
    assert.match(html, /id="traders-cards" class="[^"]*lg:grid-cols-4/, 'أربع أعمدة في الشاشات الكبيرة (4×3 بالالتفاف الطبيعي)');
    assert.match(html, /id="trader-list-search"[^>]*oninput="onTraderListSearch\(this\.value\)"/, 'بحث فوري في قائمة التجار أثناء الكتابة');
    const render = fnBody('renderCards');
    const traderBranch = render.slice(0, render.indexOf("container.innerHTML = items.length ? items.map(a => `") === -1 ? render.length : render.indexOf("container.innerHTML = items.length ? items.map(a => `"));
    assert.match(render, /if \(type === 'تاجر'\)/, 'تبسيط البطاقة مقصور على التجار فقط');
    assert.ok(!/>نقدي</.test(traderBranch) && !/>محفظة</.test(traderBranch) && !/>بنكي</.test(traderBranch), 'لا مربعات نقدي/محفظة/بنكي في بطاقة التاجر');
    assert.ok(!/>سبائك</.test(traderBranch) && !/>جنيهات</.test(traderBranch) && !/>مشغولات</.test(traderBranch) && !/>كسر</.test(traderBranch), 'لا مربعات سبائك/جنيهات/مشغولات/كسر في بطاقة التاجر');
    assert.match(render, /ondblclick="openTraderAccount\(/, 'الضغط المزدوج يفتح صفحة حساب التاجر');
    assert.match(render, />نقدي</, 'بطاقات العملاء والأبونيهات والورش تبقى بمربعاتها كما هي');
    assert.match(render, />مشغولات</, 'بقية الأنواع تحتفظ بمربعات الذهب كما هي');
});

test('صفحة التاجر مقسومة: اليمين «أديت له» من مصوغاتي واليسار «أخذت منه»', () => {
    assert.match(html, /id="trader-account-page"/, 'صفحة حساب التاجر موجودة في تبويب التجار');
    assert.match(html, /onclick="openTraderGivePicker\(\)"[^>]*>أديت له</, 'اختيار «أديت له» في أول صفحة التاجر');
    assert.match(html, /onclick="openTraderTakenModal\(\)"[^>]*>أخذت منه</, 'اختيار «أخذت منه» في أول صفحة التاجر');
    const pageStart = html.indexOf('id="trader-account-page"');
    const givenIdx = html.indexOf('id="trader-given-list"', pageStart);
    const takenIdx = html.indexOf('id="trader-taken-list"', pageStart);
    assert.ok(pageStart >= 0 && givenIdx > pageStart && takenIdx > givenIdx, 'الجانب الأيمن (أديت له) يسبق الأيسر (أخذت منه) في التخطيط');
    const render = fnBody('renderTraderAccountPage');
    assert.match(render, /direction === 'given'/, 'اليمين يعرض القطع المعطاة');
    assert.match(render, /direction === 'taken'/, 'اليسار يعرض القطع المأخوذة');
    assert.match(render, /returnTraderPiece\(/, 'زر ارجاع أمام كل صنف في صفحة التاجر');
    assert.match(render, /openTraderTakenModal\(/, 'زر تعديل أمام القطع المأخوذة');
});

test('منتقي «أديت له»: بحث فوري وتصنيفات قابلة للفتح ومسح باركود ونقل للجانب الأيمن', () => {
    assert.match(html, /id="trader-item-search"[^>]*oninput="renderTraderItemPicker\(\)"/, 'البحث يتحدث مع كل حرف جديد');
    assert.match(html, /id="trader-item-search"[^>]*onkeydown="onTraderItemSearchKeydown\(event\)"/, 'المسح بالباركود (إدخال + Enter) يختار القطعة مباشرة');
    assert.match(html, /id="trader-item-groups"/, 'التصنيفات تبويبات قابلة للاختيار');
    assert.match(html, /onclick="scanTraderItemBarcode\(\)"/, 'زرار مسح باركود بالكاميرا في المنتقي');
    assert.match(html, /id="trader-barcode-video"/, 'معاينة كاميرا المسح داخل المنتقي');
    const picker = fnBody('renderTraderItemPicker');
    assert.match(picker, /<details open/, 'التصنيفات تُفتح كأقسام قابلة للطي والاختيار منها');
    assert.match(picker, /selectTraderPickerItem\(/, 'اختيار القطعة من القائمة');
    assert.match(picker, /INVENTORY_GROUPS/, 'المنتقي يعرض مجموعات المصوغات بالمحل');
    const scan = fnBody('scanTraderItemBarcode');
    assert.match(scan, /BarcodeDetector/, 'المسح الفعلي يتم بـ BarcodeDetector عند توفره');
    assert.match(scan, /getUserMedia/, 'فتح كاميرا الجهاز للمسح');
    const keydown = fnBody('onTraderItemSearchKeydown');
    assert.match(keydown, /normalizeBarcodeSearchText\(item\.barcode/, 'مطابقة الباركود الممسوح مع قطع المخزون');
    assert.match(keydown, /confirmGivePieceToTrader\(\)/, 'الباركود المطابق يُعطى للتاجر مباشرة');
    const give = fnBody('confirmGivePieceToTrader');
    assert.match(give, /direction: 'given'/, 'القطعة تُسجل معطاة للتاجر');
    assert.match(give, /inventoryId: item\.id/, 'القيد مربوط بقطعة المصوغات الأصلية');
    assert.match(give, /GoldMath\.toMilligrams\(String\(item\.weight\)\)/, 'وزن القطعة يُرحّل بالمليجرام الصحيح');
});

test('القطعة المعطاة تخرج من المصوغات والأوزان الرئيسية واختيار البيع حتى تُرجع', () => {
    const totals = fnBody('computeAvailableGoldTotals');
    assert.match(totals, /givenIds\.has\(item\.id\)/, 'أوزان الرئيسية تستثني القطع المعطاة للتجار');
    const grid = fnBody('renderInventoryGrid');
    assert.match(grid, /isAvailableInShop\(item\)/, 'شبكة المصوغات بالمحل تستثني القطع المعطاة');
    const sales = fnBody('initSalesTab');
    assert.match(sales, /isAvailableInShop\(i\)/, 'قائمة أصناف الفاتورة تستثني القطع المعطاة');
    const sell = fnBody('sellInventoryItem');
    assert.match(sell, /isPieceGivenToTrader\(item\)/, 'حارس منع بيع قطعة عند تاجر آخر');
    const add = fnBody('addItemToInvoice');
    assert.match(add, /isPieceGivenToTrader\(item\)/, 'حارس منع إضافة قطعة عند تاجر للفاتورة');
    const del = fnBody('deleteInventoryItem');
    assert.match(del, /isPieceGivenToTrader\(item\)/, 'حارس منع حذف قطعة عند تاجر قبل إرجاعها');
});

test('«أخذت منه»: تسجيل يدوي قابل للتعديل بعد الحفظ ولو بلا أجر', () => {
    assert.match(html, /id="trader-taken-name"/, 'حقل اسم القطعة');
    assert.match(html, /id="trader-taken-weight"/, 'حقل وزن القطعة');
    assert.match(html, /id="trader-taken-karat"/, 'حقل عيار القطعة');
    assert.match(html, /id="trader-taken-wage"/, 'حقل أجر القطعة');
    assert.match(html, /id="trader-taken-category"/, 'حقل تصنيف القطعة (ذهب/فضة)');
    const save = fnBody('saveTraderTakenPiece');
    assert.match(save, /GoldMath\.toMilligrams\(weightText\)/, 'الوزن يُتحقق بالمليجرامات الصحيحة');
    assert.match(save, /weightMg <= 0n/, 'وزن صفر أو سالب يُرفض');
    assert.match(save, /parseTraderWageAmount\(/, 'الأجر يُتحقق كقيمة مبلغ اختيارية');
    assert.match(save, /GoldMath\.parseKaratValue\(/, 'العيار يُتحقق ضمن 1..24 للذهب');
    assert.match(save, /direction: 'taken'/, 'القطعة تُسجل مأخوذة من التاجر');
    assert.match(save, /piece\.wageAmount = wageAmount/, 'التعديل اللاحق يحدّث الأجر (بما فيه من فراغ إلى قيمة)');
    const open = fnBody('openTraderTakenModal');
    assert.match(open, /wageEl\.value = piece\.wageAmount/, 'التعديل يعيد ملء الأجر المحفوظ أو الفراغ');
    assert.match(open, /direction === 'taken'/, 'التعديل مقصور على قطع هذا التاجر المأخوذة');
    const render = fnBody('renderTraderAccountPage');
    assert.match(render, /traderPieceWageText\(piece\)/, 'أجر القطعة المأخوذة يُعرض عبر دالة الأجر');
    assert.match(fnBody('traderPieceWageText'), /غير محدد بعد/, 'القطعة بلا أجر تُعرض «غير محدد بعد» لا كصفر');
});

test('«ارجاع» يعيد القطعة لمكانها دون أي فرق ودون أجر ودون أي ترحيل مالي', () => {
    const ret = fnBody('returnTraderPiece');
    assert.match(ret, /direction === 'given'/, 'للقطعة المعطاة رسالة رجوع للمصوغات بالمحل');
    assert.match(ret, /دون احتساب أي فرق/, 'لا حساب لأي فرق عند الإرجاع');
    assert.match(ret, /دون دفع أي طرف أجرًا للطرف الآخر/, 'لا أجر لأي طرف عند الإرجاع');
    assert.match(ret, /filter\(function \(p\) \{ return p\.id !== pieceId; \}\)/, 'الإرجاع إلغاء قيد العرض فقط فتعود القطعة تلقائيًا');
    assert.ok(!/postPiastresToAccountField|invoiceCashTargetAccount|\.cash\s*=|\.wallet\s*=|\.bank\s*=/.test(ret), 'الإرجاع لا يمس أي رصيد نقدي/محفظة/بنكي');
    assert.ok(!/GoldMath\.(invoiceRow|valuePiastres|toPiastres)/.test(ret), 'الإرجاع لا يحسب أي قيمة مالية');
});

test('قطع التجار بلا أي تغيير في ارتباطات الحسابات والحركات الحالية، مع مزامنة سحابية مستقلة', () => {
    assert.match(html, /parsed\.traderPieces = \[\]/, 'التخزين المحلي يهيئ قائمة قطع التجار للنسخ القديمة');
    assert.match(db, /function mapTraderPiece/, 'قطع العهد تُزامن في جداولها المستقلة دون مساس بجداول الحسابات والمخزون والحركات');
    assert.match(db, /accounts\.find\(a => a\.name === t\.account\)/, 'ربط الحركات بالحسابات بالاسم كما هو دون تغيير');
    assert.match(html, /gold-math\.js\?v=7/, 'نسخة مكتبة الحساب محدثة مع قاعدة تحويل العيارات الجديدة');
    assert.match(sw, /mizan-gold-pro-v(9|1[0-9])/, 'كاش Service Worker محدث حتى لا تعلق نسخة قديمة');
    assert.match(sw, /gold-math\.js\?v=7/, 'أصل التطبيق في الكاش يشير للنسخة الجديدة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
});
