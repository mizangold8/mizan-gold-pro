// اختبار وظيفي لحساب أوزان المصوغات بالمحل في الشاشة الرئيسية:
// - الأوزان تُجمع من قطع المخزون المتاحة فقط داخل مجموعاتها (سبائك ذهب/فضة، جنيهات، مشغولات 18/21/14، كسر).
// - الارتباط القديم بالحركات ملغي: حركات البيع/الشراء النصية لا تغيّر الأوزان أبدًا؛
//   شراء قطعة يضيفها متاحة وبيعها يخرجها من المتاح فتنعكس في وزن مجموعتها فقط.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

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

const code = [
  extractFn('normalizeGoldCategory'),
  extractFn('inventoryGroupOf'),
  extractFn('computeAvailableGoldTotals')
].join('\n');

const sampleStore = {
  inventory: [
    { id: 'inv1', name: 'سبيكة ذهب عيار 24', category: 'السبائك', karat: 24, weight: 50, labor: 25, status: 'متاح' },
    { id: 'inv2', name: 'سبيكة فضة', category: 'سبائك فضة', metal: 'فضة', karat: 0, weight: 200, labor: 0, status: 'متاح' },
    { id: 'inv3', name: 'جنيه ذهب عيار 21', category: 'الجنيهات', karat: 21, weight: 8, labor: 40, status: 'متاح' },
    { id: 'inv4', name: 'خاتم مشغولات 21', category: 'المشغولات الذهبية', karat: 21, weight: 12.5, labor: 75, status: 'متاح' },
    { id: 'inv5', name: 'سلسلة مشغولات 18', category: 'المشغولات الذهبية', karat: 18, weight: 3, labor: 50, status: 'متاح' },
    { id: 'inv6', name: 'مشغولات عيار 24', category: 'المشغولات الذهبية', karat: 24, weight: 2, labor: 60, status: 'متاح' },
    { id: 'inv7', name: 'ذهب كسر', category: 'الذهب الكسر', karat: 21, weight: 0.75, labor: 0, status: 'متاح' },
    { id: 'inv8', name: 'قطعة مباعة', category: 'السبائك', karat: 24, weight: 999, labor: 10, status: 'مباع' }
  ],
  transactions: [
    { id: 't1', type: 'بيع', gold: '12.5 جرام (المشغولات الذهبية)' },
    { id: 't2', type: 'شراء', gold: '4 جرام (السبائك)' }
  ]
};

test('أوزان المجموعات من القطع المتاحة فقط: ذهب وفضة وجنيهات ومشغولات وكسر بعدد القطع', () => {
  const testFn = new Function(code + '\nvar store = ' + JSON.stringify(sampleStore) + '; return computeAvailableGoldTotals();');
  const totals = testFn();
  assert.strictEqual(totals.bullion, 50, 'سبائك الذهب 50 جرام (المباعة 999 مستبعدة)');
  assert.strictEqual(totals.silver, 200, 'سبائك الفضة 200 جرام كمعدن مستقل');
  assert.strictEqual(totals.coin, 8, 'الجنيهات 8 جرام');
  assert.strictEqual(totals.scrap, 0.75, 'الكسر 0.75 جرام');
  assert.strictEqual(totals.jewelryByKarat['21'], 14.5, 'مشغولات 21 = 12.5 + قطعة عيار 24 ضمن مجموعة 21');
  assert.strictEqual(totals.jewelryByKarat['18'], 3, 'مشغولات 18 = 3 جرام');
  assert.strictEqual(totals.jewelryByKarat['14'], 0, 'مشغولات 14 = صفر');
  assert.strictEqual(totals.counts.bullion, 1);
  assert.strictEqual(totals.counts.silver, 1);
  assert.strictEqual(totals.counts.jewelry21, 2, 'قطعتا مشغولات 21');
});

test('الارتباط القديم ملغي: حركات البيع والشراء النصية لا تغيّر أي وزن مجموعة', () => {
  const withTx = new Function(code + '\nvar store = ' + JSON.stringify(sampleStore) + '; return computeAvailableGoldTotals();')();
  const cleanStore = { inventory: sampleStore.inventory, transactions: [] };
  const withoutTx = new Function(code + '\nvar store = ' + JSON.stringify(cleanStore) + '; return computeAvailableGoldTotals();')();
  assert.deepStrictEqual(withTx, withoutTx, 'وجود حركات بيع/شراء نصية لا يجب أن يغيّر أوزان الشاشة الرئيسية إطلاقًا');
  assert.ok(!html.includes('function parseGoldFromTx'), 'يجب حذف تحليل نصوص الحركات القديم');
  assert.ok(!html.includes('function applyTransactionGoldAdjustment'), 'يجب حذف تعديل الأوزان بالحركات القديم');
});

test('شراء قطعة يزوّد وزن مجموعتها وبيع قطعة ينقّصه عبر حالتها فقط', () => {
  const bought = new Function(code + '\nvar store = ' + JSON.stringify(sampleStore) + '; store.inventory.push({ id: "new1", name: "انسيال 18", category: "المشغولات الذهبية", karat: 18, weight: 2, labor: 40, status: "متاح" }); return computeAvailableGoldTotals();')();
  assert.strictEqual(bought.jewelryByKarat['18'], 5, 'إضافة قطعة 18 متاحة تزوّد وزن مجموعتها من 3 إلى 5');
  const sold = new Function(code + '\nvar store = ' + JSON.stringify(sampleStore) + '; store.inventory.find(function(i){return i.id==="inv1";}).status = "مباع"; return computeAvailableGoldTotals();')();
  assert.strictEqual(sold.bullion, 0, 'بيع قطعة السبائك (خروجها من المتاح) ينقّص وزن مجموعتها إلى صفر');
  assert.strictEqual(sold.counts.bullion, 0);
});
