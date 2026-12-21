"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الموظفين على الموبايل — v144", () => {
  it("صفوف شاشة الموارد البشرية بتتحول لعمود واحد", () => {
    assert.ok(html.includes('#hrModal div[style*="grid-template-columns:1fr 1fr"]{grid-template-columns:minmax(0,1fr)!important}'), "مفيش قاعدة عمود واحد للموظفين");
  });
  it("خانات الموظفين بعرض الشاشة", () => {
    assert.ok(html.includes("#hrModal input,#hrModal select{width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}"), "مفيش قاعدة عرض الخانات");
  });
});

describe("قايمة الأقسام على الموبايل — v144", () => {
  it("القايمة المنسدلة بتتقفل أول ما أي صفحة تتفتح", () => {
    const i = html.indexOf("function openPage(m) {");
    assert.ok(i > 0, "مفيش openPage");
    const seg = html.slice(i, i + 200);
    assert.ok(seg.includes("ddClose()"), "openPage مش بتقفل القايمة");
  });
  it("عرض القايمة على الموبايل محدود", () => {
    assert.ok(html.includes("#navDrop{max-width:calc(100vw - 16px)!important}"), "مفيش قاعدة عرض القايمة");
  });
});
