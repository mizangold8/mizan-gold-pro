"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("إدخال الصنف على الموبايل", () => {
  it("سطر شرح «متعبّية من التصنيفات وبتتعدل هنا» اتشال", () => {
    assert.ok(!html.includes("متعبّية من التصنيفات وبتتعدل هنا"), "سطر الشرح لسه موجود");
  });
  it("التصنيفات التلاتة تحت بعض على الموبايل", () => {
    assert.ok(html.includes('#itemForm #sec-item .field[data-field="treeRoot"]'), "قاعدة treeRoot مش موجودة");
    const i = html.indexOf('#itemForm #sec-item .field[data-field="treeRoot"],#itemForm #sec-item .field[data-field="treeParent"]');
    assert.ok(i > -1, "قاعدة الموبايل مش موجودة");
    const seg = html.slice(i, i + 700);
    assert.ok(/grid-column:1\/-1!important/.test(seg), "التصنيف مش واخد السطر كامل");
  });
});
