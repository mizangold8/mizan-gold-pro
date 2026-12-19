"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
function count(re) { return (html.match(re) || []).length; }

describe("شاشة الأصناف والمخزن مستقلة عن شاشة الفواتير (منع رجوع عيب تداخل الدوال)", () => {
  it("تعريف واحد فقط invOpen — بتاعة الفواتير", () => {
    assert.equal(count(/async function invOpen\(/g), 1);
  });
  it("تعريف واحد فقط invModal — بتاعة الفواتير", () => {
    assert.equal(count(/function invModal\(/g), 1);
  });
  it("المخزن له stockOpen وstockModal بمعرفات stk* خاصة بيه", () => {
    assert.ok(/async function stockOpen\(/.test(html), "stockOpen مش موجودة");
    assert.ok(/function stockModal\(/.test(html), "stockModal مش موجودة");
    assert.ok(html.includes('id="stkBody"'), "stkBody مش موجود");
    assert.ok(html.includes("getElementById('stkModal')"), "stkModal id مش مستخدم");
  });
  it("زرار الأصناف والمخزن مربوط بـ stockOpen عبر window.invStockOpen", () => {
    assert.ok(html.includes("window.invStockOpen = stockOpen;"), "الربط ناقص");
    const start = html.indexOf("async function stockOpen(");
    const end = html.indexOf("window.invStockOpen = stockOpen;");
    assert.ok(start > -1 && end > start, "بلوك stockOpen مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("SB.from('inventory_items')"), "stockOpen لازم تجيب من inventory_items");
    assert.ok(!block.includes("SB.from('invoices')"), "stockOpen مينفعش تجيب فواتير");
  });
  it("invBody (جسم الفواتير) معرّف مرة واحدة بس في شاشة الفواتير", () => {
    assert.equal(count(/id="invBody"/g), 1);
  });
});
