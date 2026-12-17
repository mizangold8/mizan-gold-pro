// اختبار وظيفي لحساب أوزان الذهب المتاحة في الشاشة الرئيسية:
// - الأوزان تُجمع من بيانات defaultStore (المخزون المتاحة) ثم تُعدَّل بحركات الذهب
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
  extractFn('computeAvailableGoldTotals'),
  extractFn('defaultStore')
].join('\n');

test('حساب الأوزان المتاحة على بيانات defaultStore: السبائك 50، الجنيهات 8، المشغولات صفر بعد بيع 12.5 جرام، كسر 0', () => {
  const testFn = new Function(code + '\nvar store = defaultStore(); return computeAvailableGoldTotals();');
  const totals = testFn();
  assert.strictEqual(totals.bullion, 50, 'السبائك تبقى 50 جرام (لا يوجد حركة شراء على السبائك)');
  assert.strictEqual(totals.coin, 8, 'الجنيهات تبقى 8 جرام');
  assert.strictEqual(totals.scrap, 0, 'الذهب الكسر صفر');
  assert.strictEqual(totals.jewelryByKarat['18'], 0, 'مشغولات عيار 18 صفر');
  assert.strictEqual(totals.jewelryByKarat['21'], 0, 'مشغولات عيار 21 صفر بعد خصم 12.5 جرام');
  assert.strictEqual(totals.jewelryByKarat['14'], 0, 'مشغولات عيار 14 صفر');
});

test('شراء يزيد الوزن المتاح في الفئة المعنية (بحالة تجريبية)', () => {
  const testFn = new Function(code + '\nvar store = defaultStore(); store.transactions.push({ id: \'tX\', type: \'شراء\', gold: \'4 جرام (السبائك)\' }); return computeAvailableGoldTotals();');
  const totals = testFn();
  assert.strictEqual(totals.bullion, 54, 'السبائك تصبح 54 جرام بعد زيادة 4');
  assert.strictEqual(totals.coin, 8, 'الجنيهات لم تتغير');
  assert.strictEqual(totals.jewelryByKarat['21'], 0, 'المشغولات باقية صفر');
});
