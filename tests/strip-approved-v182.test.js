"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الشريط بيقرا السعر المعتمد — v182", () => {
  it("بيجيب من القاعدة حتى لو فيه كاش", () => {
    assert.ok(html.includes("function refreshPriceStrip()"), "الدالة اختفت");
    assert.ok(html.includes("eq('approved', true)"), "مفيش قراءة السعر المعتمد");
  });
});
