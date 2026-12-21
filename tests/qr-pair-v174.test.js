"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("ربط الموبايل بالـQR — v174", () => {
  it("فيه مكان للـQR وسطر الإرشاد", () => {
    assert.ok(html.includes('id="devQr"'), "مفيش عنصر QR");
    assert.ok(html.includes("افتح الكاميرا وصوّر الكود"), "مفيش سطر الإرشاد");
  });
  it("الـQR بيتولد من عنوان البرنامج + الكود", () => {
    assert.ok(html.includes("location.origin + location.pathname + '?dev=' + encodeURIComponent(d.code)"), "اللينك مش متبني صح");
    assert.ok(html.includes("qr.createSvgTag(5, 0)"), "الـQR مش بيترسم");
  });
  it("فتح اللينك بيربط على طول", () => {
    assert.ok(html.includes("/[?&]dev=(\\d{4,8})/"), "مفيش قراءة الكود من الرابط");
    assert.ok(html.includes("document.getElementById('lgDevCode')"), "مش بيعبي خانة الكود");
  });
});
