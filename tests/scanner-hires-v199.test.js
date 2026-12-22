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
    assert.ok(html.includes("function decodeCanvasRegion(sx, sy, sw, sh, zoom, smooth)"), "مفيش قارئ للقص والتكبير");
    assert.ok(html.includes("x: 0.32, y: 0.32, w: 0.36, h: 0.36"), "مفيش قص وسط");
    assert.ok(html.includes("x: 0.00, y: 0.00, w: 1.00, h: 1.00"), "مفيش مسح شامل للفريم");
  });
  it("jsQR بيشتغل كخطة تانية بعد ٣ ثواني من غير قراءة", () => {
    assert.ok(html.includes("zxMissMs > 3000"), "مفيش تحويل بعد ٣ ثواني");
  });
});
