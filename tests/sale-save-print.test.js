"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function saleSaveBlock() {
  const start = html.indexOf("async function saleSave(");
  const end = html.indexOf("var INV_COLS", start);
  assert.ok(start > -1 && end > start, "بلوك saleSave مش كامل");
  return html.slice(start, end);
}

describe("عدم تجميد الواجهة بعد حفظ الفاتورة", () => {
  it("الزر بيرجع شغال قبل فتح الطباعة (بعد اعتماد الحفظ)", () => {
    const block = saleSaveBlock();
    const reEnableIdx = block.indexOf("btn.disabled = false");
    const printIdx = block.indexOf("salePrint(inv.data.number");
    assert.ok(reEnableIdx > -1 && printIdx > -1 && reEnableIdx < printIdx, "الترتيب غلط: الزر لازم يرجع قبل الطباعة");
  });
  it("إعادة تحميل شاشة البيع مش بتعطل الحفظ (saleOpen من غير await + catch)", () => {
    const block = saleSaveBlock();
    assert.ok(block.includes("saleOpen().catch("), "saleOpen لازم تشتغل في الخلفية مع معالجة خطأ");
    assert.ok(!block.includes("await saleOpen()"), "await saleOpen() لسه بيعطل الزر");
  });
  it("فتح نافذة الطباعة محمي بـtry/catch (الفشل فيها ميوقفش أي حاجة)", () => {
    const block = saleSaveBlock();
    assert.ok(block.includes("try { printMode = salePrint("), "حماية نافذة الطباعة ناقصة");
  });
  it("الطباعة التلقائية موجودة بس بتستنى تحميل النافذة (autoPrintWindow + load + مرة واحدة)", () => {
    assert.ok(html.includes("function autoPrintWindow("), "autoPrintWindow مش موجودة");
    const start = html.indexOf("function autoPrintWindow(");
    const block = html.slice(start, start + 500);
    assert.ok(block.includes("addEventListener('load'"), "الطباعة لازم تستنى حدث load");
    const spStart = html.indexOf("function salePrint(");
    const spEnd = html.indexOf("function hookSalesNav(", spStart);
    assert.ok(html.slice(spStart, spEnd).includes("autoPrintWindow(win)"), "salePrint لازم تطبع تلقائيًا بالدالة الآمنة");
  });
  it("النمط القديم (طباعة فورية على نافذة لسه محملتش) اتشال من كل الأماكن", () => {
    assert.ok(!html.includes("w.focus(); w.print(); } catch (e) {} }, 400"), "الطباعة الفورية القديمة لسه موجودة");
  });
  it("كل نافذة طباعة فيها زرار طباعة احتياطي جوه المستند", () => {
    assert.ok((html.match(/onclick="window\.print\(\)"/g) || []).length >= 3, "أزرار الطباعة الاحتياطية ناقصة");
  });
  it("الـfinally لسه بيرجع الزر في كل المسارات", () => {
    const block = saleSaveBlock();
    assert.ok(/finally \{[\s\S]{0,200}btn\.disabled = false/.test(block), "شبكة أمان الـfinally ناقصة");
  });
});

describe("تنسيق طباعة الفاتورة: أعمدة متساوية وشكل احترافي", () => {
  it("جدول الطباعة بتخطيط ثابت وأعمدة متساوية العرض (colgroup)", () => {
    const start = html.indexOf("function salePrintParts(");
    const end = html.indexOf("function hookSalesNav(", start);
    assert.ok(start > -1 && end > start, "بلوك salePrint مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("table-layout:fixed"), "table-layout:fixed ناقص في الطباعة");
    assert.ok(block.includes("colgroup"), "colgroup الأعمدة المتساوية ناقص");
    assert.ok(/100 \/ prc\.length/.test(block), "حساب عرض العمود المتساوي ناقص");
  });
  it("ترويسة الطباعة داكنة موحدة وحدود الجدول موحدة اللون", () => {
    const start = html.indexOf("function salePrintParts(");
    const end = html.indexOf("function hookSalesNav(", start);
    const block = html.slice(start, end);
    assert.ok(block.includes("background:#2c3f4e"), "ترويسة الطباعة الداكنة ناقصة");
    assert.ok(block.includes("print-color-adjust: exact"), "ثبات ألوان الطباعة ناقص");
  });
  it("الطباعة بتعرض المدفوع والمتبقي بجانب الإجمالي", () => {
    const start = html.indexOf("function salePrintParts(");
    const end = html.indexOf("function hookSalesNav(", start);
    const block = html.slice(start, end);
    assert.ok(block.includes("المدفوع"), "سطر المدفوع في الطباعة ناقص");
    assert.ok(/المدفوع: <b dir="ltr">/.test(block), "سطر المدفوع في الطباعة ناقص");
    assert.ok(/function salePrint\(number, customer, phone, total, paid, win\)/.test(html), "salePrint لازم تستقبل المدفوع ونافذة الطباعة");
  });
  it("طباعة الفاتورة من صفحة العميل كمان بأعمدة متساوية", () => {
    const start = html.indexOf("function crmInvPrint(");
    const end = html.indexOf("async function crmRollback(", start);
    assert.ok(start > -1 && end > start, "بلوك crmInvPrint مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("invPrintHtml("), "crmInvPrint لازم تستخدم الباني الموحد invPrintHtml");
    const bs = html.indexOf("function invPrintHtml(");
    const be = html.indexOf("function invPrint(", bs);
    const shared = html.slice(bs, be);
    assert.ok(shared.includes("table-layout:fixed"), "invPrintHtml محتاج table-layout:fixed");
    assert.ok(shared.includes("colgroup"), "invPrintHtml محتاج colgroup");
  });
});
