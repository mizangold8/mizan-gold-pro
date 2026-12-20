"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("منطقة اختيار الصنف في فاتورة البيع: بحث حر حيّ من المخزن فقط", () => {
  it("المربع الفارغ القديم saleStockSel اتشال خالص", () => {
    assert.ok(!html.includes("saleStockSel"), "saleStockSel لسه موجود");
  });
  it("فيه حقل بحث نصي وقائمة نتائج ومربعا عيار ووزن للعرض", () => {
    assert.ok(html.includes('id="saleItemSearch"'), "saleItemSearch مش موجود");
    assert.ok(html.includes('id="saleItemResults"'), "saleItemResults مش موجودة");
    assert.ok(html.includes('id="salePickKarat"'), "salePickKarat مش موجود");
    assert.ok(html.includes('id="salePickWeight"'), "salePickWeight مش موجود");
  });
  it("دوال البحث والاختيار موجودة والبحث بيتم على عناصر المخزن المتاحة بس", () => {
    assert.ok(html.includes("function saleSearchMatches("), "saleSearchMatches مش موجودة");
    assert.ok(html.includes("function salePickItem("), "salePickItem مش موجودة");
    assert.ok(html.includes("function saleSearchRender("), "saleSearchRender مش موجودة");
    const start = html.indexOf("function saleSearchMatches(");
    const end = html.indexOf("function salePickItem(", start);
    assert.ok(start > -1 && end > start, "بلوك البحث مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("sale.stock"), "البحث لازم يفلتر sale.stock (المخزن المتاح) بس");
  });
  it("كل حرف في خانة الصنف بيعدّل قائمة البحث (oninput -> saleSearchRender)", () => {
    assert.ok(/saleItemSearch[\s\S]{0,400}oninput[\s\S]{0,160}saleSearchRender/.test(html) || /saleSearchEl\.oninput[\s\S]{0,200}saleSearchRender/.test(html), "ربط oninput ناقص");
  });
  it("الإضافة ممنوعة من غير اختيار صنف موجود بالمخزن (salePickedId + رسالة منع)", () => {
    assert.ok(html.includes("salePickedId"), "salePickedId مش مستخدم");
    assert.ok(html.includes("مش موجود بالمخزن"), "رسالة منع إضافة صنف مش موجود ناقصة");
    const addStart = html.indexOf("getElementById('saleAddBtn').onclick");
    assert.ok(addStart > -1, "ربط زرار الإضافة مش موجود");
    const addBlock = html.slice(addStart, addStart + 600);
    assert.ok(addBlock.includes("salePickedId"), "زرار الإضافة لازم يستخدم salePickedId");
    assert.ok(!addBlock.includes("saleStockSel"), "زرار الإضافة لسه بيقرأ من saleStockSel");
  });
  it("الكتابة اليدوية بعد الاختيار بتلغي الاختيار (مفيش إضافة بنص حر)", () => {
    assert.ok(/salePickedId\s*=\s*null/.test(html), "تصفير salePickedId عند الكتابة ناقص");
  });
  it("اختيار الصنف من البحث بيملأ خانة الباركود بباركود الصنف قبل الإضافة", () => {
    const start = html.indexOf("function salePickItem(");
    const end = html.indexOf("function salePickClear(", start);
    assert.ok(start > -1 && end > start, "بلوك salePickItem مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("saleBarcode"), "salePickItem لازم تملأ خانة الباركود");
    assert.ok(/\.value\s*=\s*it\.barcode/.test(block), "باركود الصنف لازم يتكتب في الخانة نفسها");
  });
  it("كتابة/مسح باركود مطابق للمخزن بيعرض الصنف والعيار والوزن قبل الإضافة (معاينة حية)", () => {
    assert.ok(/saleBarcode'\)\.addEventListener\('input'[\s\S]{0,900}salePickMeta\(hit\)/.test(html), "معاينة الباركود الحية ناقصة");
    assert.ok(/saleBarcode'\)\.addEventListener\('input'[\s\S]{0,900}salePickedId = hit\.id/.test(html), "الباركود المطابق لازم يبقى هو الصنف المختار");
  });
  it("مسح الاختيار (salePickClear) بيفضّي خانة الباركود كمان", () => {
    const start = html.indexOf("function salePickClear(");
    const end = html.indexOf("var salePaidAuto", start);
    assert.ok(start > -1 && end > start, "بلوك salePickClear مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("saleBarcode"), "salePickClear لازم تفضّي الباركود");
  });
  it("الباركود لسه شغال ومعرفاته كما هي (saleBarcode / saleScanBtn / saleAddBtn)", () => {
    assert.ok(html.includes("getElementById('saleScanBtn').onclick"), "ربط الباركود ناقص");
    assert.ok(html.includes("getElementById('saleBarcode')"), "حقل الباركود ناقص");
    assert.ok(html.includes("getElementById('saleAddBtn')"), "زرار الإضافة ناقص");
  });
});

describe("توسيط الأرقام في خاناتها داخل فاتورة البيع", () => {
  it("قاعدة صريحة: مدخلات الأرقام في شاشة البيع في المنتصف", () => {
    assert.ok(/#saleModal input\[type="number"\][^{]*\{[^}]*text-align:center/.test(html), "قاعدة توسيط مدخلات الأرقام ناقصة");
  });
  it("قاعدة صريحة: خلايا جدول الفاتورة في المنتصف", () => {
    assert.ok(/\.sale-inv-table th,\.sale-inv-table td\{[^}]*text-align:center/.test(html), "قاعدة توسيط خلايا الجدول ناقصة");
  });
  it("صندوق الإجمالي متمركز في الشاشة", () => {
    assert.ok(/#saleTotals\{[^}]*text-align:center/.test(html), "توسيط صندوق الإجمالي ناقص");
  });
  it("مربعا العيار والوزن متمركزان", () => {
    assert.ok(html.includes("#salePickKarat") && html.includes("#salePickWeight"), "تنسيق مربعي العرض ناقص");
  });
});
