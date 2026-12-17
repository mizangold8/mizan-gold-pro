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

test('تجميع المخزون المتاحة يقسم المشغولات حسب العيار', () => {
    const fn = fnBody('computeAvailableGoldTotals');
    assert.ok(fn.includes("const jewelryByKarat = { '18': 0, '21': 0, '14': 0 };"), 'يجب تهجير العيارات المعروفة لـ 18 و 21 و 14');
    assert.ok(fn.includes('jewelryByKarat[karat] += weight'), 'يجب جمع وزن المشغولات حسب العيار');
    assert.ok(fn.includes("if (!item || item.status !== 'متاح') return;"), 'يجب حصر الأوزان على المخزون المتاحة فقط');
});

test('البيع (بيع / فاتورة مبيعات) ينقّص الوزن في الفئة المعينة و الشراء يزوّده', () => {
    const adjust = fnBody('applyTransactionGoldAdjustment');
    assert.ok(adjust.includes("if (tx.type === 'بيع' || tx.type === 'فاتورة مبيعات') reduce = true;"), 'يجب تحديد بيع الفاتورة والفاتورة بأنها حركات نقص');
    assert.ok(adjust.includes('if (parsed.category === \'السبائك\' && totals.bullion >= parsed.weight) totals.bullion -= parsed.weight;'), 'البيع ينقّص الوزن السبائك بأقصى قدر متاح');
    assert.ok(adjust.includes("} else if (tx.type === 'شراء') {"), 'يجب أن يكون شراء على الأرجح زيادة الوزن');
    assert.ok(adjust.includes('if (parsed.category === \'السبائك\') totals.bullion += parsed.weight;'), 'الشراء يزيد وزن السبائك');
});

test('تحليل تفاصيل الذهب من نص الحركة يعرف الوزن والفئة', () => {
    const parse = fnBody('parseGoldFromTx');
    assert.ok(parse.includes('const wm = text.match(/([\\d.]+)\\s*جرام/)'), 'يجب استخراج الوزن من النص');
    assert.ok(parse.includes("if (text.includes(['السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر'][i]))"), 'يجب التعرف على فئة التصنيف من النص');
});
