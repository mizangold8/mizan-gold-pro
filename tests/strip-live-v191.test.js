"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الشريط = سعر إصاغة الحي، والجدول = سعر المحل المعتمد — v191", () => {
  it("الشريط مبيقراش السعر المعتمد من القاعدة", () => {
    const start = html.indexOf("function refreshPriceStrip()");
    const end = html.indexOf("function paintStrip()");
    const body = html.slice(start, end);
    assert.ok(body.length > 100, "مفيش دالة الشريط");
    assert.ok(!body.includes("gold_prices"), "الشريط لسه بيقرا السعر المعتمد من القاعدة");
    assert.ok(body.includes("fetchIsaghaPrice(false)"), "الشريط مش بيجيب سعر إصاغة");
  });
  it("لو إصاغة مش متاح مفيش رقم قديم بيتعرض", () => {
    assert.ok(html.includes("var LIVE_MAX_MS = 15 * 60 * 1000;"), "مفيش حد للقدم");
    assert.ok(html.includes("var disp = freshLive ?"), "مفيش شرط السعر الحي");
  });
  it("اعتماد السعر بيستبدل الصف المعتمد (مش بيضيف)", () => {
    const i = html.indexOf("async function adoptPrice()");
    const j = html.indexOf("window.adoptPrice = adoptPrice;");
    const body = html.slice(i, j);
    assert.ok(body.includes("await approvePriceRows(rows)"), "الاعتماد لسه بيضيف صف");
    assert.ok(!body.includes("from('gold_prices').insert(rows)"), "لسه فيه إدخال مباشر");
  });
  it("الفواتير بتاخد سعر المحل المعتمد (كاش القاعدة) مش سعر إصاغة", () => {
    assert.ok(html.includes("localStorage.setItem('goldshop_prices_v1'"), "كاش سعر المحل مش موجود");
    assert.ok(html.includes("function salePrices()"), "الفواتير مش بتقرا كاش سعر المحل");
  });
});
