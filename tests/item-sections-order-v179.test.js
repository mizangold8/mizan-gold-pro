"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("أقسام إدخال الصنف — v179", () => {
  it("المصدر مقفول افتراضيًا", () => {
    assert.ok(html.includes('id="sec-source" data-open="0"'), "المصدر لسه مفتوح");
  });
  it("الأجور مفتوحة وخاناتها في صف واحد", () => {
    assert.ok(html.includes('id="sec-making" data-open="1"'), "الأجور مش مفتوحة");
    assert.ok(html.includes("#sec-making .fields{grid-template-columns:repeat(3,minmax(0,1fr))!important}"), "خانات الأجور مش في صف");
  });
  it("الترتيب: بيانات ثم أجور ثم مصدر", () => {
    const i1 = html.indexOf('id="sec-item"');
    const i2 = html.indexOf('id="sec-making"');
    const i3 = html.indexOf('id="sec-source"');
    assert.ok(i1 < i2 && i2 < i3, "الترتيب غلط");
  });
});
