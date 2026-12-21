"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("مخزون الكسر: ليبلات فوق خاناتها ومحاذاة على 1366 — v193", () => {
  it("شبكة الحركة بليبلات ثابتة بدل placeholders", () => {
    assert.ok(html.includes('id="scMoveGrid"'), "مفيش شبكة الحركة");
    assert.ok(html.includes("نوع الحركة"), "مفيش ليبل نوع الحركة");
    assert.ok(html.includes("الجهة"), "مفيش ليبل الجهة");
    assert.ok(html.includes('id="scWeight" type="number" step="0.001" min="0" dir="ltr" style="width:100%'), "خانة الوزن مش بستايل الشبكة");
    assert.ok(!html.includes('placeholder="إجمالي التكلفة (ج.م)"'), "التكلفة لسه placeholder");
  });
  it("بيانات الزبون في صف واحد بليبلات مقروءة", () => {
    assert.ok(html.includes("الصافي المستحق للزبون"), "مفيش ليبل الصافي");
    assert.ok(html.includes("repeat(auto-fit,minmax(150px,1fr))"), "الشبكة مش متجاوبة");
    assert.ok(!html.includes("font-size:11px;color:#6b7780\">الخصم %"), "الليبل القديم الضعيف لسه موجود");
  });
});
