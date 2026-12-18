// اختبارات وضع «بيع من محل آخر» في فاتورة المبيعات وصافي تعامل التاجر:
// - القطعة تُباع من رصيد ليس لدينا: تُكتب بنودها يدويًا، وسعر بيع الذهب من لوحة الأسعار حسب العيار،
//   والمصنعية نسبة يدوية يُحسب مبلغها ومنه إجمالي الفاتورة (بقروش صحيحة BigInt).
// - عند التعليم على «بيع من محل آخر» يظهر بحث حر عن التجار لاختيار صاحب القطعة.
// - عند حفظ الفاتورة تُسجل القطع الخارجية تلقائيًا «أخذت منه» عند التاجر، بلا أي تسوية الآن.
// - صافي الفرق جنب اسم التاجر: جرامات موحدة بعيار 21 (معطاة «لينا» ومأخوذة «علينا») وأجور لكل اتجاه، والفضة منفصلة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(new URL('../gold-math.js', import.meta.url), 'utf8'), sandbox);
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

test('قطعة المحل الآخر: النسبة اليدوية تحسب مبلغ المصنعية وإجمالي السطر من سعر لوحة الأسعار', () => {
    // سعر بيع جرام 21 = 5825.00 (582500 قرش)، نسبة يدوية 7.50% (750 بمقياس المئة)
    const laborPerGram = GoldMath.laborPerGramPiastres(GoldMath.toPiastres('5825.00'), GoldMath.parseScaledDecimal('7.50', 2, 'نسبة المصنعية'));
    assert.strictEqual(GoldMath.plainPiastres(laborPerGram), '436.88', 'مصنعية الجرام = 5825 × 7.5% = 436.875 تُدوّر نصف لأعلى لآخر قرش');
    const row = GoldMath.invoiceRowPercent('10.000', '5825.00', '7.50');
    assert.strictEqual(GoldMath.formatPounds(row.goldScaled), '58,250.00', 'قيمة الذهب = 10 جم × سعر بيع العيار من اللوحة');
    assert.strictEqual(GoldMath.formatPounds(row.laborScaled), '4,368.75', 'مبلغ المصنعية من النسبة اليدوية');
    assert.strictEqual(GoldMath.formatPounds(row.totalScaled), '62,618.75', 'إجمالي البند = الذهب + المصنعية');
    const add = fnBody('addExternalItemToInvoice');
    assert.match(add, /approvedGoldPriceText\(karat, 'بيع'\)/, 'سعر بيع الذهب يُستدعى من لوحة الأسعار حسب عيار القطعة الخارجية');
    assert.match(add, /parseScaledDecimal\(percentText, 2, 'نسبة المصنعية'\)/, 'النسبة اليدوية تتحقق بخانتين عشريتين');
    assert.match(add, /laborPerGramPiastres\(goldPricePiastres, percentHundredths\)/, 'مبلغ مصنعية الجرام يُحسب من النسبة اليدوية');
    assert.match(add, /GoldMath\.toMilligrams\(weightText\)/, 'وزن القطعة اليدوي بالمليجرام الصحيح');
    assert.match(add, /if \(weightMg <= 0n\)/, 'وزن صفر أو سالب يُرفض');
    assert.match(add, /externalTraderId: trader\.id/, 'البند مربوط بالتاجر صاحب القطعة');
});

test('التعليم على «بيع من محل آخر» يظهر مربع بحث حر عن التجار ويخفي اختيار مخزون المحل', () => {
    assert.match(html, /id="inv-external-shop" onchange="onToggleExternalShop\(this\.checked\)"/, 'الخانة مربوطة بمبدّل الوضع الخارجي');
    assert.match(html, /id="inv-external-trader-search"[^>]*oninput="renderExternalTraderOptions\(\)"/, 'بحث حر فوري عن التجار أثناء الكتابة');
    assert.match(html, /id="inv-external-name"/, 'حقل اسم صنف يدوي للقطعة الخارجية');
    assert.match(html, /id="inv-external-karat"/, 'حقل عيار يدوي للقطعة الخارجية');
    assert.match(html, /id="inv-external-weight"/, 'حقل وزن يدوي للقطعة الخارجية');
    assert.match(html, /id="inv-external-labor-percent"/, 'حقل نسبة مصنعية يدوية للقطعة الخارجية');
    assert.match(html, /id="inv-external-gold-price"/, 'عرض سعر بيع الذهب المستدعى من لوحة الأسعار');
    const toggle = fnBody('onToggleExternalShop');
    assert.match(toggle, /inv-internal-item-row/, 'الوضع الخارجي يخفي صف اختيار قطع مخزون المحل');
    assert.match(toggle, /inv-external-shop-row/, 'الوضع الخارجي يُظهر صفوف القطعة الخارجية');
    assert.match(toggle, /renderExternalTraderOptions\(\)/, 'التفعيل يجهز نتائج بحث التجار');
    assert.match(toggle, /updateExternalGoldPriceLabel\(\)/, 'التفعيل يستدعي سعر بيع العيار من اللوحة');
    const options = fnBody('renderExternalTraderOptions');
    assert.match(options, /a\.type === 'تاجر'/, 'نتائج البحث من حسابات التجار فقط');
    assert.match(options, /normalizeArabicSearchText\(a\.name\)/, 'البحث مطبّع بالهمزات والياء)');
    assert.match(options, /selectExternalTrader\(/, 'اختيار التاجر من النتائج يربط القطع به');
    const price = fnBody('updateExternalGoldPriceLabel');
    assert.match(price, /approvedGoldPriceText\(karatEl\.value, 'بيع'\)/, 'سعر البيع المعروض من لوحة الأسعار المعتمدة للعيار المختار');
    const render = fnBody('renderInvoiceTable');
    assert.match(render, /من محل آخر: /, 'بند القطعة الخارجية مميز في جدول الفاتورة باسم محله');
});

test('حفظ فاتورة فيها قطع خارجية يسجلها «أخذت منه» عند التاجر بلا أي ترحيل تسوية', () => {
    const save = fnBody('saveInvoice');
    const validateIdx = save.indexOf("قطعة الفاتورة");
    const unshiftIdx = save.indexOf('store.transactions.unshift(invoiceTx)');
    const takenIdx = save.indexOf("direction: 'taken'");
    const persistIdx = save.indexOf('persist()');
    assert.ok(validateIdx >= 0 && unshiftIdx > validateIdx, 'التحقق من وجود التاجر قبل أي ترحيل للفاتورة');
    assert.ok(takenIdx > unshiftIdx && persistIdx > takenIdx, 'قيود «أخذت منه» تُسجل مع الفاتورة قبل الحفظ المحلي الموحد');
    assert.match(save, /sourceInvoiceId: invoiceTxId/, 'قيد القطعة المأخوذة مربوط بفاتورة بيعها لتتبع التسوية لاحقًا');
    assert.match(save, /wageAmount: null/, 'أجر القطعة الخارجية يبدأ غير محدد ويُعدل من صفحة التاجر');
    assert.match(save, /inventoryId: null/, 'القطعة الخارجية بلا صنف مخزون لدينا');
    assert.match(save, /if \(invItem\) invItem\.status = 'مباع'/, 'تحديث المخزون يتجاوز القطع الخارجية بلا أثر');
    assert.match(save, /invoiceCashTargetAccount\(customerName, invoicePayment\)/, 'ترحيل نقدية الفاتورة للعميل كما هو — تسوية التاجر منفصلة وقادمة');
    assert.ok(!/postPiastresToAccountField\(trader/.test(save), 'لا ترحيل لأي رصيد تاجر عند حفظ الفاتورة الخارجية');
    const reset = fnBody('newInvoice');
    assert.match(reset, /inv-external-shop/, 'فاتورة جديدة تُعيد تهيئة وضع المحل الآخر');
    assert.match(reset, /externalEl\.checked = false/, 'فاتورة جديدة تُلغي تعليم «بيع من محل آخر»');
});

test('صافي الفرق جنب التاجر: جرامات بعيار موحد 21 وأجور لكل اتجاه والفضة منفصلة', () => {
    const storeStub = {
        traderPieces: [
            { id: 'p1', traderId: 't1', direction: 'given', name: 'سبيكة 21', category: 'السبائك', metal: 'ذهب', karat: 21, weight: '24.000', wageAmount: '100.00' },
            { id: 'p2', traderId: 't1', direction: 'given', name: 'خاتم 18', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 18, weight: '10.000', wageAmount: null },
            { id: 'p3', traderId: 't1', direction: 'taken', name: 'سلسلة 24', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 24, weight: '5.000', wageAmount: '50.00' },
            { id: 'p4', traderId: 't1', direction: 'given', name: 'سبيكة فضة', category: 'سبائك فضة', metal: 'فضة', karat: 0, weight: '100.000', wageAmount: null },
            { id: 'p5', traderId: 't2', direction: 'taken', name: 'قطعة تاجر آخر', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 21, weight: '99.000', wageAmount: '999.00' }
        ]
    };
    const code = [extractFn('traderPiecesList'), extractFn('isSilverPiece'), extractFn('silverPurityOf'), extractFn('pieceTotalEquivMg'), extractFn('pieceSettledEquivMg'), extractFn('pieceSettledWagePiastres'), extractFn('pieceRemainingEquivMg'), extractFn('traderNetPosition')].join('\n');
    const factory = new Function('GoldMath', 'store', code + '\nreturn traderNetPosition;');
    const netPosition = factory(GoldMath, storeStub);
    const pos = netPosition('t1');
    assert.strictEqual(pos.givenMg, 24000n + 8571n, 'معطاة بعيار 21: 24 جم (21) + 10 جم (18) تُحوّل 8.571 جم (21)');
    assert.strictEqual(pos.takenMg, 5714n, 'مأخوذة 5 جم (24) تُحوّل 5.714 جم (21)');
    assert.strictEqual(pos.netMg, 24000n + 8571n - 5714n, 'الصافي = معطاة (لينا) − مأخوذة (علينا) بالمليجرام');
    assert.strictEqual(pos.givenSilverMg, 99900n, 'الفضة القديمة بلا نقاوة تُفرض 999 فمعادلها 99.900 جم (999)');
    assert.strictEqual(pos.takenSilverMg, 0n);
    assert.strictEqual(pos.givenWagePiastres, 10000n, 'أجر قطع معطاة (قروش صحيحة)');
    assert.strictEqual(pos.takenWagePiastres, 5000n, 'أجر قطع مأخوذة (قروش صحيحة)');
    assert.strictEqual(pos.netWagePiastres, 5000n, 'صافي الأجر الواحد = معطاة − مأخوذة بالقروش الصحيحة');
    assert.strictEqual(pos.netSilverWagePiastres, 0n, 'لا أجر فضة مسجلًا لهذا التاجر');
    assert.strictEqual(pos.undefinedWageCount, 2, 'القطع بلا أجر معدودة صراحة لا تُحسب صفرًا مخفيًا');

    const textCode = [extractFn('traderPiecesList'), extractFn('isSilverPiece'), extractFn('silverPurityOf'), extractFn('pieceTotalEquivMg'), extractFn('pieceSettledEquivMg'), extractFn('pieceSettledWagePiastres'), extractFn('pieceRemainingEquivMg'), extractFn('traderNetPosition'), extractFn('traderHasSilverExchange'), extractFn('netAmountText'), extractFn('traderNetPositionText')].join('\n');
    const textFactory = new Function('GoldMath', 'store', textCode + '\nreturn traderNetPositionText;');
    const netText = textFactory(GoldMath, storeStub);
    const label = netText('t1');
    assert.ok(label.includes('ذهب 21: لينا 26.857 جم'), 'سطر الصافي جنب الاسم يبدأ برصيد ذهب 21 صافيًا لينا: ' + label);
    assert.ok(label.includes('أجر: لينا 50.00 ج.م'), 'مبلغ أجر صافي واحد جنب رصيد الذهب (معطاة 100 − مأخوذة 50): ' + label);
    assert.ok(label.includes('أجر غير محدد: 2 قطعة'), 'الأجر غير المحدد يُعلن عدديًا لا يُفرض صفرًا: ' + label);
    assert.ok(label.includes('فضة 999: لينا 99.900 جم'), 'الفضة تظهر فقط لأن لهذا التاجر تبادل فضة فعلًا: ' + label);
    const reverse = netText('t2');
    assert.ok(reverse.includes('ذهب 21: علينا 99.000 جم'), 'الصافي السالب يُعنون علينا برصيد ذهب 21: ' + reverse);
    assert.ok(reverse.includes('أجر: علينا 999.00 ج.م'), 'الأجر الصافي السالب يُعنون علينا بمبلغ واحد: ' + reverse);
    assert.ok(!reverse.includes('فضة'), 'تاجر بلا أي تبادل فضة لا يظهر له أي سطر فضة في الصافي: ' + reverse);
    const card = fnBody('renderCards');
    assert.match(card, /traderNetPositionText\(a\.id\)/, 'كارت التاجر يعرض صافي الفرق جنب الاسم');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
});
