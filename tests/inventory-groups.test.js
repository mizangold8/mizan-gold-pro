// اختبارات قسم «المصوغات بالمحل»:
// - القسم معاد تسميته وبداخله تبويبات مجموعات (سبائك ذهب/فضة، جنيهات، عيار 18/21/14، كسر) بعدد القطع.
// - كل صنف يظهر بصورته وباركوده وحالته، وإضافة صنف بنموذج كامل بتحقق دقيق للوزن والمصنعية.
// - بيع القطعة من مجموعتها يذهب لفاتورة المبيعات، والفضة لا تُباع من فاتورة الذهب.
// - السحابة تدعم تصنيف سبائك فضة وعياره الصفري وحقلي الباركود والصورة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/20261217030000_silver_inventory.sql', import.meta.url), 'utf8');

function fnBody(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    const nextFn = html.indexOf('\n        function ', start + 1);
    const nextAsync = html.indexOf('\n        async function ', start + 1);
    const candidates = [nextFn, nextAsync].filter(v => v > start);
    const end = candidates.length ? Math.min(...candidates) : html.length;
    return html.slice(start, end);
}

test('القسم باسم المصوغات بالمحل في النافبار والعنوان معًا', () => {
    assert.ok(html.includes('📦 المصوغات بالمحل'), 'زرار النافبار باسم المصوغات بالمحل');
    assert.ok(html.includes('>المصوغات بالمحل</h2>'), 'عنوان القسم باسم المصوغات بالمحل');
    assert.ok(!html.includes('المخزون والأصناف'), 'يجب إزالة الاسم القديم المخزون والأصناف من كل الواجهة');
});

test('تبويبات المجموعات السبع بعدد القطع وفلترة الشبكة بها', () => {
    assert.match(html, /id="inventory-groups"/, 'يجب وجود حاوية تبويبات المجموعات');
    assert.match(html, /id="inventory-group-summary"/, 'يجب وجود سطر ملخص المجموعة المختارة');
    const render = fnBody('renderInventoryGroupTabs');
    assert.match(render, /INVENTORY_GROUPS/, 'التبويبات تُبنى من قائمة المجموعات');
    const groups = fnBody('inventoryGroupOf');
    for (const key of ["'bullion'", "'silver'", "'coin'", "'jewelry18'", "'jewelry21'", "'jewelry14'", "'scrap'"]) {
        assert.ok(html.includes(key) || groups.includes(key), 'يجب وجود مفتاح المجموعة ' + key);
    }
    assert.match(html, /function setInventoryGroupFilter\(/, 'يجب وجود مبدّل فلترة المجموعات');
    const grid = fnBody('renderInventoryGrid');
    assert.match(grid, /inventoryGroupOf\(item\) === inventoryGroupFilter/, 'الشبكة تفلتر القطع بمجموعة كل قطعة');
});

test('كارت الصنف يعرض الصورة والباركود والحالة والمجموعة', () => {
    const grid = fnBody('renderInventoryGrid');
    assert.match(grid, /item\.photo/, 'صورة الصنف تُعرض عندما توجد');
    assert.match(grid, /item\.barcode/, 'باركود الصنف يُعرض عندما يوجد');
    assert.match(grid, /escapeHtmlText\(item\.name\)/, 'اسم الصنف يُهرَّب قبل العرض لمنع كسر الصفحة');
    assert.match(grid, /الحالة:/, 'حالة القطعة تُعرض في كارتها');
    assert.match(grid, /sellInventoryItem/, 'زرار بيع القطعة من مجموعتها موجود للمتاح');
});

test('نموذج إضافة صنف كامل بلا نوافذ نصية قديمة', () => {
    assert.match(html, /id="inventory-modal"/, 'يجب وجود نافذة إضافة صنف');
    for (const id of ['inv-name', 'inv-category', 'inv-karat', 'inv-weight', 'inv-labor-percent', 'inv-labor-min-percent', 'inv-barcode', 'inv-photo']) {
        assert.ok(html.includes('id="' + id + '"'), 'يجب وجود حقل ' + id);
    }
    const open = fnBody('openInventoryModal');
    assert.ok(!open.includes('prompt('), 'فتح النموذج يجب ألا يستخدم نوافذ نصية');
    const save = fnBody('saveInventoryItem');
    assert.match(save, /GoldMath\.toMilligrams\(weightText\)/, 'الوزن يُتحقق بدقة مليجرامات');
    assert.match(save, /parseScaledDecimal\(.*نسبة المصنعية/, 'المصنعية تُتحقق كنسبة مئوية بدقة منزلتين');
    assert.match(save, /metal: isSilver \? 'فضة' : 'ذهب'/, 'الفضة تُحفظ كمعدن مستقل');
    assert.match(save, /karat: karat/, 'عيار الصنف يُحفظ معه');
    assert.match(save, /readItemPhotoAsDataUrl/, 'صورة الصنف تُقرأ وتُصغّر قبل الحفظ');
    const photo = fnBody('readItemPhotoAsDataUrl');
    assert.match(photo, /canvas\.toDataURL\('image\/jpeg'/, 'الصورة تُصغّر إلى JPEG محدود الحجم قبل التخزين');
});

test('بيع القطعة يمر بفاتورة المبيعات والفضة ممنوعة منها', () => {
    const sell = fnBody('sellInventoryItem');
    assert.match(sell, /inventoryGroupOf\(item\) === 'silver'/, 'قطع الفضة تُستثنى من فاتورة الذهب');
    assert.match(sell, /switchTab\('sales'\)/, 'بيع القطعة يفتح تبويب فاتورة المبيعات');
    assert.match(sell, /select\.value = item\.id/, 'القطعة تُختار تلقائيًا في بنود الفاتورة');
});

test('السحابة تدعم سبائك الفضة والباركود والصورة', () => {
    assert.match(db, /'سبائك فضة'/, 'تصنيف سبائك فضة ضمن تصنيفات المخزون السحابية');
    assert.match(db, /isSilver/, 'طبقة الاتصال تميز الفضة بسعر صفري للعيار');
    assert.match(db, /barcode: item\.barcode/, 'الباركود يُرفع للسحابة');
    assert.match(db, /photo: item\.photo/, 'صورة الصنف تُرفع للسحابة');
    assert.match(migration, /add column if not exists barcode/, 'الهجرة تضيف عمود الباركود');
    assert.match(migration, /add column if not exists photo/, 'الهجرة تضيف عمود الصورة');
    assert.match(migration, /'سبائك فضة'/, 'الهجرة توسع قيد التصنيفات للفضة');
    assert.match(migration, /karat in \(0, 24, 21, 18, 14\)/, 'الهجرة تسمح بعيار صفري للفضة فقط ضمن القائمة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
});
