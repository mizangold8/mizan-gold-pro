"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("خانة باركود + مسح ضوئي في إدخال الصنف — v175", () => {
  it("فيه خانة باركود وزرار مسح", () => {
    assert.ok(html.includes('id="bcManualInput"'), "مفيش خانة الباركود");
    assert.ok(html.includes('id="bcScanBtn"'), "مفيش زرار المسح");
  });
  it("المسح بيملا الخانة", () => {
    assert.ok(html.includes("window.openBarcodeScanner(function (code) {"), "المسح مش مربوط");
    assert.ok(html.includes("inp.value = code;"), "القيمة مش بتتحط في الخانة");
  });
  it("التكرار بيتحذر منه ومش بيتحفظ", () => {
    assert.ok(html.includes("الباركود ده مستخدم قبل كده في صنف: "), "مفيش تحذير التكرار");
    assert.ok(html.includes('fail("barcode", "الباركود ده مستخدم قبل كده في صنف: "'), "الحفظ مش بيتمنع");
  });
  it("الباركود المكتوب بياخد الأولوية على المولّد", () => {
    assert.ok(html.includes("|| bcGenerated || \"\""), "المكتوب مش مستخدم في الحفظ");
  });
});
