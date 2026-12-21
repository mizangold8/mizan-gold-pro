"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("قوايم الشريط العلوي جوه الشاشة — v164", () => {
  it("عرض القايمة = الشاشة ناقص 16 بحد أقصى", () => {
    assert.ok(html.includes("var pw = Math.min(280, vw - 16);"), "عرض القايمة مش محدود بعرض الشاشة ناقص 16");
    assert.ok(html.includes("p.style.maxWidth = (vw - 16) + 'px';"), "maxWidth مش متظبط");
  });
  it("مسافة 8 بكسل من اليمين ومن الشمال", () => {
    assert.ok(html.includes("if (pr < 8) pr = 8;"), "مفيش حد أدنى 8 من اليمين");
    assert.ok(html.includes("if (pr + pw > vw - 8) pr = vw - 8 - pw;"), "مفيش منع خروج من الشمال");
  });
  it("حدود وظل كاملين على كل الجهات", () => {
    assert.ok(html.includes("border:1px solid #4a6272;border-radius:11px;box-shadow:0 16px 34px rgba(0,0,0,.55)"), "الحدود/الظل ناقصين");
    assert.ok(!html.includes("border-radius:0 0 11px 11px;box-shadow"), "لسه الزوايا العلوية مقصوصة");
  });
  it("بتتقفل بالضغط برّه", () => {
    assert.ok(html.includes("if (DD.panel.contains(ev.target) || DD.btn.contains(ev.target)) return;"), "مفيش قفل بالضغط برّه");
  });
});
