"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("خزنة افتراضية للمحل دايمًا (ensureSaleTreasury)", () => {
  it("الدالة موجودة وبتنشئ «الخزينة الرئيسية» مفعّلة للبيع عند غياب أي خزنة", () => {
    assert.ok(html.includes("async function ensureSaleTreasury("), "ensureSaleTreasury مش موجودة");
    const start = html.indexOf("async function ensureSaleTreasury(");
    const end = html.indexOf("async function postJE(", start);
    assert.ok(start > -1 && end > start, "بلوك ensureSaleTreasury مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("الخزينة الرئيسية"), "اسم الخزنة الافتراضية ناقص");
    assert.ok(/use_in_sales:\s*true/.test(block), "الخزنة الافتراضية لازم use_in_sales=true");
    assert.ok(block.includes("shop_id: APP.shopId"), "الإدخال لازم بقيد shop_id");
  });
  it("لو المحل فيه خزن لكن ولا واحدة مفعّلة للبيع، الأولى بتتفعّل بدل إنشاء مكرر", () => {
    const start = html.indexOf("async function ensureSaleTreasury(");
    const end = html.indexOf("async function postJE(", start);
    const block = html.slice(start, end);
    assert.ok(block.includes("update({ use_in_sales: true })"), "تفعيل الخزنة الحالية الأولى ناقص");
  });
  it("بعد إنشاء الخزنة الافتراضية حسابات النقد بتتجهز (ensureCashAccounts)", () => {
    const start = html.indexOf("async function ensureSaleTreasury(");
    const end = html.indexOf("async function postJE(", start);
    const block = html.slice(start, end);
    assert.ok(block.includes("ensureCashAccounts"), "تجهيز حساب النقد بعد إنشاء الخزنة ناقص");
  });
  it("شاشة البيع بتستخدم ensureSaleTreasury ومفيش رسالة «اعملها من شاشة الخزينة» تاني", () => {
    assert.ok(html.includes("await ensureSaleTreasury()"), "saleOpen لازم تنادي ensureSaleTreasury");
    assert.ok(!html.includes("اعملها من شاشة الخزينة"), "رسالة غياب الخزنة لسه موجودة");
  });
  it("الخزن الجديدة من شاشة الخزينة بتتضاف مفعّلة للبيع افتراضيًا (النقدية منها)", () => {
    assert.ok(/name: name, kind: kind, payment_method: pm, balance: 0, use_in_sales: kind === 'cash'/.test(html), "treAdd لازم النقدية منه يبقى use_in_sales=true");
  });
  it("defaultTreasuryId بيرجع للخزنة الافتراضية لو مفيش أي خزنة خالص", () => {
    const start = html.indexOf("async function defaultTreasuryId(");
    const end = html.indexOf("async function postJE(", start);
    assert.ok(start > -1 && end > start, "بلوك defaultTreasuryId مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("ensureSaleTreasury()"), "الرجوع للخزنة الافتراضية ناقص");
  });
});

describe("إدارة خزن المحل في الإعدادات (لصاحب المحل)", () => {
  it("قسم خزن المحل موجود بحقوله (اسم + تفعيل للبيع + زر إضافة + قائمة)", () => {
    for (const id of ["setTreName", "setTreUse", "setTreAdd", "setTreList", "setTreMsg"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " مش موجود");
    }
    assert.ok(html.includes("خزن المحل"), "عنوان قسم الخزن ناقص");
  });
  it("القسم ظاهر لصاحب المحل (والمسؤولين) بس", () => {
    assert.ok(/setTreOwner[\s\S]{0,300}role === 'shop_owner'/.test(html), "بوابة صاحب المحل ناقصة");
    assert.ok(html.includes("role === 'system_admin'") && html.includes("is_program_owner === true"), "بوابة المسؤولين ناقصة");
  });
  it("إضافة خزنة من الإعدادات بتحفظ بقيد shop_id وبنفس حقول شاشة الخزينة", () => {
    const start = html.indexOf("setTreAdd').onclick");
    assert.ok(start > -1, "ربط إضافة الخزنة ناقص");
    const block = html.slice(start, start + 900);
    assert.ok(block.includes("from('treasuries').insert"), "إدخال الخزنة ناقص");
    assert.ok(block.includes("shop_id: APP.shopId"), "قيد shop_id ناقص");
    assert.ok(block.includes("use_in_sales: (kind2 === 'cash') ? use : false"), "حفظ خيار التفعيل للبيع ناقص");
  });
  it("تبديل «تُستخدم في البيع» بيتحفظ، وممنوع تقفل آخر خزنة مفعّلة للبيع", () => {
    assert.ok(html.includes("data-tre-use"), "مفاتيح تبديل البيع ناقصة");
    assert.ok(html.includes("لازم خزنة واحدة على الأقل تفضل مفعّلة للبيع"), "حارس آخر خزنة للبيع ناقص");
    assert.ok(html.includes("update({ use_in_sales: cb.checked })"), "حفظ التبديل ناقص");
  });
});

describe("تفريغ الخزائن والقيود", () => {
  it("تفريغ كامل يعيد الخزائن والحسابات لحالة المحل الجديد ويحذف القيود وسطورها", () => {
    const start = html.indexOf("var resetBtn = document.getElementById('setResetData')");
    const end = html.indexOf("document.getElementById('setSave').onclick", start);
    assert.ok(start > -1 && end > start, "بلوك التفريغ ناقص");
    const block = html.slice(start, end);
    assert.ok(block.includes("await del('accounts')"), "حذف دليل الحسابات ناقص");
    assert.ok(block.includes("await del('treasuries')"), "حذف الخزائن القديمة ناقص");
    assert.ok(block.includes("await ensureSaleTreasury()"), "إعادة إنشاء الخزينة الرئيسية ناقصة");
    assert.ok(block.includes("await ensureCashAccounts()"), "إعادة إنشاء حسابات النقد ناقصة");
    assert.ok(block.includes("['journal_lines', 'entry_id', 'journal_entries']"), "حذف سطور القيود ناقص");
    assert.ok(block.includes("'journal_entries'"), "حذف قيود اليومية ناقص");
  });
});

describe("نسخة احتياطية عند الخروج", () => {
  it("التفريغ يتطلب تحقق كلمة مرور المالك وقابلية حفظ النسخة بالتنزيل البديل", () => {
    assert.ok(html.includes("verify_shop_owner_password"), "تحقق كلمة مرور التفريغ ناقص");
    assert.ok(html.includes("اكتب كلمة مرور مالك المحل"), "طلب كلمة مرور التفريغ ناقص");
    const bkStart = html.indexOf("async function bkSaveBackupFile(");
    const bkEnd = html.indexOf("async function bkCollect(", bkStart);
    const bkBlock = html.slice(bkStart, bkEnd);
    assert.ok(bkBlock.includes("eWrite"), "تنزيل النسخة البديل بعد فشل كتابة الملف ناقص");
  });
  it("جلب الجداول يدعم الجداول من غير عمود id ولا بترتيب افتراضي", () => {
    const start = html.indexOf("async function bkFetchAll(");
    const end = html.indexOf("async function bkFetchChildren(", start);
    assert.ok(start > -1 && end > start, "دالة جلب النسخة الاحتياطية ناقصة");
    const block = html.slice(start, end);
    assert.ok(block.includes(".range(from, from + page - 1)"), "ترقيم الصفحات ناقص");
    assert.ok(!block.includes(".order('id'"), "لازم شيل الاعتماد على ترتيب عمود id");
  });
  it("أسعار الذهب في النسخة تُجلب للمحل الحالي فقط", () => {
    assert.ok(html.includes("put('gold_prices', await bkFetchAll('gold_prices', function (q) { return q.eq('shop_id', APP.shopId); })"), "فلتر أسعار المحل ناقص");
  });
});
