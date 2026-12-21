"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("إضافة سطر البيع بضغطة واحدة — v166", () => {
  it("لو الاسم بيطابق صنف واحد الإضافة بتحصل على طول", () => {
    assert.ok(html.includes("if (hA.length === 1) { salePickedId = hA[0].id;"), "مفيش حل تلقائي للصنف من الاسم");
  });
  it("لو فيه أكتر من صنف بتظهر القايمة ورسالة واضحة", () => {
    assert.ok(html.includes("دوس على الصنف من القايمة اللي تحت الخانة، وبعدها «إضافة»"), "مفيش رسالة التعدد");
  });
  it("الباركود لوحده يكفي للإضافة", () => {
    assert.ok(html.includes("var byC = (sale.stock || []).filter(function (x) { return (x.barcode || '') === cA; })[0];"), "الباركود مش بيحل الصنف");
  });
});

describe("الشريط سطرين مع زرار متزامن — v166", () => {
  it("متزامن في السطر الأول ومصغّر", () => {
    assert.ok(html.includes("#groupBar #queueDot{order:0;flex:0 0 auto!important;padding:2px 5px!important;font-size:8.5px!important"), "متزامن مش مضبوط");
  });
  it("شريط الأسعار مصغّر عشان يدخل في السطر", () => {
    assert.ok(html.includes("#groupBar #priceStrip{order:2;flex:0 0 auto!important;margin:0!important;height:25px"), "ارتفاع شريط الأسعار مش مصغّر");
  });
});
