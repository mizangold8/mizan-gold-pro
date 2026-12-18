// اختبارات تسوية التجار v2 (مقاصة الاتجاهين + سداد جزئي + كسر مخزوني + نقدية):
// - بيان القطعة (اسم/وزن/عيار صحيح) ثابت؛ معادل 21 (ذهب) و999 (فضة) للصافي العلوي فقط.
// - التعامل ذهب قصاد ذهب وفضة قصاد فضة: الجرامات تُصفّى فيزيائيًا أولًا، والأسعار (شراء يوم الأخذ/التسوية)
//   لتقييم الجزء النقدي الأكبر من الأجر فقط. التسوية بأي خليط كسر 18/21/نقدي للذهب وكسر فضة/نقدي للفضة.
// - الأجر مبلغ متفق وقت التسوية يدفعه آخذ القطعة لصاحبها؛ والسداد الجزئي يبقي المتبقي مفتوحًا.
// - الكسر المدفوع منّا يُخصم من رصيد كسر المحل (وكفايته شرط)، والمستلم يدخل مخزون الكسر.
// - النقدية تؤثر على رصيد الخزينة بالزيادة/النقص ولا تُحفظ تسوية تجعل الرصيد سالبًا.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/20261217050000_trader_pieces_settlements_silver.sql', import.meta.url), 'utf8');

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

const ENGINE_FNS = ['traderPiecesList', 'traderPieceWeightText', 'traderPieceMetaText', 'traderPieceWageText', 'isSilverPiece', 'silverPurityOf', 'goldPrice21BuyPiastresOnDate', 'traderPiecePrice21BuyPiastres', 'silverPricesStore', 'silverPrice999BuyPiastresOnDate', 'traderSilverPrice999BuyPiastres', 'pieceTotalEquivMg', 'pieceSettledEquivMg', 'pieceSettledWagePiastres', 'pieceRemainingEquivMg', 'computeMetalPortions', 'computeMetalSettlement', 'computeTraderSettlement', 'shopTreasuryCashPiastres', 'settlementCashEffect', 'traderNetPosition', 'traderHasSilverExchange', 'traderHasOpenSilverExchange', 'netAmountText', 'traderNetPositionText', 'traderPieceDetailLines', 'traderSettlementWageCashText', 'traderSettlementPayerText', 'traderSettlementDiffSuffix', 'renderTraderSettlementPayerTable'];

function makeEngine(store, approvedStub) {
    const code = ENGINE_FNS.map(extractFn).join('\n');
    const factory = new Function('GoldMath', 'store', 'approvedGoldPriceText', code + '\nreturn { computeTraderSettlement: computeTraderSettlement, traderNetPosition: traderNetPosition, traderNetPositionText: traderNetPositionText, traderHasOpenSilverExchange: traderHasOpenSilverExchange, traderPieceDetailLines: traderPieceDetailLines, traderSettlementWageCashText: traderSettlementWageCashText, traderSettlementPayerText: traderSettlementPayerText, traderSettlementDiffSuffix: traderSettlementDiffSuffix, renderTraderSettlementPayerTable: renderTraderSettlementPayerTable, settlementCashEffect: settlementCashEffect, goldPrice21BuyPiastresOnDate: goldPrice21BuyPiastresOnDate };');
    return factory(GoldMath, store, approvedStub || function () { return '6000.00'; });
}

const ZERO_SILVER_PAY = { scrapSilverMg: 0n, deliveredPurity: 925, cashPiastres: 0n };

function baseStore() {
    return {
        goldPrices: {
            approved: { prices: { '21': { buy: '6000.00', sell: '9999.00' } }, approvedAt: '2026-01-01T00:00:00Z' },
            history: []
        },
        silverPrices: {
            current: { '999': { buy: '50.00', sell: '55.00' }, '925': { buy: '45.00', sell: '50.00' } },
            history: []
        },
        accounts: [{ id: 'treasury-1', name: 'خزينة المحل', type: 'خزينة', cash: 1000, wallet: 0, bank: 0 }],
        traderPieces: [
            { id: 'g1', traderId: 't1', direction: 'given', name: 'سبيكة', category: 'السبائك', metal: 'ذهب', karat: 21, weight: '21.000', wageAmount: null, price21Buy: '5000.00', createdAt: '2026-02-01T10:00:00Z' },
            { id: 'g2', traderId: 't1', direction: 'taken', name: 'سلسلة', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 24, weight: '5.000', wageAmount: '50.00', price21Buy: '6000.00', createdAt: '2026-03-01T10:00:00Z' },
            { id: 'g3', traderId: 't1', direction: 'given', name: 'خاتم', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 18, weight: '10.000', wageAmount: null, price21Buy: '5000.00', createdAt: '2026-01-15T10:00:00Z', sourceInvoiceId: 'invoice-x', goldPrice: '9999.00' },
            { id: 'g4', traderId: 't1', direction: 'given', name: 'انسيال مسدد جزئيًا', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 21, weight: '10.000', wageAmount: '30.00', price21Buy: '5000.00', settledEquiv21Mg: '4000', settledWagePiastres: '0', createdAt: '2026-01-20T10:00:00Z' },
            { id: 'g5', traderId: 't1', direction: 'taken', name: 'خاتم مقابل', category: 'المشغولات الذهبية', metal: 'ذهب', karat: 18, weight: '10.000', wageAmount: null, price21Buy: '6000.00', createdAt: '2026-04-01T10:00:00Z' },
            { id: 's1', traderId: 't1', direction: 'given', name: 'سبيكة فضة', category: 'سبائك فضة', metal: 'فضة', karat: 999, weight: '1000.000', wageAmount: null, silverPrice999Buy: '40.00', createdAt: '2026-02-01T10:00:00Z' },
            { id: 's2', traderId: 't1', direction: 'taken', name: 'كسر فضة إسترليني', category: 'كسر فضة', metal: 'فضة', karat: 925, weight: '100.000', wageAmount: '20.00', silverPrice999Buy: '40.00', createdAt: '2026-03-01T10:00:00Z' }
        ]
    };
}

test('تحويلات الفضة لمعادل 999 بالمليجرام الصحيح ورفض النقاوات الفاسدة', () => {
    assert.strictEqual(GoldMath.convertMilligramsTo999(1000000n, 925), 925000n, '1000 جم فضة 925 = 925 جم (999)');
    assert.strictEqual(GoldMath.convertMilligramsFrom999(925000n, 925), 1000000n);
    assert.strictEqual(GoldMath.convertMilligramsTo999(1000000n, 999), 999000n);
    assert.strictEqual(GoldMath.convertMilligramsBetweenKarats(24000n, 21, 18), 28000n);
    assert.throws(() => GoldMath.convertMilligramsTo999(1000n, 0), /النطاق الألفي/);
    assert.throws(() => GoldMath.convertMilligramsTo999(1000n, 1000), /النطاق الألفي/);
    assert.throws(() => GoldMath.convertMilligramsTo999(-1n, 999), /سالب/);
});

test('تسوية كاملة باتجاه واحد: كسر 21 بجرامات القطعة + أجر نقدي بسعر شراء يوم الأخذ', () => {
    const engine = makeEngine(baseStore());
    const result = engine.computeTraderSettlement('t1', [{ pieceId: 'g1', settleEquivMg: 21000n, wageTotalPiastres: 10000n, wageSettlePiastres: 10000n }], { scrap21Mg: 21000n, scrap18Mg: 0n, cashPiastres: 10000n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(result.gold.payer, 'trader');
    assert.strictEqual(result.gold.netMg, 21000n);
    assert.strictEqual(result.gold.poolValuePiastres, 10500000n, '21 جم × شراء 21 يوم الأخذ 5000 (لا بيع 9999 الافتراضي)');
    assert.strictEqual(result.gold.obligationValuePiastres, 10510000n);
    assert.strictEqual(result.covered, true);
});

test('مقاصة الاتجاهين: الجرامات تُلغى فيزيائيًا أولًا ثم الأجر الصافي يُقاص من القيمة', () => {
    const engine = makeEngine(baseStore());
    const mixed = engine.computeTraderSettlement('t1', [
        { pieceId: 'g1', settleEquivMg: 21000n, wageTotalPiastres: 0n, wageSettlePiastres: 0n },
        { pieceId: 'g2', settleEquivMg: 5714n, wageTotalPiastres: 5000n, wageSettlePiastres: 5000n }
    ], { scrap21Mg: 15276n, scrap18Mg: 0n, cashPiastres: 0n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(mixed.gold.netMg, 15286n, '21000 معطاة − 5714 مأخوذة بمعادل 21');
    assert.strictEqual(mixed.gold.poolValuePiastres, 7643000n, 'باقي المعطاة بعد التقاص مقيم بسعر شراء يوم أخذها 5000');
    assert.strictEqual(mixed.gold.wageNetPiastres, -5000n);
    assert.strictEqual(mixed.gold.netValuePiastres, 7638000n, 'قيمة الصافي بعد مقاصة الأجر المستحق للتاجر');
    assert.strictEqual(mixed.covered, true, 'التاجر دفع كسرًا أقل من صافي الجرامات بمقدار الأجر المقاص');
    const cancel = engine.computeTraderSettlement('t1', [
        { pieceId: 'g3', settleEquivMg: 8571n, wageTotalPiastres: 0n, wageSettlePiastres: 0n },
        { pieceId: 'g5', settleEquivMg: 8571n, wageTotalPiastres: 0n, wageSettlePiastres: 0n }
    ], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 0n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(cancel.gold.netMg, 0n);
    assert.strictEqual(cancel.gold.poolValuePiastres, 0n, 'تقاص فيزيائي كامل رغم اختلاف أسعار يومي الأخذ — لا قيمة وهمية');
    assert.strictEqual(cancel.gold.payer, 'none');
    assert.strictEqual(cancel.covered, true);
});

test('سداد جزئي: المتبقي على قيد القطعة لا يتجاوز والبيان الأصلي ثابت', () => {
    const engine = makeEngine(baseStore());
    const result = engine.computeTraderSettlement('t1', [{ pieceId: 'g4', settleEquivMg: 4000n, wageTotalPiastres: 3000n, wageSettlePiastres: 3000n }], { scrap21Mg: 0n, scrap18Mg: 4667n, cashPiastres: 3000n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(result.gold.portions[0].settledEquivBeforeMg, 4000n);
    assert.strictEqual(result.gold.portions[0].name, 'انسيال مسدد جزئيًا');
    assert.strictEqual(result.gold.portions[0].weight, '10.000', 'وزن القطعة الأصلي ثابت لا يتغير بالتحويل');
    assert.strictEqual(result.gold.portions[0].karat, 21);
    assert.strictEqual(result.covered, true, '4 جم بمعادل 21 بكسر 18 (4.667 جم) + أجر 30 ج');
    assert.throws(() => engine.computeTraderSettlement('t1', [{ pieceId: 'g4', settleEquivMg: 6001n, wageTotalPiastres: 3000n, wageSettlePiastres: 0n }], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 0n }, [], ZERO_SILVER_PAY, '2026-12-18'), /أكبر من المتبقي/);
    assert.throws(() => engine.computeTraderSettlement('t1', [{ pieceId: 'g4', settleEquivMg: 0n, wageTotalPiastres: 3000n, wageSettlePiastres: 3001n }], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 3001n }, [], ZERO_SILVER_PAY, '2026-12-18'), /أكبر من المتبقي من أجرها/);
});

test('الذهب الزائد يسدد الأجر بسعر شراء يوم التسوية، والنقدي للجرامات بسعر شراء يوم الأخذ', () => {
    const engine = makeEngine(baseStore());
    const excess = engine.computeTraderSettlement('t1', [{ pieceId: 'g1', settleEquivMg: 21000n, wageTotalPiastres: 60000n, wageSettlePiastres: 60000n }], { scrap21Mg: 21100n, scrap18Mg: 0n, cashPiastres: 0n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(excess.gold.excessMg, 100n);
    assert.strictEqual(excess.gold.excessValuePiastres, 60000n, '0.1 جم زائدة × شراء 21 يوم التسوية 6000 = 600 ج');
    assert.strictEqual(excess.covered, true);
    const cash = engine.computeTraderSettlement('t1', [{ pieceId: 'g3', settleEquivMg: 8571n, wageTotalPiastres: 0n, wageSettlePiastres: 0n }], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 4285500n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(cash.gold.portions[0].pricePiastres, 500000n, 'شراء يوم أخذ الخاتم 5000 رغم سعر بيع اللوحة 9999 وحقل goldPrice الوهمي');
    assert.strictEqual(cash.covered, true);
    assert.strictEqual(engine.goldPrice21BuyPiastresOnDate('2026-12-18'), 600000n, 'الاعتماد الحالي شراؤه 6000 لا بيعه');
});

test('تسوية الفضة: مقاصة بمعادل 999 وكسر فضة مسدد بنقاوته وأجر لكل اتجاه', () => {
    const engine = makeEngine(baseStore());
    const result = engine.computeTraderSettlement('t1', [], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 0n }, [
        { pieceId: 's1', settleEquivMg: 999000n, wageTotalPiastres: 10000n, wageSettlePiastres: 10000n },
        { pieceId: 's2', settleEquivMg: 92500n, wageTotalPiastres: 2000n, wageSettlePiastres: 2000n }
    ], { scrapSilverMg: 907500n, deliveredPurity: 999, cashPiastres: 8000n }, '2026-12-18');
    assert.strictEqual(result.silver.netMg, 906500n);
    assert.strictEqual(result.silver.poolValuePiastres, 3626000n, 'باقي 999 بعد تقاص الإسترليني بسعر شراء 999 يوم الأخذ 40');
    assert.strictEqual(result.silver.wageNetPiastres, 8000n);
    assert.strictEqual(result.silver.netValuePiastres, 3634000n);
    assert.strictEqual(result.silver.payer, 'trader');
    assert.strictEqual(result.covered, false, 'المدفوع بكسر 999 كامل الصافي زائد الأجر النقدي يفوق الصافي بقيمة الأجر');
    const exact = engine.computeTraderSettlement('t1', [], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 0n }, [
        { pieceId: 's1', settleEquivMg: 999000n, wageTotalPiastres: 10000n, wageSettlePiastres: 10000n },
        { pieceId: 's2', settleEquivMg: 92500n, wageTotalPiastres: 2000n, wageSettlePiastres: 2000n }
    ], { scrapSilverMg: 907407n, deliveredPurity: 999, cashPiastres: 8000n }, '2026-12-18');
    assert.strictEqual(exact.covered, true, 'كسر فضة 999 بصافي الجرامات + صافي الأجر نقدًا يطابق تمامًا');
    const noPriceStore = baseStore();
    noPriceStore.silverPrices = { current: {}, history: [] };
    const noPrice = makeEngine(noPriceStore);
    assert.throws(() => noPrice.computeTraderSettlement('t1', [], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 0n }, [
        { pieceId: 's1', settleEquivMg: 1000n, wageTotalPiastres: 0n, wageSettlePiastres: 0n }
    ], { scrapSilverMg: 1000n, deliveredPurity: 999, cashPiastres: 0n }, '2026-12-18'), /999 غير مدخل بعد/);
});

test('حواجز المدفوعات وtraderNetPosition بالمتبقي بعد التسويات الجزئية', () => {
    const engine = makeEngine(baseStore());
    assert.throws(() => engine.computeTraderSettlement('t1', [{ pieceId: 'g1', settleEquivMg: 21000n, wageTotalPiastres: 0n, wageSettlePiastres: 0n }], { scrap21Mg: -1n, scrap18Mg: 0n, cashPiastres: 0n }, [], ZERO_SILVER_PAY, '2026-12-18'), /سالبة/);
    const over = engine.computeTraderSettlement('t1', [{ pieceId: 'g1', settleEquivMg: 21000n, wageTotalPiastres: 0n, wageSettlePiastres: 0n }], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 10500001n }, [], ZERO_SILVER_PAY, '2026-12-18');
    assert.strictEqual(over.gold.differencePiastres, 1n);
    assert.strictEqual(over.covered, false);
    const pos = engine.traderNetPosition('t1');
    assert.ok(pos.givenMg >= 6000n, 'المتبقي من القطعة المسددة جزئيًا يدخل الصافي بـ6000 جم (21) لا بوزنها الكلي: ' + pos.givenMg.toString());
    assert.strictEqual(pos.givenSilverMg, 999000n, 'فضة 999 الكلية (1000 جم × 999) في صافي الفضة بمعادل 999');
    assert.strictEqual(pos.takenSilverMg, 92500n, 'إسترليني 100 جم بمعادل 92.5 جم (999)');
    assert.strictEqual(pos.netMg, 21286n, 'صافي ذهب 21 = معطاة 35.571 − مأخوذة 14.285 بالمتبقي بعد الجزئي');
    assert.strictEqual(pos.netWagePiastres, -2000n, 'صافي أجر الذهب الواحد = معطاة 30 − مأخوذة 50 = علينا 20 ج');
    assert.strictEqual(pos.netSilverWagePiastres, -2000n, 'صافي أجر الفضة الواحد = مأخوذة إسترليني 20 ج علينا');
});

test('أثر النقدية على رصيد الخزينة: زيادة ونقصًا ومنع السالب', () => {
    const store = baseStore();
    const engine = makeEngine(store);
    const effect = engine.settlementCashEffect(
        { gold: { payer: 'me' }, silver: { payer: 'trader' } },
        { cashPiastres: 40000n },
        { cashPiastres: 10000n }
    );
    assert.strictEqual(effect.currentPiastres, 100000n, 'رصيد الخزينة الحالي 1000 ج');
    assert.strictEqual(effect.deltaPiastres, -30000n, 'مدفوع ذهب 400 ناقص مستلم فضة 100');
    assert.strictEqual(effect.projectedPiastres, 70000n);
    const negative = engine.settlementCashEffect(
        { gold: { payer: 'me' }, silver: { payer: 'none' } },
        { cashPiastres: 200000n },
        { cashPiastres: 0n }
    );
    assert.ok(negative.projectedPiastres < 0n, 'مدفوع أكبر من الرصيد يكشف المشروع السالب قبل الحفظ');
    const save = fnBody('saveTraderSettlement');
    assert.match(save, /cashEffect\.projectedPiastres < 0n/, 'حفظ التسوية محظور عند جعل رصيد النقدية سالبًا');
    assert.match(save, /postPiastresToAccountField\(invoiceCashTargetAccount\('', 'نقدى'\), 'cash', cashEffect\.deltaPiastres\)/, 'صافي النقدي يُرحّل للخزينة نقدًا بالزيادة أو النقص عند الحفظ');
    const summary = fnBody('updateTraderSettlementSummary');
    assert.match(summary, /رصيد النقدية بالمحل/, 'الخلاصة تعرض رصيد النقدية والمشروع قبل الحفظ');
});

test('واجهة التسوية v2 والأثر المخزوني للكسر ولوحة الفضة والهجرة السحابية', () => {
    assert.match(html, /id="trader-settle-cash-gold"/, 'حقل نقدي الذهب منفصل');
    assert.match(html, /id="trader-settle-scrap-silver"/, 'حقل كسر الفضة');
    assert.match(html, /id="trader-settle-silver-purity"/, 'اختيار نقاوة كسر الفضة المسدد');
    assert.match(html, /id="trader-settle-scrap21-avail"/, 'رصيد كسر 21 المتاح معروض قبل الدفع');
    assert.match(html, /id="silver-price-rows"/, 'لوحة أسعار الفضة اليدوية موجودة');
    assert.match(html, /onclick="saveSilverPrices\(\)"/, 'حفظ أسعار الفضة من اللوحة');
    assert.match(html, /999.*\\(فضة خالصة — سبائك\\)|999 \(فضة خالصة/, 'نقاوة 999 للسبائك معروضة في اللوحة');
    assert.match(html, /925 \(إسترليني/, 'نقاوة 925 الإسترليني معروضة');
    const save = fnBody('saveTraderSettlement');
    assert.match(save, /shopScrapAvailableMg\(21\)/, 'كفاية رصيد كسر 21 شرط مسبق للدفع منّا');
    assert.match(save, /consumeShopScrapMg\(21/, 'الكسر المدفوع منّا ينزل من رصيد الكسر');
    assert.match(save, /addReceivedScrapToInventory\(false, 21/, 'الكسر المستلم من التاجر يدخل مخزون الكسر');
    assert.match(save, /settledEquiv999Mg/, 'الفضة المسددة تراكميًا بمعادل 999 على القيد');
    assert.match(save, /piece\.settlementId = settlementId/, 'القطعة تكتمل فتُعلّم بقيد التسوية المقفلة');
    const compute = fnBody('computeTraderSettlement');
    assert.ok(!compute.includes('sourceInvoiceId') && !/\.goldPrice\b/.test(compute), 'المحرك لا يقرأ ثمن بيع ولا فاتورة الطرف الآخر');
    assert.match(fnBody('confirmGivePieceToTrader'), /price21Buy: snapshotGoldPrice21Buy\(\)/, 'سعر شراء 21 يوم الأخذ يُلتقط على القطعة المعطاة');
    assert.match(fnBody('saveTraderTakenPiece'), /silverPrice999Buy: snapshotSilverPrice999Buy\(\)/, 'سعر شراء فضة 999 يُلتقط على القيد الجديد');
    assert.match(html, /option value="كسر فضة"/, 'تصنيف كسر فضة في نماذج القطع');
    assert.match(html, /key: 'silverScrap', label: 'كسر فضة'/, 'مجموعة كسر فضة مستقلة في المصوغات');
    assert.match(migration, /mg_trader_pieces/, 'هجرة جدول قطع العهد موجودة');
    assert.match(migration, /mg_trader_settlements/, 'هجرة جدول التسويات موجودة');
    assert.match(migration, /mg_trader_settlement_lines/, 'هجرة بنود التسويات موجودة');
    assert.match(migration, /كسر فضة/, 'الهجرة تضيف تصنيف كسر فضة للمخزون');
    assert.match(migration, /900, 925, 958, 999/, 'الهجرة توسع عيارات المخزون لنقاوات الفضة');
    assert.match(db, /function mapTraderPiece/, 'طبقة الاتصال تربط قطع العهد بالمزامنة');
    assert.match(db, /function mapTraderSettlement\(/, 'طبقة الاتصال تربط التسويات بالمزامنة');
    assert.match(db, /traderSettlementLines/, 'طبقة الاتlace تربط بنود التسويات بالمزامنة'.replace('lace', 'قة'));
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
});

test('تاجر الذهب فقط: لا قسم فضة في التسوية ولا في الصافي، والتسوية جزئية مسموحة، ووزن القطعة الأصلي لا يُعدَّل', () => {
    const goldOnlyStore = baseStore();
    goldOnlyStore.traderPieces = goldOnlyStore.traderPieces.filter(function (p) { return p.id.charAt(0) === 'g'; });
    const engine = makeEngine(goldOnlyStore);
    assert.strictEqual(engine.traderHasOpenSilverExchange('t1'), false, 'لا تبادل سبائك فضة مفتوح مع هذا التاجر');
    const netLabel = engine.traderNetPositionText('t1');
    assert.ok(netLabel.includes('ذهب 21: لينا 21.286 جم'), 'الصافي جنب اسم التاجر برصيد ذهب 21 واحد: ' + netLabel);
    assert.ok(netLabel.includes('أجر: علينا 20.00 ج.م'), 'ومبلغ أجر صافي واحد جنبه: ' + netLabel);
    assert.ok(!netLabel.includes('فضة'), 'لا ذكر للفضة إطلاقًا في صافي تاجر الذهب: ' + netLabel);

    assert.match(html, /id="trader-settle-silver-section" class="hidden/, 'قسم مدفوعات الفضة مخفي افتراضيًا في نافذة التسوية');
    const renderPieces = fnBody('renderTraderSettlementPieces');
    assert.match(renderPieces, /silverSectionEl\.classList\.toggle\('hidden', !hasSilver\)/, 'قسم الفضة يُظهر فقط عند وجود قطع فضة مفتوحة');
    assert.match(renderPieces, /if \(hasSilver\) \{/, 'بلوك قطع الفضة لا يُبنى أصلًا لتاجر الذهب');
    assert.ok(!renderPieces.includes('لا توجد قطع فضة مفتوحة'), 'لا سطر فضة فارغًا لتاجر الذهب');
    const read = fnBody('readTraderSettlementInputs');
    assert.match(read, /silverLines: hasOpenSilver \? readLines\(/, 'قراءة بنود الفضة مشروطة بوجود تبادل فضة مفتوح');
    assert.match(read, /silverPayments: hasOpenSilver \? \{/, 'مدفوعات الفضة تُصفَّر قسرًا لتاجر الذهب حتى لو بقيت قيم مخفية');
    const summary = fnBody('updateTraderSettlementSummary');
    assert.match(summary, /hasSilver \? ' \| ' \+ traderMetalSummaryText\('الفضة'/, 'خلاصة الفضة تظهر فقط لتاجر الفضة');

    const partial = engine.computeTraderSettlement('t1', [{ pieceId: 'g4', settleEquivMg: 4000n, wageTotalPiastres: 3000n, wageSettlePiastres: 1500n }], { scrap21Mg: 0n, scrap18Mg: 4667n, cashPiastres: 1500n }, [], { scrapSilverMg: 0n, deliveredPurity: 925, cashPiastres: 0n }, '2026-12-18');
    assert.strictEqual(partial.covered, true, 'تسوية جزئية بجرامات وأجر جزئي تُقبل وتُغطى تمامًا في حدود المختار');
    assert.strictEqual(partial.gold.portions[0].weight, '10.000', 'وزن القطعة الأصلي في بند التسوية ثابت 10 جم لا يتغير بالجزئي');
    assert.match(renderPieces, /المسدد الآن \(بعيار القطعة، جم\)/, 'خانة المسدد الآن للمسدد في الجلسة فقط بعيار القطعة لا لتعديل وزنها');
    assert.match(renderPieces, /الوزن الأصلي \(ثابت\):/, 'وزن القطعة الأصلي معروض ثابتًا نصيًا لا خانة قابلة للتعديل');
    assert.match(renderPieces, /trader-settle-' \+ prefix \+ '-wage/, 'خانة أجر واحدة لكل قطعة في التسوية');
    assert.ok(!renderPieces.includes('wage-total') && !renderPieces.includes('wage-now'), 'لا خانتا أجر كلي/الآن بعد اليوم');
    assert.ok(!renderPieces.includes('سعر'), 'لا يذكر سعر الذهب في صفوف التسوية');
    assert.ok(!renderPieces.includes('ج.م/جم'), 'لا يظهر سعر الجرام في صفوف التسوية');
    assert.ok(!renderPieces.includes('priceText') && !renderPieces.includes('pricePiastres'), 'لا حساب سعر في صفوف التسوية');
    assert.match(html, /id="trader-settlement-payer-table" class="hidden space-y-2"/, 'جدول الدائن/المُدين داخل نافذة التسوية');
    assert.match(html, /<th class="p-2 text-start">الدائن<\/th>/, 'الجدول يحتوي على عمود الدائن');
    assert.match(html, /<th class="p-2 text-start">المُدين<\/th>/, 'الجدول يحتوي على عمود المُدين');
    assert.match(html, /المبلغ المتفق عليه:/, 'الجدول يعرض المبلغ المتفق عليه');
    assert.match(html, /id="trader-settlement-wage-cash"/, 'فرق النقدية للأجر بجانب اسم العميل في شاشة التسوية');
    assert.match(html, /id="trader-settlement-payer"/, 'بانر من يدفع لمن بجانب اسم العميل');
    assert.ok(!html.includes('wage-total') && !html.includes('wage-now'), 'لا خانتا الأجر الكلي والأجر الآن');
    const save = fnBody('saveTraderSettlement');
    assert.ok(!/piece\.weight\s*=/.test(save) && !/piece\.karat\s*=/.test(save) && !/piece\.name\s*=/.test(save), 'حفظ التسوية لا يمس وزن القطعة الأصلي ولا عيارها ولا اسمها أبدًا — يحدث المسدد فقط');
    assert.match(save, /piece\.settledWagePiastres = newSettledWagePiastres\.toString\(\)/, 'المحدث في الجزئي هو المسدد من الأجر فقط');
});

test('جدول الدائن/المُدين يعرض الطرف المُدين والمبلغ المتفق عليه', () => {
    const engine = makeEngine(baseStore());
    const result = engine.computeTraderSettlement('t1', [{ pieceId: 'g1', settleEquivMg: 21000n, wageTotalPiastres: 10000n, wageSettlePiastres: 10000n }], { scrap21Mg: 21000n, scrap18Mg: 0n, cashPiastres: 10000n }, [], { scrapSilverMg: 0n, deliveredPurity: 925, cashPiastres: 0n }, '2026-12-18');
    const container = { innerHTML: '', classList: { add: function () {}, remove: function () {} } };
    const vmSandbox = { GoldMath: GoldMath, store: baseStore(), document: { getElementById: function (id) { return id === 'trader-settlement-payer-table' ? container : null; } } };
    const vmContext = vm.createContext(vmSandbox);
    const vmCode = 'function escapeHtmlText(s){return String(s);}\n' + ENGINE_FNS.map(extractFn).join('\n') + '\n;globalThis.__render = renderTraderSettlementPayerTable;';
    vm.runInContext(vmCode, vmContext);
    const renderTable = vmContext.__render;
    assert.ok(typeof renderTable === 'function', 'يجب نشر دالة جدول الدائن/المُدين');
    renderTable(result);
    assert.ok(container.innerHTML.includes('الدائن'), 'الجدول يعرض عمود الدائن: ' + container.innerHTML);
    assert.ok(container.innerHTML.includes('المُدين'), 'الجدول يعرض عمود المُدين');
    assert.ok(container.innerHTML.includes('المبلغ المتفق عليه'), 'الجدول يعرض المبلغ المتفق عليه');
    assert.ok(container.innerHTML.includes('التاجر'), 'الجدول يعرض اسم الدائن (التاجر) عندما يدفع التاجر: ' + container.innerHTML);
    assert.ok(container.innerHTML.includes('نحن (المحل)'), 'الجدول يعرض اسم المُدين (نحن المحل)');
    assert.ok(container.innerHTML.includes('ج.م'), 'الجدول يعرض المبلغ بصيغة ج.م');
    const includedMetals = [result.gold, result.silver].filter(function (m) { return m && (m.obligationValuePiastres > 0n || m.netMg !== 0n || m.wageNetPiastres !== 0n); });
    const totalPiastres = includedMetals.reduce(function (sum, m) { return sum + m.obligationValuePiastres; }, 0n);
    const expectedTotalText = GoldMath.formatPounds(totalPiastres * GoldMath.MONEY_SCALE) + ' ج.م';
    assert.ok(container.innerHTML.includes(expectedTotalText), 'الجدول يعرض المبلغ المتفق عليه مطابقًا لإجمالي قيم المعادلات: ' + expectedTotalText);
    const debtorTotalPiastres = includedMetals.filter(function (m) { return m.payer === 'trader'; }).reduce(function (sum, m) { return sum + m.obligationValuePiastres; }, 0n);
    assert.strictEqual(totalPiastres, debtorTotalPiastres, 'المبلغ المتفق عليه يساوي إجمالي الدائن (التاجر) في هذه الحالة');
    const cancelResult = engine.computeTraderSettlement('t1', [
        { pieceId: 'g3', settleEquivMg: 8571n, wageTotalPiastres: 0n, wageSettlePiastres: 0n },
        { pieceId: 'g5', settleEquivMg: 8571n, wageTotalPiastres: 0n, wageSettlePiastres: 0n }
    ], { scrap21Mg: 0n, scrap18Mg: 0n, cashPiastres: 0n }, [], { scrapSilverMg: 0n, deliveredPurity: 925, cashPiastres: 0n }, '2026-12-18');
    renderTable(cancelResult);
    assert.ok(container.innerHTML.includes('لا توجد مدفوعات'), 'التقاص الكامل يعرض رسالة لا توجد مدفوعات: ' + container.innerHTML);
});

test('بلا شرح في خانات التجار والفضة، وبيان القطعة بخط واضح والضغط المزدوج يظهر البيان التفصيلي', () => {
    assert.ok(!fnBody('traderPieceDetailLines').includes('سعر'), 'بيان القطعة لا يذكر سعر');
    assert.ok(!fnBody('traderPieceDetailLines').includes('شراء'), 'بيان القطعة لا يذكر سعر شراء');
    const banned = [
        'التسوية بمقاصة بين الاتجاهين في جلسة واحدة وبصافي واحد لكل معدن',
        'الأجر مبلغ ثابت بالجنيه عن كل قطعة وليس نسبة مئوية، ويمكن حفظ القطعة بتركه فارغًا',
        'البحث فوري مع كل حرف: بالباركود أو باسم الصنف أو بالوزن، ولا يتأثر بالهمزات',
        'النقاوة بالألف: 999 فضة خالصة (وهي عيار سبائك الفضة التجارية)',
        'خرجت من المصوغات بالمحل وهي عند التاجر الآن',
        'عُهد مسجلة باسم التاجر في صفحته ولا تدخل مخزوننا إطلاقًا'
    ];
    banned.forEach(function (text) {
        assert.ok(!html.includes(text), 'لا فقرة شرح داخل الخانات: ' + text.slice(0, 40));
    });
    assert.match(html, /id="trader-account-net" class="text-base sm:text-lg font-black/, 'الصافي جنب اسم التاجر في صفحته بخط كبير عريض');
    assert.match(fnBody('renderTraderAccountPage'), /netEl\.textContent = traderNetPositionText\(trader\.id\)/, 'سطر الصافي يُكتب من traderNetPositionText في هيدر صفحة التاجر');
    assert.match(fnBody('renderTraderAccountPage'), /font-black text-slate-900 text-base sm:text-lg/, 'اسم القطعة في جدول صفحة التاجر بخط واضح كبير');
    assert.match(fnBody('renderTraderSettlementPieces'), /font-black text-base sm:text-lg text-white/, 'بيان القطعة في جدول التسوية بخط واضح كبير');
    assert.match(fnBody('renderTraderSettlementPieces'), /text-sm sm:text-base text-white font-black/, 'سطر عيار ووزن ومتبقي القطعة في التسوية بخط واضح عريض');

    assert.match(html, /id="piece-detail-modal"/, 'نافذة البيان التفصيلي موجودة');
    assert.match(fnBody('showPieceDetail'), /text-base sm:text-lg font-black/, 'أسطر البيان التفصيلي بخط واضح كبير');
    assert.match(fnBody('openTraderPieceDetail'), /traderPieceDetailLines\(piece\)/, 'الضغط المزدوج على قطعة تاجر يبني بيانها التفصيلي');
    assert.match(fnBody('renderTraderAccountPage'), /ondblclick="openTraderPieceDetail\(/, 'الضغط المزدوج على قطع جدول صفحة التاجر يظهر بيانها');
    assert.match(fnBody('renderTraderSettlementPieces'), /ondblclick="openTraderPieceDetail\(/, 'الضغط المزدوج على قطع جدول التسوية يظهر بيانها');
    assert.match(fnBody('renderInventoryGrid'), /ondblclick="openInventoryItemDetail\(/, 'الضغط المزدوج على قطع جدول المصوغات يظهر بيانها');
    assert.match(fnBody('renderTraderItemPicker'), /ondblclick="openInventoryItemDetail\(/, 'الضغط المزدوج في منتقي القطع يظهر البيان');

    const engine = makeEngine(baseStore());
    const partialPiece = baseStore().traderPieces.find(function (p) { return p.id === 'g4'; });
    const lines = engine.traderPieceDetailLines(partialPiece).join('\n');
    assert.ok(lines.includes('الوزن الأصلي: 10.000 جرام'), 'البيان التفصيلي يثبت الوزن الأصلي كاملًا بلا تعديل: ' + lines);
    assert.ok(lines.includes('المسدد من الجرامات: 4.000 جم (21)'), 'البيان التفصيلي يعرض المسدد من الجرامات بمعادل 21');
    assert.ok(lines.includes('المتبقي من الجرامات: 6.000 جم (21)'), 'البيان التفصيلي يعرض متبقي الجرامات بعد الجزئي');
    assert.ok(lines.includes('الأجر: 30.00 ج.م'), 'البيان التفصيلي يعرض الأجر الكلي مبلغًا');
    assert.ok(lines.includes('المتبقي من الأجر: 30.00 ج.م'), 'البيان التفصيلي يعرض متبقي الأجر');
    assert.ok(lines.includes('الحالة: مسددة جزئيًا'), 'البيان التفصيلي يعلن الحالة الجزئية صراحة');
    const noWagePiece = baseStore().traderPieces.find(function (p) { return p.id === 'g1'; });
    assert.ok(engine.traderPieceDetailLines(noWagePiece).join('\n').includes('المتبقي من الأجر: غير محدد بعد'), 'قطعة بلا أجر متفق يظهر متبقي أجرها غير محدد لا صفرًا مخفيًا');
});

test('تسوية جزئية تُقبل مع تأجيل الأجر، وفرق النقدية ومن يدفع لمن يظهران جنب اسم التاجر في شاشة التسوية', () => {
    const engine = makeEngine(baseStore());
    // قطعة مأخوذة من التاجر بأجر مسجل 50 ج: تسوية جرامات جزئية الآن مع تأجيل الأجر كليًا (خانة الأجر فارغة = صفر الآن).
    const deferredWage = engine.computeTraderSettlement('t1', [{ pieceId: 'g2', settleEquivMg: 2857n, wageTotalPiastres: 5000n, wageSettlePiastres: 0n }], { scrap21Mg: 2857n, scrap18Mg: 0n, cashPiastres: 0n }, [], { scrapSilverMg: 0n, deliveredPurity: 925, cashPiastres: 0n }, '2026-12-18');
    assert.strictEqual(deferredWage.covered, true, 'جزئي جرامات مع أجر مؤجل يُقبل لأن المديونية تُحسب على المسدد الآن فقط');
    assert.strictEqual(deferredWage.gold.portions[0].wageSettlePiastres, 0n, 'أجر هذه الجلسة صفر فلا يدخل في مديونية الجلسة');
    assert.strictEqual(deferredWage.gold.portions[0].weight, '5.000', 'وزن القطعة الأصلي ثابت لا يتعدل بالتسوية الجزئية');
    // جرامات كاملة مع أجر جزئي مدفوع الآن والباقي مفتوح أيضًا مقبول في حدود المختار.
    const partialWage = engine.computeTraderSettlement('t1', [{ pieceId: 'g4', settleEquivMg: 6000n, wageTotalPiastres: 3000n, wageSettlePiastres: 1000n }], { scrap21Mg: 6000n, scrap18Mg: 0n, cashPiastres: 1000n }, [], { scrapSilverMg: 0n, deliveredPurity: 925, cashPiastres: 0n }, '2026-12-18');
    assert.strictEqual(partialWage.covered, true, 'أجر جزئي مكتوب في الخانة الواحدة يُسدد منه جزء ويبقى الباقي مفتوحًا');

    const read = fnBody('readTraderSettlementInputs');
    assert.match(read, /wageText === '' \? 0n/, 'خانة الأجر الفارغة تعني صفرًا في هذه الجلسة لا الأجر الكامل افتراضيًا');
    assert.match(read, /recordedWageTotalPiastres !== null \? recordedWageTotalPiastres : settledWageBefore \+ wageSettlePiastres/, 'الأجر الكلي يبقى المسجل إن وُجد وإلا يُتفق عليه من خانة الجلسة');
    assert.ok(!html.includes('wage-total') && !html.includes('wage-now'), 'حُذفت خانتا الأجر الكلي والأجر الآن من البرنامج كله');

    const fakeMetal = { givenWageSettlePiastres: 10000n, takenWageSettlePiastres: 5000n, payer: 'trader', obligationValuePiastres: 7638000n, differencePiastres: -2000n };
    const wageCash = engine.traderSettlementWageCashText(fakeMetal);
    assert.ok(wageCash.includes('أجر لينا: 100.00 ج.م'), 'أجر قطعنا عند التاجر منفصلًا: ' + wageCash);
    assert.ok(wageCash.includes('أجر علينا: 50.00 ج.م'), 'أجر قطع التاجر عندنا منفصلًا لا يُفترض متعادلًا: ' + wageCash);
    assert.ok(wageCash.includes('فرق النقدية: لينا 50.00 ج.م'), 'فرق النقدية الصافي معلن باتجاهه: ' + wageCash);
    const payer = engine.traderSettlementPayerText(fakeMetal, 'الذهب');
    assert.ok(payer.includes('الذهب: التاجر يدفع لنا 76,380.00 ج.م'), 'من يدفع لمن معلنًا صراحة بمبلغ الصافي: ' + payer);
    assert.ok(engine.traderSettlementPayerText({ payer: 'me', obligationValuePiastres: 100000n }, 'الذهب').includes('نحن ندفع للتاجر'), 'الاتجاه العكسي معلن بنفس الوضوح');
    assert.ok(engine.traderSettlementDiffSuffix(fakeMetal).includes('متبقي لم يُسدد 20.00 ج.م'), 'المتبقي بعد المدفوعات معلن في بانر التسوية');

    assert.match(html, /id="trader-settlement-name-net" class="text-base sm:text-lg font-black/, 'صافي التاجر جنب اسمه في شاشة التسوية بخط واضح');
    assert.match(html, /id="trader-settlement-wage-cash" class="text-base sm:text-lg font-black/, 'فرق نقدية الأجر جنب اسم التاجر بخط واضح');
    assert.match(html, /id="trader-settlement-payer" class="text-lg sm:text-2xl font-black/, 'بانر من يدفع لمن بأكبر خط في الشاشة');
    assert.match(fnBody('openTraderSettlementModal'), /nameNetEl\.textContent = traderNetPositionText\(trader\.id\)/, 'الصافي جنب الاسم يظهر فور فتح شاشة التسوية قبل أي إدخال');
    const summary = fnBody('updateTraderSettlementSummary');
    assert.match(summary, /فرق نقدية الأجر المفتوح/, 'قبل الاختيار يظهر فرق نقدية الأجر المفتوح جنب الاسم');
    assert.match(summary, /فرق نقدية أجر الجلسة/, 'بعد كتابة الأجر يظهر فرق نقدية أجر الجلسة المكتوب فورًا');
    assert.match(summary, /payerEl\.textContent = traderSettlementPayerText/, 'بانر من يدفع لمن يتحدث حيًا مع كل إدخال');
    const renderPieces = fnBody('renderTraderSettlementPieces');
    assert.ok(!/<input[^>]*piece-weight/.test(renderPieces) && !/class="[^"]*-weight\b[^"]*"[^>]*data-piece-id/.test(renderPieces), 'لا خانة إدخال لوزن القطعة الأصلي في شاشة التسوية إطلاقًا');
});
