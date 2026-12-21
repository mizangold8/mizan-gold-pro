"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("أقسام إدخال الصنف متستاكة — v176", () => {
  it("الأقسام عمود واحد في العرضين", () => {
    assert.ok(html.includes("#itemForm.grid{grid-template-columns:minmax(0,1fr);gap:12px}"), "الأقسام لسه أعمدة");
    assert.ok(html.includes("body.calc-off #itemForm.grid{grid-template-columns:minmax(0,1fr)}"), "قاعدة calc-off لسه أعمدة");
  });
  it("الخانات 3 في السطر على الكمبيوتر", () => {
    assert.ok(html.includes("@media (min-width:761px){#itemForm .fields{grid-template-columns:repeat(3,minmax(0,1fr))}}"), "مفيش 3 خانات");
  });
});
