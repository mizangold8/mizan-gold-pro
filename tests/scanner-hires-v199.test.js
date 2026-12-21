"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("دقة الكاميرا وقراءة وسط الإطار — v199", () => {
  it("بيطلب دقة عالية من الكاميرا", () => {
    assert.ok(html.includes("width: { ideal: 1280 }"), "مفيش طلب دقة عرض");
    assert.ok(html.includes("height: { ideal: 720 }"), "مفيش طلب دقة ارتفاع");
  });
  it("بيقرا وسط الإطار الأول وبعدها الفريم كله", () => {
    assert.ok(html.includes("function decodeCanvasRegion(sx, sy, sw, sh)"), "مفيش قراءة منطقة");
    assert.ok(html.includes("Math.round(w * 0.6)"), "مفيش وسط الإطار");
  });
  it("jsQR بيشتغل كخطة تانية بعد ٣ ثواني من غير قراءة", () => {
    assert.ok(html.includes("zxMissMs > 3000"), "مفيش تحويل بعد ٣ ثواني");
  });
});
