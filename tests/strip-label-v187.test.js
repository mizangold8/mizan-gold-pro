"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
describe("لافتة الشريط — v187", () => {
  it("بتقول سعر المحل المعتمد / سعر إصاغة مش معتمد", () => {
    assert.ok(html.includes("'سعر إصاغة — مش معتمد' : 'سعر المحل المعتمد'"), "اللافتة مش مضبوطة");
  });
  it("«لا يوجد سعر معتمد» بتختفي لما فيه رقم", () => {
    assert.ok(html.includes("if (stEl) stEl.style.display = 'none';"), "الحالة القديمة لسه بتظهر");
  });
});
