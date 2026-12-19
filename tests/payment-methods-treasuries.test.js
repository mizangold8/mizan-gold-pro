"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("طرق الدفع: نقدي أو محفظة إلكترونية أو تحويل بنكي — من غير فيزا", () => {
  it("مفيش أي ذكر لفيزا في البرنامج", () => {
    assert.ok(!html.includes("فيزا"), "«فيزا» لسه موجودة");
    assert.ok(!html.includes('value="visa"'), "قيمة visa لسه موجودة");
  });
  it("سطر الدفع الإضافي فيه محفظة وتحويل بس — من غير نقدي (السطر الأول نقدي)", () => {
    const start = html.indexOf("function salePayRowHtml(");
    const end = html.indexOf("function saleAddById(", start);
    assert.ok(start > -1 && end > start, "بلوك salePayRowHtml مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes('<option value="wallet">'), "خيار المحفظة ناقص في السطر الإضافي");
    assert.ok(block.includes('<option value="transfer">'), "خيار التحويل البنكي ناقص في السطر الإضافي");
    assert.ok(!block.includes('<option value="cash">'), "السطر الإضافي مينفعش يكون فيه خيار نقدي");
  });
  it("سطر الدفع الإضافي مفيهوش مربع اختيار خزنة — مكانه label للوجهة", () => {
    const start = html.indexOf("function salePayRowHtml(");
    const end = html.indexOf("function saleAddById(", start);
    const block = html.slice(start, end);
    assert.ok(!block.includes('data-pm="treasury"'), "مربع الخزنة لسه موجود في السطر الإضافي");
    assert.ok(block.includes('data-pm="dest"'), "خانة الوجهة (destination) ناقصة في السطر الإضافي");
  });
  it("عند الحفظ الدفعة الإضافية بتروح تلقائيًا لحساب المحفظة أو البنك", () => {
    const start = html.indexOf("async function saleSave(");
    const end = html.indexOf("var INV_COLS", start);
    assert.ok(start > -1 && end > start, "بلوك saleSave مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("__salePayTres"), "حفظ الدفعة لازم يحل الخزنة من __salePayTres");
    assert.ok(block.includes("badPayRow"), "حارس الدفعة الإضافية من غير وجهة ناقص");
  });
});

describe("حسابات بنك المحل ومحفظة المحل الافتراضية", () => {
  it("ensurePayTreasuries بتنشئ حساب بنك ومحفظة للمحل عند غيابهم", () => {
    assert.ok(html.includes("async function ensurePayTreasuries("), "ensurePayTreasuries مش موجودة");
    const start = html.indexOf("async function ensurePayTreasuries(");
    const end = html.indexOf("async function defaultTreasuryId(", start);
    assert.ok(start > -1 && end > start, "بلوك ensurePayTreasuries مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("'حساب البنك'"), "اسم حساب البنك الافتراضي ناقص");
    assert.ok(block.includes("'محفظة المحل'"), "اسم محفظة المحل الافتراضية ناقص");
    assert.ok(block.includes("'bank'") && block.includes("'wallet'"), "أنواع الخزن bank/wallet ناقصة");
  });
  it("شاشة البيع بتجهّز حسابي البنك والمحفظة عند الفتح", () => {
    assert.ok(html.includes("window.__salePayTres = await ensurePayTreasuries();"), "تجهيز حسابات الدفع في saleOpen ناقص");
  });
  it("قائمة خزنة البيع النقدي بتقتصر على الخزن النقدية", () => {
    const start = html.indexOf("async function saleOpen(");
    const end = html.indexOf("function salePayRowHtml(", start);
    assert.ok(start > -1 && end > start, "بلوك saleOpen مش كامل");
    const block = html.slice(start, end);
    assert.ok(/kind.*cash/.test(block) || block.includes("=== 'cash'"), "فلترة الخزن النقدية في البيع ناقصة");
  });
});

describe("التحويل بين الحسابات من تبويب الخزنة", () => {
  it("قسم التحويل موجود بحقوله (من/إلى/مبلغ/بيان/تنفيذ)", () => {
    for (const id of ["xferFrom", "xferTo", "xferAmount", "xferNote", "xferSave"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " مش موجود");
    }
    assert.ok(html.includes("تحويل بين الحسابات"), "عنوان قسم التحويل ناقص");
  });
  it("دالة التحويل بتسجل الحركتين والقيد معًا وبترجع كل حاجة عند فشل القيد", () => {
    assert.ok(html.includes("async function treTransfer("), "treTransfer مش موجودة");
    const start = html.indexOf("async function treTransfer(");
    const end = html.indexOf("async function movRender(", start);
    assert.ok(start > -1 && end > start, "بلوك treTransfer مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("treasury_transfer"), "نوع قيد التحويل ناقص");
    assert.ok((block.match(/acct\('cash'/g) || []).length >= 2, "قيد التحويل لازم طرفاه حسابا نقد");
    assert.ok(block.includes("amount: -amt") && block.includes("amount: amt"), "حركتا التحويل (صادر/وارد) ناقصتان");
  });
  it("التحويل بيترفض لو رصيد الحساب المصدر مش كفاية أو الحسابان متطابقان", () => {
    const start = html.indexOf("async function treTransfer(");
    const end = html.indexOf("async function movRender(", start);
    const block = html.slice(start, end);
    assert.ok(block.includes("fromId === toId"), "منع التحويل لنفس الحساب ناقص");
    assert.ok(block.includes("مش كفاية"), "منع التحويل فوق الرصيد ناقص");
  });
  it("قائمتا التحويل بيتملى من كل خزن المحل مع النوع والرصيد", () => {
    const start = html.indexOf("async function treLoad(");
    const end = html.indexOf("function addTreEntry(", start) > -1 ? html.indexOf("function addTreEntry(", start) : start + 4000;
    const block = html.slice(start, Math.min(end, start + 4000));
    assert.ok(block.includes("xferFrom") && block.includes("xferTo"), "تعبئة قوائم التحويل في treLoad ناقصة");
  });
});

describe("أنواع الخزن عند الإضافة (نقدية / بنك / محفظة)", () => {
  it("إضافة خزنة من شاشة الخزينة فيها اختيار نوع", () => {
    assert.ok(html.includes('id="treKind"'), "اختيار نوع الخزنة ناقص");
    assert.ok(html.includes('<option value="bank">'), "نوع البنك ناقص");
    assert.ok(html.includes('<option value="wallet">'), "نوع المحفظة ناقص");
  });
  it("إضافة خزنة من الإعدادات فيها اختيار نوع كمان", () => {
    assert.ok(html.includes('id="setTreKind"'), "اختيار نوع الخزنة في الإعدادات ناقص");
  });
  it("تسميات الأنواع الثلاثة موجودة للعرض", () => {
    assert.ok(html.includes("function treKindLabel("), "treKindLabel مش موجودة");
    const start = html.indexOf("function treKindLabel(");
    const block = html.slice(start, start + 400);
    assert.ok(block.includes("حساب بنكي") && block.includes("محفظة إلكترونية"), "تسميات الأنواع ناقصة");
  });
});
