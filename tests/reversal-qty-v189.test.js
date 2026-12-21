"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("القيد العكسي بيرجع الكمية مع المبلغ — v189", () => {
  it("فيه فحص مركزي لسطور المخزون الناقصة الكمية", () => {
    assert.ok(html.includes("function isStockAcct(a)"), "مفيش تصنيف حساب المخزون");
    assert.ok(html.includes("async function stockLinesMissingGrams(entryId, gramsByKarat)"), "مفيش فحص الجرامات");
    assert.ok(html.includes("window.stockLinesMissingGrams = stockLinesMissingGrams"), "الفحص مش متاح");
  });

  it("إلغاء الشراء بيحسب الجرامات من وزن القطع قبل العكس", () => {
    assert.ok(html.includes("gramsByKarat[k] = Math.round(((gramsByKarat[k] || 0) + Number(x.weight_g || 0)) * 1000) / 1000"), "مفيش حساب الجرامات من القطع");
    assert.ok(html.includes("await stockLinesMissingGrams(entryId, gramsByKarat)"), "الفحص مش مستخدم في إلغاء الشراء");
    assert.ok(html.includes("وزن القطع مش معروف"), "مفيش رسالة الحالة المجهولة");
  });

  it("إلغاء البيع بيستخدم نفس الفحص المركزي", () => {
    assert.ok(html.includes("var bad = await stockLinesMissingGrams(entryId, null)"), "فحص البيع مش مركزي");
  });

  it("حركة التاجر مش بتتكتب من العميل — السيرفر بيكتبها في نفس المعاملة", () => {
    assert.ok(!html.includes("'عكس شراء (إلغاء قيد) — '"), "العميل لسه بيكتب حركة التاجر بنفسه");
    assert.ok(html.includes("حركة تاجر اتسجلت مع القيد"), "مفيش بلاغ عن حركة التاجر");
  });

  it("البلاغ بيوري الجرامات اللي رجعت", () => {
    assert.ok(html.includes("revQty") && html.includes("revAmt"), "مفيش بلاغ كمية/مبلغ");
    assert.ok(html.includes("و' + revQty + ' جم"), "الجرامات مش ظاهرة في الرسالة");
  });
});
