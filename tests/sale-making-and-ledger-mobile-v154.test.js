"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("عمود المصنعية في شاشة البيع — v154", () => {
  it("الخانة بتعرض قيمة محسوبة لو making_value فاضية", () => {
    assert.ok(html.includes("if (!(mkV > 0)) mkV = Math.round((Number(x.weight || 0) * Number(x.making_per_g || 0)) * 100) / 100;"), "مفيش قيمة احتياطية");
    assert.ok(html.includes("value=\"' + money(mkV) + '\""), "الخانة لسه بتعرض making_value مباشرة");
  });
});

describe("ميزان المراجعة على الموبايل — v154", () => {
  it("بلوك لكل حساب بدون سحب أفقي", () => {
    assert.ok(html.includes("#jvTB table{min-width:0!important;width:100%!important;display:block!important"), "الجدول لسه بعرض أدنى");
    assert.ok(html.includes("#jvTB tr{display:flex!important;flex-wrap:wrap!important"), "الصفوف مش بلوكات");
    assert.ok(html.includes("#jvTB td:nth-child(6)::before{content:'رصيد '"), "مفيش تسمية للرصيد");
  });
});
