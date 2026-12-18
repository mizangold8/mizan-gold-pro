// اختبارات تقسيم الأوزان الذهبية في الشاشة الرئيسية:
// - المشغولات الذهبية تُعرض مقسمة حسب العيار (18 / 21 / 14) في كروت منفصلة.
// - أوزان المخزون المتاحة تأتي من المخزون (الملغومات) ثم تُعدَّل بحركات الذهب:
//   البيع (بيع / فاتورة مبيعات) ينقّص الوزن في الفئة المعنية، والشراء (شراء) يزوّده.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function fnBody(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    const nextFn = html.indexOf('\n        function ', start + 1);
    return nextFn > start ? html.slice(start, nextFn) : html.slice(start);
}

test('الشاشة الرئيسية فيها كروت منفصلة لمشغولات عيار 18 و 21 و 14', () => {
    assert.ok(html.includes('id="dash-jewelry-18"'), 'يجب وجود كارت عيار 18');
    assert.ok(html.includes('id="dash-jewelry-21"'), 'يجب وجود كارت عيار 21');
    assert.ok(html.includes('id="dash-jewelry-14"'), 'يجب وجود كارت عيار 14');
    assert.ok(html.includes('>مشغولات عيار 18<'), 'يجب كتابة عيار 18 على كارت المشغولات');
    assert.ok(html.includes('>مشغولات عيار 21<'), 'يجب كتابة عيار 21 على كارت المشغولات');
    assert.ok(html.includes('>مشغولات عيار 14<'), 'يجب كتابة عيار 14 على كارت المشغولات');
});

test('تجميع القطع المتاحة يقسم المشغولات حسب مجموعات العيارات', () => {
    const fn = fnBody('computeAvailableGoldTotals');
    assert.ok(fn.includes("jewelryByKarat: { '18': 0, '21': 0, '14': 0 }"), 'يجب تهجير عيارات المشغولات المعروضة لـ 18 و 21 و 14');
    assert.ok(fn.includes("totals.jewelryByKarat['18'] += weight"), 'يجب جمع وزن مشغولات 18 في مجموعتها');
    assert.ok(fn.includes("item.status !== 'متاح'") && fn.includes('givenIds.has(item.id)'), 'يجب حصر الأوزان على القطع المتاحة في المحل فقط (تُستبعد المباعة والمعطاة للتجار)');
    assert.ok(fn.includes('inventoryGroupOf(item)'), 'التجميع يتم عبر مجموعة القطعة');
});

test('الارتباط القديم بالحركات ملغي تمامًا فلا دائرة ارتباطات', () => {
    assert.ok(!html.includes('function applyTransactionGoldAdjustment'), 'يجب حذف تعديل الأوزان بحركات البيع والشراء');
    assert.ok(!html.includes('function parseGoldFromTx'), 'يجب حذف تحليل نصوص ذهب الحركات');
    const fn = fnBody('computeAvailableGoldTotals');
    assert.ok(!fn.includes('store.transactions'), 'حساب الأوزان لا يقرأ الحركات اليومية إطلاقًا');
});

test('الشاشة الرئيسية فيها كارتا سبائك ذهب وسبائك فضة منفصلان', () => {
    assert.ok(html.includes('id="dash-silver"'), 'يجب وجود كارت سبائك فضة مستقل');
    assert.ok(html.includes('>سبائك ذهب<'), 'يجب تغيير اسم رصيد السبائك إلى سبائك ذهب');
    assert.ok(!html.includes('رصيد السبائك'), 'يجب إزالة الاسم القديم رصيد السبائك');
    const dash = fnBody('updateDashboard');
    assert.ok(dash.includes("getElementById('dash-silver')"), 'الشاشة الرئيسية تعرض وزن الفضة من مجموعتها');
    assert.ok(dash.includes('goldTotals.silver'), 'وزن الفضة يأتي من تجميع قطع الفضة المتاحة');
});
