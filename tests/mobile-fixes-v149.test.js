"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("زرار القايمة ☰ على الموبايل — v149", () => {
  it("الزرار موجود في الشريط وبيظهر على الموبايل بس", () => {
    assert.ok(html.includes("navTog.id = 'navToggle'"), "مفيش زرار القايمة");
    assert.ok(html.includes("#groupBar #navToggle{display:inline-flex!important"), "مفيش قاعدة إظهار الزرار");
  });
  it("القايمة بتفتح فوق المحتوى وبتتقفل بعد أي اختيار", () => {
    assert.ok(html.includes("sh.id = 'navSheet'"), "مفيش شيت القايمة");
    assert.ok(html.includes("position:fixed;inset:0;z-index:1500"), "الشيت مش overlay");
    assert.ok(html.includes("navSheetClose(); try { ddClose(); } catch (e3) {} clickNav(l2);"), "الاختيار مش بيقفل القايمة");
  });
});
