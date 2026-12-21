"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("تصنيفات شاشة البيع مترابطة — v167", () => {
  it("التلاتة ليهم onchange بيعيد تعبئة الباقي", () => {
    assert.ok(html.includes("['saleTreeRoot', 'saleTreeParent', 'saleTreeChild'].forEach(function (id) {"), "مفيش ربط للتصنيفات");
    assert.ok(html.includes("el.onchange = function () {"), "مفيش onchange");
    assert.ok(html.includes("saleSearchRender();"), "النتيجة مش بتتحدث");
  });
  it("الاسم الناتج في سطر تحت التلاتة", () => {
    assert.ok(html.includes('id="saleTreeName"'), "مفيش سطر الاسم");
  });
  it("التلاتة في سطر واحد على الموبايل", () => {
    assert.ok(html.includes("#saleModal #saleTreeGrid{grid-template-columns:repeat(3,minmax(0,1fr))!important"), "التلاتة مش في سطر واحد");
  });
});
