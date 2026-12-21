"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("ترتيب أعمدة الفاتورة على الشاشة — v152", () => {
  it("المصنعية بعد الوزن وسعر الجرام بعدها", () => {
    const order = "['الصنف', 'العيار', 'الوزن', 'المصنعية', 'سعر الجرام', 'الإجمالي']";
    assert.ok(html.includes(order), "ترتيب الهيدر مش مطابق للطباعة");
    assert.ok(!html.includes("['الصنف', 'العيار', 'الوزن', 'سعر الجرام', 'المصنعية', 'الإجمالي']"), "لسه فيه الترتيب القديم");
  });
  it("خلايا الصف بنفس الترتيب", () => {
    const i = html.indexOf("var lrows = lines.map");
    const seg = html.slice(i, i + 700);
    const w = seg.indexOf("money(x.weight_g)");
    const mk = seg.indexOf("money(x.making_value)");
    const pr = seg.indexOf("money(x.price_per_g)");
    assert.ok(w > 0 && mk > w && pr > mk, "ترتيب الخلايا غلط");
  });
});
