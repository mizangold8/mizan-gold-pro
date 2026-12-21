"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
describe("حماية الكمية في القيد العكسي — v188", () => {
  it("بيفحص كمية الجرامات قبل العكس", () => {
    /* v189: الفحص بقى مركزي في stockLinesMissingGrams وبيفحص سطور المخزون اللي عليها مبلغ من غير كمية */
    assert.ok(html.includes("async function stockLinesMissingGrams(entryId, gramsByKarat)"), "مفيش فحص الكمية");
    assert.ok(html.includes("select('account_id,debit,credit,qty_g,karat').eq('entry_id', entryId)"), "الفحص مش بيقرا سطور القيد");
    assert.ok(html.includes("الإلغاء متوقف لحد ما الكمية تتحدد"), "مفيش رسالة التوقف");
  });
});
