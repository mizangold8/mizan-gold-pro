"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
describe("لافتة الشريط — v187 (اتعدلت في v191)", () => {
  it("الشريط بيقول «سعر إصاغة» ومش بيعرض سعر المحل", () => {
    assert.ok(html.includes("empty ? 'سعر إصاغة مش متاح' : 'سعر إصاغة'"), "اللافتة مش مضبوطة");
    assert.ok(!html.includes("'سعر المحل المعتمد'"), "لسه فيه لافتة سعر المحل على الشريط");
  });
  it("«سعر إصاغة مش متاح» بتظهر بس لما مفيش سعر حي", () => {
    assert.ok(html.includes("stEl.style.display = empty ? 'inline-flex' : 'none'"), "حالة الشريط مش مربوطة بالسعر");
  });
});
