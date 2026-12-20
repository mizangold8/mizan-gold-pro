"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function seg(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > -1, "لازم نلاقي بداية المقطع: " + from);
  const b = to ? html.indexOf(to, a + from.length) : -1;
  assert.ok(!to || b > a, "لازم نلاقي نهاية المقطع: " + to);
  return html.slice(a, to ? b : undefined);
}

describe("البحث الحر برقم فاتورة (INV-…): مسار سريع باستعلام واحد بدل كل الشاشات", () => {
  it("رقم الفاتورة الكامل بيتبحث بـ eq('number') الدقيق الأول", () => {
    const s = seg("async function fsRun(", "function fsOpen()");
    assert.ok(s.includes("eq('number', invQ)"), "لازم بحث دقيق برقم الفاتورة الكامل");
    assert.ok(/INV-/.test(s) && s.includes("toUpperCase()"), "لازم تطبيع INV- لأحرف كبيرة قبل البحث الدقيق");
  });
  it("باقي البحث الشامل بيشتغل بالتوازي (Promise.all) مش استعلامات متسلسلة", () => {
    const s = seg("async function fsRun(", "function fsOpen()");
    assert.ok(s.includes("Promise.all"), "استعلامات البحث الشامل لازم تتبعت بالتوازي");
    assert.ok(!s.includes("await SB.from('customers')"), "بحث العملاء ما ينفعش يفضل await متسلسل");
    assert.ok(!s.includes("await SB.from('manufacturers')"), "بحث التجار/الشركات ما ينفعش يفضل await متسلسل");
  });
});

describe("خانة بحث الأصناف بتبحث في كل صفوف المخزن من السيرفر", () => {
  it("الكتابة في stkSearch بتنادي بحث سيرفر مؤجل (debounce) مش فلترة المعروض بس", () => {
    const m = seg("function stockModal()", "async function stockOpen(");
    assert.ok(!m.includes("getElementById('stkSearch').oninput = stockRender"), "بحث الأصناف ما ينفعش يفضل فلترة محلية بس");
    assert.ok(m.includes("stockServerSearch"), "لازم بحث سيرفر للأصناف مربوط بخانة البحث");
  });
  it("بحث السيرفر بيضرب inventory_items بالاسم والباركود في كل الصفوف", () => {
    const s = seg("async function stockServerSearch(", "function stockRender()");
    assert.ok(s.includes("from('inventory_items')"), "لازم استعلام مخزون من السيرفر");
    assert.ok(s.includes("name.ilike."), "البحث بالاسم لازم يكون سيرفر");
    assert.ok(s.includes("barcode.ilike."), "البحث بالباركود لازم يكون سيرفر");
    assert.ok(s.includes("enDigits("), "أرقام الباركود العربية لازم تتطبع قبل البحث");
  });
  it("فتح الأصناف بيعرض القائمة فورًا قبل تحميل صور الفولدر في الخلفية", () => {
    const s = seg("async function stockOpen(", "window.invStockOpen = stockOpen;");
    assert.ok(s.indexOf("stockRender()") > -1 && s.indexOf("stockRender()") < s.indexOf("mzEnsureDirs"), "الرندر الأول لازم يحصل قبل انتظار صور الفولدر");
  });
});

describe("بحث الفواتير بالتاريخ: فترة من/إلى في جميع الصفوف", () => {
  it("فيه خانتي تاريخ (من/إلى) في شاشة الفواتير مربوطين بالبحث", () => {
    assert.ok(html.includes('id="invFrom"'), "خانة من تاريخ لازم تكون موجودة");
    assert.ok(html.includes('id="invTo"'), "خانة إلى تاريخ لازم تكون موجودة");
    const m = seg("function invModal()", "async function invOpen()");
    assert.ok(m.includes("invFrom") && m.includes("invTo"), "خانات التاريخ لازم تتعمل جوه invModal");
    assert.ok(m.includes("invList("), "تغيير التاريخ لازم ينادي invList بالفترة");
  });
  it("invList بتاخد (q, from, to) وبتفلتر السيرفر بـ gte/lte على invoice_date", () => {
    const s = seg("async function invList(", "async function invView(");
    assert.ok(s.includes("async function invList(q, from, to)"), "توقيع invList لازم يشمل الفترة");
    assert.ok(s.includes("gte('invoice_date'"), "لازم فلتر من تاريخ على السيرفر");
    assert.ok(s.includes("lte('invoice_date'"), "لازم فلتر إلى تاريخ على السيرفر");
  });
  it("مسح البحث بيصفر النص والتاريخ مع بعض، والرجوع من الفاتورة كمان", () => {
    const m = seg("function invModal()", "async function invOpen()");
    assert.ok(m.includes("invFrom") && /value = ''/.test(m), "مسح البحث لازم يفرّغ خانات التاريخ");
    const v = seg("async function invView(", "function invPrint(");
    assert.ok(v.includes("invFrom") && v.includes("invTo"), "الرجوع من عرض الفاتورة لازم يصفر خانات التاريخ");
  });
});
