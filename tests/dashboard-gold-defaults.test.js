// اختبار وظيفي لحساب أوزان الذهب المتاحة في الشاشة الرئيسية:
// - الأوزان تُجمع من بيانات المحل (المخزون المتاحة) ثم تُعدَّل بحركات الذهب
//   المسجلة في store.transactions: البيع (بيع / فاتورة مبيعات) ينقّص الوزن، والشراء (شراء) يزوّده.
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
  extractFn('parseGoldFromTx'),
  extractFn('applyTransactionGoldAdjustment'),
  extractFn('computeAvailableGoldTotals')
].join('\n');

// بيانات المحل التجريبية المستخدمة في الاختبار (مثل ما كانت في defaultStore سابقًا)
const sampleStore = {
  inventory: [
    { id: 'inv1', name: 'سبيكة ذهب عيار 24', category: 'السبائك', karat: 24, weight: 50, labor: 25, status: 'متاح' },
    { id: 'inv2', name: 'جنيه ذهب عيار 21', category: 'الجنيهات', karat: 21, weight: 8, labor: 40, status: 'متاح' },
    { id: 'inv3', name: 'خاتم مشغولات', category: 'المشغولات الذهبية', karat: 21, weight: 12.5, labor: 75, status: 'متاح' }
  ],
  transactions: [
    { id: 't1', type: 'بيع', gold: '12.5 جرام (المشغولات الذهبية)' }
  ]
};

test('حساب الأوزان المتاحة على بيانات المحل التجريبية: السبائك 50، الجنيهات 8، المشغولات صفر بعد بيع 12.5 جرام، كسر 0', () => {
  const testFn = new Function(code + '\nvar store = ' + JSON.stringify(sampleStore) + '; return computeAvailableGoldTotals();');
  const totals = testFn();
  assert.strictEqual(totals.bullion, 50, 'السبائك تبقى 50 جرام');
  assert.strictEqual(totals.coin, 8, 'الجنيهات تبقى 8 جرام');
  assert.strictEqual(totals.scrap, 0, 'الذهب الكسر صفر');
  assert.strictEqual(totals.jewelryByKarat['18'], 0, 'مشغولات عيار 18 صفر');
  assert.strictEqual(totals.jewelryByKarat['21'], 0, 'مشغولات عيار 21 صفر بعد خصم 12.5 جرام');
  assert.strictEqual(totals.jewelryByKarat['14'], 0, 'مشغولات عيار 14 صفر');
});

test('شراء يزيد الوزن المتاح في الفئة المعنية (بحالة تجريبية)', () => {
  const testFn = new Function(code + '\nvar store = ' + JSON.stringify(sampleStore) + '; store.transactions.push({ id: \'tX\', type: \'شراء\', gold: \'4 جرام (السبائك)\' }); return computeAvailableGoldTotals();');
  const totals = testFn();
  assert.strictEqual(totals.bullion, 54, 'السبائك تصبح 54 جرام بعد زيادة 4');
  assert.strictEqual(totals.coin, 8, 'الجنيهات لم تتغير');
  assert.strictEqual(totals.jewelryByKarat['21'], 0, 'المشغولات باقية صفر');
});
