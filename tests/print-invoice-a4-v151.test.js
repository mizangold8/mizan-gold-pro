"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("طباعة الفاتورة A4 طولي — v151", () => {
  it("مستند طباعة الفاتورة فيه @page A4 portrait", () => {
    assert.ok(html.includes("'@page{size:A4 portrait;margin:10mm}'"), "مفيش @page في مستند الفاتورة");
  });
  it("عمود المصنعية بعد الوزن في مستند الطباعة", () => {
    const i = html.indexOf("function invPrintHtml");
    const seg = html.slice(i, i + 900);
    const order = ['class="nm"', 'class="num">\' + ((it2.metal', 'x.weight_g', 'x.making_value', 'x.price_per_g', 'x.line_total'];
    let last = -1;
    order.forEach(function (k) {
      const at = seg.indexOf(k);
      assert.ok(at > last, "ترتيب الأعمدة غلط عند " + k);
      last = at;
    });
  });
  it("مفيش عنصر بيطلع بره الصفحة في الطباعة", () => {
    assert.ok(html.includes("*{box-sizing:border-box;max-width:100%}"), "مفيش قاعدة منع الخروج");
  });
});
