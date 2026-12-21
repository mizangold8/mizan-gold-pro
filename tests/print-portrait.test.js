"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الطباعة طولية ومفيش حاجة بره الصفحة", () => {
  it("مقاس الصفحة A4 طولي", () => {
    assert.ok(html.includes("@page{size:A4 portrait;margin:10mm}"), "مفيش @page portrait");
  });
  it("كل العناصر جوه عرض الصفحة", () => {
    assert.ok(html.includes("*{box-sizing:border-box;max-width:100%}"), "مفيش حد أقصى للعرض");
    assert.ok(html.includes("html,body{margin:0;padding:0;width:100%;max-width:100%;font-variant-numeric:tabular-nums}"), "الصفحة مش مضبوطة");
  });
  it("الجدول بيتوزع على عرض الصفحة وراسه لبني فاتح", () => {
    assert.ok(html.includes("th{background:#eef3f8;color:#1b3a5c"), "راس الطباعة مش لبني فاتح");
  });
});
