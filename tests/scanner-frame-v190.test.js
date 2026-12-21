"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("ماسح الباركود: إطار على الكود + قراءة QR — v190", () => {
  it("فيه طبقة كانفس فوق الفيديو", () => {
    assert.ok(html.includes('id="bcVideoWrap"'), "مفيش غلاف للفيديو");
    assert.ok(html.includes('id="bcBox"'), "مفيش طبقة الإطار");
  });
  it("بيرسم مستطيل على مكان الكود مع مطابقة object-fit:cover", () => {
    assert.ok(html.includes("function drawBox(rect)"), "مفيش رسم الإطار");
    assert.ok(html.includes("Math.max(dw/vw, dh/vh)"), "مفيش مطابقة المقاس");
    assert.ok(html.includes("strokeRect(x,y,w,h)"), "مفيش رسم المستطيل");
  });
  it("بيستنى لحظة قبل ما يقفل عشان الإطار يبان", () => {
    assert.ok(html.includes("holdTimer=setTimeout(function()"), "مفيش مهلة عرض الإطار");
    assert.ok(html.includes("}, rect?480:0)"), "المهلة مش مربوطة بوجود الإطار");
  });
  it("BarcodeDetector بيمرّر boundingBox وjsQR بيمرّر الأركان", () => {
    assert.ok(html.includes("codes[0].boundingBox"), "مفيش boundingBox");
    assert.ok(html.includes("rectFromCorners(r.location)"), "مفيش أركان jsQR");
    assert.ok(html.includes("'qr_code','code_128'"), "qr_code مش في الصيغ");
  });
});
