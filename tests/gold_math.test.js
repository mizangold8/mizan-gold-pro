// اختبارات قواعد حسابات الذهب والفلوس بدقة تامة (BigInt) — تختبر نفس ملف gold-math.js الذي يستهلكه المتصفح.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../gold-math.js', import.meta.url), 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const GoldMath = sandbox.GoldMath;
assert.ok(GoldMath, 'gold-math.js يجب أن يعرّف GoldMath');

test('تحويل الوزن إلى مليجرامات صحيحة', () => {
    assert.strictEqual(GoldMath.toMilligrams('12.500'), 12500n);
    assert.strictEqual(GoldMath.toMilligrams('0.001'), 1n);
    assert.strictEqual(GoldMath.toMilligrams(50), 50000n);
});

test('تحويل الجنيه إلى قروش صحيحة', () => {
    assert.strictEqual(GoldMath.toPiastres('4150.50'), 415050n);
    assert.strictEqual(GoldMath.toPiastres('65'), 6500n);
});

test('رفض خانات عشرية زائدة بدل التدوير الصامت', () => {
    assert.throws(() => GoldMath.toMilligrams('12.5005'), /خانات عشرية/);
    assert.throws(() => GoldMath.toPiastres('10.999'), /خانات عشرية/);
    assert.throws(() => GoldMath.toPiastres('1e3'), /أسية/);
    assert.throws(() => GoldMath.toMilligrams(''), /فارغة/);
    assert.throws(() => GoldMath.toPiastres('abc'), /غير صحيحة/);
});

test('قيمة الذهب: وزن × سعر الجرام بدقة', () => {
    // 10 جرام × 4150.50 = 41505.00 جنيه
    const row = GoldMath.invoiceRow('10.000', '4150.50', '0.00');
    assert.strictEqual(GoldMath.formatPounds(row.goldScaled), '41,505.00');
});

test('المصنعية لكل جرام: وزن × مصنعية الجرام بدقة', () => {
    // 50 جرام × 65 جنيه = 3250.00 جنيه
    const row = GoldMath.invoiceRow('50.000', '0.00', '65.00');
    assert.strictEqual(GoldMath.formatPounds(row.laborScaled), '3,250.00');
});

test('إجمالي سطر الفاتورة = قيمة الذهب + المصنعية', () => {
    // 12.5 جرام: ذهب 12.5×4150.50=51881.25 ، مصنعية 12.5×65=812.50 ، إجمالي 52693.75
    const row = GoldMath.invoiceRow('12.500', '4150.50', '65.00');
    assert.strictEqual(GoldMath.formatPounds(row.goldScaled), '51,881.25');
    assert.strictEqual(GoldMath.formatPounds(row.laborScaled), '812.50');
    assert.strictEqual(GoldMath.formatPounds(row.totalScaled), '52,693.75');
});

test('الجمع يتم على القيم الدقيقة والتدوير عند العرض النهائي فقط', () => {
    // سطر واحد: 0.001 جرام × 1.00 جنيه = 0.001 جنيه (0.1 قرش) ← يعرض 0.00
    const one = GoldMath.invoiceRow('0.001', '1.00', '0.00');
    assert.strictEqual(GoldMath.formatPounds(one.goldScaled), '0.00');
    // خمسة أسطر × 0.1 قرش = 0.5 قرش ← يعرض 0.01 (نصف لأعلى مرة واحدة في النهاية)
    let sum = 0n;
    for (let i = 0; i < 5; i++) sum += one.totalScaled;
    assert.strictEqual(GoldMath.formatPounds(sum), '0.01');
});

test('نسبة المصنعية المعروضة = المصنعية ÷ قيمة الذهب', () => {
    // ذهب 10000 جنيه، مصنعية 750 جنيهًا ← 7.50%
    const gold = GoldMath.multiplyWeightByPrice(GoldMath.toMilligrams('10.000'), GoldMath.toPiastres('1000.00'));
    const labor = gold * 75n / 1000n; // 7.5% من القيمة بالمقياس الدقيق
    assert.strictEqual(GoldMath.formatPercent(labor, gold), '7.50');
    assert.strictEqual(GoldMath.formatPercent(0n, 0n), '0.00');
});

test('تنسيق الجرامات بثلاث خانات ثابتة', () => {
    assert.strictEqual(GoldMath.formatGrams(12500n), '12.500');
    assert.strictEqual(GoldMath.formatGrams(8n), '0.008');
});

test('رفض الأوزان والأسعار السالبة في حساب الفاتورة', () => {
    assert.throws(() => GoldMath.invoiceRow('-1.000', '100.00', '0.00'), /سالب/);
    assert.throws(() => GoldMath.invoiceRow('1.000', '-100.00', '0.00'), /سالب/);
});

test('أنواع الذهب الأربعة والسبائك منفصلة عن الجنيهات كمفهوم عرض', () => {
    const goldTypes = ['السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر'];
    assert.strictEqual(goldTypes.length, 4);
    assert.ok(goldTypes.includes('المشغولات الذهبية'));
    assert.notStrictEqual(goldTypes.indexOf('السبائك'), goldTypes.indexOf('الجنيهات'));
});

test('سعر iSagha الخارجي يتحول لقروش صحيحة ويُعرض بالجنيه', () => {
    // رد iSagha الفعلي: selling_price 5830 (جنيه/جرام عيار 21)
    const selling = GoldMath.piastresFromExternalPrice(5830);
    assert.strictEqual(selling, 583000n);
    assert.strictEqual(GoldMath.formatPounds(selling * GoldMath.MONEY_SCALE), '5,830.00');
    assert.strictEqual(GoldMath.piastresFromExternalPrice('6662.75'), 666275n);
    assert.strictEqual(GoldMath.piastresFromExternalPrice('5,830'), 583000n);
});

test('تدوير السعر الخارجي لأقرب قرش عند التحويل فقط (نصف لأعلى)', () => {
    assert.strictEqual(GoldMath.piastresFromExternalPrice('5780.005'), 578001n);
    assert.strictEqual(GoldMath.piastresFromExternalPrice('5780.0049'), 578000n);
    assert.strictEqual(GoldMath.piastresFromExternalPrice('5780.015'), 578002n);
    assert.strictEqual(GoldMath.piastresFromExternalPrice('5780.004'), 578000n);
});

test('رفض الأسعار الخارجية غير الصحيحة بدل قبولها بصمت', () => {
    assert.throws(() => GoldMath.piastresFromExternalPrice(0), /أكبر من صفر/);
    assert.throws(() => GoldMath.piastresFromExternalPrice('-5'), /غير صحيحة/);
    assert.throws(() => GoldMath.piastresFromExternalPrice('1e3'), /أسية/);
    assert.throws(() => GoldMath.piastresFromExternalPrice(''), /فارغة/);
    assert.throws(() => GoldMath.piastresFromExternalPrice('abc'), /غير صحيحة/);
    assert.throws(() => GoldMath.piastresFromExternalPrice(null), /يجب أن يكون/);
    assert.throws(() => GoldMath.piastresFromExternalPrice(NaN), /غير محدود/);
});

test('مقارنة أسعار القرش لتحديد اتجاه السعر', () => {
    assert.strictEqual(GoldMath.comparePiastres(583000n, 578000n), 1);
    assert.strictEqual(GoldMath.comparePiastres(578000n, 583000n), -1);
    assert.strictEqual(GoldMath.comparePiastres(583000n, 583000n), 0);
    assert.throws(() => GoldMath.comparePiastres(5830, 5780n), /BigInt/);
});

test('سعر العيار محسوبًا من عيار 21: × (العيار ÷ 21) بقروش صحيحة', () => {
    // سعر شراء 21 = 5775.00 ← 24: 6600.00، 18: 4950.00، 14: 3850.00 (مثل لوحة الأسعار المرجعية)
    assert.strictEqual(GoldMath.priceForKaratFrom21(577500n, 24), 660000n);
    assert.strictEqual(GoldMath.priceForKaratFrom21(577500n, 21), 577500n);
    assert.strictEqual(GoldMath.priceForKaratFrom21(577500n, 18), 495000n);
    assert.strictEqual(GoldMath.priceForKaratFrom21(577500n, 14), 385000n);
    // سعر بيع 21 = 5825.00 ← 24: 6657.14، 18: 4992.86، 14: 3883.33 (تدوير نصف لأعلى لآخر قرش)
    assert.strictEqual(GoldMath.priceForKaratFrom21(582500n, 24), 665714n);
    assert.strictEqual(GoldMath.priceForKaratFrom21(582500n, 18), 499286n);
    assert.strictEqual(GoldMath.priceForKaratFrom21(582500n, 14), 388333n);
    assert.throws(() => GoldMath.priceForKaratFrom21('577500', 21), /BigInt/);
});

test('رفض أسعار وعيارات غير صالحة في حساب العيار من 21', () => {
    assert.throws(() => GoldMath.priceForKaratFrom21(0n, 18), /أكبر من صفر/);
    assert.throws(() => GoldMath.priceForKaratFrom21(-100n, 18), /أكبر من صفر/);
    assert.throws(() => GoldMath.priceForKaratFrom21(577500, 18), /BigInt/);
    assert.throws(() => GoldMath.priceForKaratFrom21(577500n, 0), /النطاق/);
    assert.throws(() => GoldMath.priceForKaratFrom21(577500n, 25), /النطاق/);
    assert.throws(() => GoldMath.priceForKaratFrom21(577500n, 21.5), /عددًا صحيحًا/);
    assert.throws(() => GoldMath.priceForKaratFrom21(577500n, 'abc'), /عددًا صحيحًا/);
});

test('قيمة الذهب (وزن × سعر جرام العيار) بقروش صحيحة لحساب الشراء التلقائي', () => {
    // 10 جرام عيار 21 بسعر شراء 5775.00 = 57750.00 جنيه = 5775000 قرش
    assert.strictEqual(GoldMath.valuePiastres('10.000', 577500n), 5775000n);
    // 12.5 جرام عيار 18 بسعر شراء 4950.00 = 61875.00 جنيه
    assert.strictEqual(GoldMath.valuePiastres('12.500', 495000n), 6187500n);
    // تدوير نصف لأعلى عند الناتج النهائي فقط: 0.001 جم × 500.00 = 0.5 جنيه
    assert.strictEqual(GoldMath.valuePiastres('0.001', 50000n), 50n);
    assert.throws(() => GoldMath.valuePiastres('10.000', 5775), /BigInt/);
    assert.throws(() => GoldMath.valuePiastres('-1.000', 577500n), /سالب/);
    assert.throws(() => GoldMath.valuePiastres('10.000', -5n), /سالب/);
});

test('المصنعية بالنسبة المئوية: مبلغ الجرام وسطر الفاتورة بقروش صحيحة', () => {
    // سعر جرام 5000.00 ونسبة 7.50% (750 بمقياس المئة) ← مصنعية الجرام 375.00
    assert.strictEqual(GoldMath.laborPerGramPiastres(500000n, 750n), 37500n);
    assert.strictEqual(GoldMath.laborPerGramPiastres(500000n, 0n), 0n);
    // 10 جرام: ذهب 50000.00، مصنعية 7.5% = 3750.00، إجمالي 53750.00
    const row = GoldMath.invoiceRowPercent('10.000', '5000.00', '7.50');
    assert.strictEqual(GoldMath.formatPounds(row.goldScaled), '50,000.00');
    assert.strictEqual(GoldMath.formatPounds(row.laborScaled), '3,750.00');
    assert.strictEqual(GoldMath.formatPounds(row.totalScaled), '53,750.00');
    // تدوير نصف لأعلى لآخر قرش عند حساب مصنعية الجرام: 4992.86 × 7.50% = 374.4645 ← 374.46
    assert.strictEqual(GoldMath.laborPerGramPiastres(499286n, 750n), 37446n);
    assert.throws(() => GoldMath.laborPerGramPiastres(500000n, -1n), /سالبة/);
    assert.throws(() => GoldMath.laborPerGramPiastres(5000, 750n), /BigInt/);
    assert.throws(() => GoldMath.invoiceRowPercent('10.000', '5000.00', '-1.00'), /سالبة|غير صحيحة/);
    assert.throws(() => GoldMath.invoiceRowPercent('10.000', '5000.00', '7.555'), /خانات عشرية/);
});

test('استنتاج نسبة المصنعية من مبلغ جرام قديم وسعر الجرام', () => {
    assert.strictEqual(GoldMath.percentHundredthsFromPerGram(37500n, 500000n), 750n);
    assert.strictEqual(GoldMath.percentHundredthsFromPerGram(0n, 500000n), 0n);
    assert.throws(() => GoldMath.percentHundredthsFromPerGram(37500n, 0n), /صفري/);
    assert.throws(() => GoldMath.percentHundredthsFromPerGram(-1n, 500000n), /سالبين/);
    assert.throws(() => GoldMath.percentHundredthsFromPerGram(37500, 500000n), /BigInt/);
});

test('تحويل القروش لنص جنيه بلا فواصل آلاف لربطه بحقول الإدخال', () => {
    assert.strictEqual(GoldMath.plainPiastres(577500n), '5775.00');
    assert.strictEqual(GoldMath.plainPiastres(665714n), '6657.14');
    assert.strictEqual(GoldMath.plainPiastres(0n), '0.00');
    assert.throws(() => GoldMath.plainPiastres(5775), /BigInt/);
});
