"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("فاتورة البيع على الموبايل: عمود واحد مفيش تراكب", () => {
  const i = html.indexOf("@media (max-width:760px){", html.indexOf("#saleModal #saleDueLine"));
  const seg = i > -1 ? html.slice(i, i + 2200) : "";
  it("فيه قاعدة موبايل للفاتورة", () => {
    assert.ok(i > -1, "قاعدة الموبايل مش موجودة");
  });
  it("الفاتورة بقت عمود واحد", () => {
    assert.ok(/grid-template-columns:minmax\(0,1fr\)!important/.test(seg), "العمودين لسه");
    assert.ok(/#saleModal>div>\*\{grid-column:1!important/.test(seg), "العناصر لسه بتاخد أعمدة");
  });
  it("الخزينة والإجمالي مش فوق بعض (العمود الجانبي بيطول)", () => {
    assert.ok(/#saleModal #saleSide\{max-height:none!important/.test(seg), "العمود الجانبي لسه بارتفاع ثابت");
  });
  it("جدول الفاتورة بيسكرول جوّه نفسه بدل ما يتقص", () => {
    assert.ok(/overflow-x:auto!important/.test(seg), "الجدول مش بيسكرول");
    assert.ok(/sale-inv-table\{min-width:520px/.test(seg), "عرض الجدول على الموبايل مش مظبوط");
  });
});
