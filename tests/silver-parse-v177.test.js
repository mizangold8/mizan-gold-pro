"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("سعر الفضة من إصاغة — v177", () => {
  it("بياخد البيع والشراء من صف الجدول مش الفجوة", () => {
    assert.ok(html.includes("var sellV = Number(m[1]), buyV = Number(m[3]);"), "لسه بياخد الرقم التاني");
  });
  it("حماية: الشراء أقل من البيع وفي نطاق الفضة", () => {
    assert.ok(html.includes("buyV < sellV && sellV < 1000"), "مفيش حماية على القيمة المجلوبة");
    assert.ok(html.includes("سعر الشراء لازم يكون أقل من سعر البيع"), "مفيش تحقق عند الحفظ");
  });
});
