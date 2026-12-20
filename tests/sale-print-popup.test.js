"use strict";
/* 2026-12-21 (شكوى adel): بانر «المتصفح منع نافذة الطباعة» بعد حفظ الفاتورة.
   السبب: window.open كان بيتنادى بعد سلسلة await في saleSave، فالمتصفح بيعتبره مش من ضغطة المستخدم.
   الحل: النافذة بتتفتح أول الحفظ قبل أي await، والقفل عند الفشل، ومنطقة طباعة جوّه الصفحة كاحتياطي.
   وكمان: الإجمالي أول العمود الشمال، وزرار الحفظ بيفضل ظاهر لو طرق الدفع كبرت. */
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

const saveBlock = seg("async function saleSave(", "var INV_COLS");

describe("نافذة الطباعة بتتفتح من ضغطة المستخدم قبل أي انتظار", () => {
  it("openPrintWindow بيتنادى في saleSave قبل أول await", () => {
    const openIdx = saveBlock.indexOf("var printWin = openPrintWindow()");
    const firstAwait = saveBlock.indexOf("await SB.from('inventory_items')");
    assert.ok(openIdx > -1, "فتح نافذة الطباعة قبل الحفظ ناقص");
    assert.ok(firstAwait > -1, "أول await مش موجود");
    assert.ok(openIdx < firstAwait, "لازم النافذة تتفتح قبل أول await وإلا المتصفح بيمنعها");
  });
  it("النافذة بتتقفل لو الحفظ فشل أو اترجع", () => {
    assert.ok(saveBlock.includes("if (!printDone) closePrintWindow(printWin)"), "قفل النافذة عند الفشل ناقص");
  });
  it("بعد الحفظ بنكتب في النافذة اللي اتفتحت ونطبع", () => {
    assert.ok(saveBlock.includes("salePrint(inv.data.number, name, phone, total, paid, printWin)"), "الطباعة في النافذة المفتوحة ناقصة");
  });
});

describe("حل احتياطي لما النوافذ ممنوعة", () => {
  const printBlock = seg("function salePrintParts(", "function hookSalesNav(");
  it("salePrint بتستخدم النافذة لو موجودة وترجع inline لو مش موجودة", () => {
    assert.ok(printBlock.includes("if (win && !win.closed)"), "شرط استخدام النافذة ناقص");
    assert.ok(printBlock.includes("salePrintInPage(parts)"), "الاحتياطي جوّه الصفحة ناقص");
    assert.ok(printBlock.includes("return 'inline'"), "لازم ترجع إنها طبعت جوّه الصفحة");
  });
  it("منطقة طباعة جوّه الصفحة + قاعدة @media print تخفي باقي الشاشة", () => {
    assert.ok(printBlock.includes("mzPrintArea"), "منطقة الطباعة ناقصة");
    assert.ok(printBlock.includes("body.mz-printing>*{display:none!important}"), "إخفاء باقي الصفحة وقت الطباعة ناقص");
    assert.ok(printBlock.includes("body.mz-printing #mzPrintArea{display:block!important"), "إظهار منطقة الطباعة ناقص");
    assert.ok(printBlock.includes("window.print()"), "نداء الطباعة ناقص");
  });
  it("رسالة واضحة للمستخدم لما نطبع جوّه الصفحة", () => {
    assert.ok(saveBlock.includes("المتصفح مانع النوافذ المنبثقة، فالطباعة اتعرضت جوّه الشاشة"), "رسالة الاحتياطي ناقصة");
  });
  it("فتح النافذة نفسه محمي بـtry/catch", () => {
    const openBlock = seg("function openPrintWindow()", "function closePrintWindow(");
    assert.ok(openBlock.includes("try {"), "حماية فتح النافذة ناقصة");
    assert.ok(openBlock.includes("return null"), "لازم ترجع null لو الفتح فشل");
  });
});

describe("تخطيط الشمال: العمود مضغوط وزرار الحفظ ظاهر", () => {
  it("الترتيب زي ما هو: العميل ثم الإجمالي، والفراغ بينهم متشال", () => {
    assert.ok(html.includes("#saleModal #saleCustGrid{grid-column:2;grid-row:3"), "العميل لازم أول الشمال");
    assert.ok(html.includes("#saleModal #saleTotals{grid-column:2;grid-row:4"), "الإجمالي تحت العميل");
    assert.ok(/#saleModal #saleCustGrid\{[^}]*margin-bottom:0!important/.test(html), "فراغ تحت العميل لازم يتشال");
  });
  it("طرق الدفع الإضافية ليها سكرول داخلي وزرار الحفظ ملزوق", () => {
    assert.ok(/#saleModal #saleExtraPays\{[^}]*max-height:[^;}]+[^}]*overflow:auto/.test(html), "سكرول الدفعات الإضافية ناقص");
    assert.ok(/#saleModal #saleSave\{[^}]*position:sticky/.test(html), "تثبيت زرار الحفظ ناقص");
  });
});
