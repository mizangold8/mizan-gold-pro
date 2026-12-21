"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf("function open(cb){");
const end = html.indexOf("window.openBarcodeScanner=open;");
const body = html.slice(start, end);

describe("ماسح الباركود: تحويل من BarcodeDetector لـjsQR — v196", () => {
  it("لو BarcodeDetector رمى استثناء بنتحول لـjsQR في نفس الجلسة", () => {
    assert.ok(body.includes("jsqrOnly=true"), "مفيش تحويل");
    assert.ok(body.includes(".catch(function(){" ) && body.includes("runJsQR()"), "مفيش jsQR بعد الفشل");
  });
  it("لو BarcodeDetector اتأخر أكتر من ١.٥ ثانية بنقرا بـjsQR", () => {
    assert.ok(body.includes("}, 1500);"), "مفيش مهلة للكشف");
  });
  it("بيجرب jsQR حتى لو الكشف شغال (كل تالت فريم)", () => {
    assert.ok(body.includes("frames % 6 === 0"), "مفيش قراءة موازية");
  });
  it("الكاميرا الخلفية مع رجوع للافتراضية", () => {
    assert.ok(body.includes("facingMode: { ideal: 'environment' }"), "مش بيطلب الخلفية");
    assert.ok(body.includes("OverconstrainedError"), "مفيش رجوع للكاميرا الافتراضية");
  });
  it("فيه تشخيص على الشاشة بيقول المسار", () => {
    assert.ok(body.includes("الكاميرا شغالة — فريم "), "مفيش رسالة تشخيص بالعدّاد");
    assert.ok(body.includes("video.videoWidth"), "مفيش عرض الدقة في التشخيص");
  });
});
