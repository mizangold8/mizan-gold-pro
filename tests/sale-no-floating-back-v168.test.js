"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("مفيش زرار رجوع طاير على شاشة البيع — v168", () => {
  it("الزرار بيتخفي و«إغلاق» الكارت بيظهر", () => {
    assert.ok(html.includes("if (m.id === 'saleModal') {"), "مفيش استثناء شاشة البيع");
    assert.ok(html.includes("back.style.display = 'none';"), "الزرار مش بيتخفي");
    assert.ok(html.includes("var scB = document.getElementById('saleClose');"), "زرار إغلاق الكارت مش بيترجع");
  });
});
