"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");

describe("zxing قارئ أساسي في الماسح (Data Matrix + QR + خطي) — v197", () => {
  it("المكتبة متضمنة في الصفحة وكاش الأوفلاين", () => {
    assert.ok(html.includes('<script src="zxing.min.js"></script>'), "مفيش سكربت zxing");
    assert.ok(sw.includes("./zxing.min.js"), "zxing مش في كاش الأوفلاين");
    assert.ok(fs.existsSync(path.join(__dirname, "..", "zxing.min.js")), "الملف نفسه مش موجود");
  });
  it("بيقرا Data Matrix مع باقي الصيغ", () => {
    assert.ok(html.includes("B.DATA_MATRIX"), "Data Matrix مش في الصيغ");
    assert.ok(html.includes("B.CODE_128"), "Code128 مش في الصيغ");
    assert.ok(html.includes("window.ZXing.MultiFormatReader"), "مفيش قارئ متعدد الصيغ");
  });
  it("jsQR فاضل احتياطي والإطار شغال مع zxing", () => {
    assert.ok(html.includes("function runJsQR()"), "jsQR اتشال");
    assert.ok(html.includes("finish(txt, rect, crop)"), "zxing مش بيربط الإطار بقص القراءة");
    assert.ok(html.includes("function finish(code, rect, crop)"), "دالة رسم الإطار مش بتستقبل قص القراءة");
  });
});
