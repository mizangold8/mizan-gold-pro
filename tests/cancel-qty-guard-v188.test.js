"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
describe("حماية الكمية في القيد العكسي — v188", () => {
  it("بيفحص كمية الجرامات قبل العكس", () => {
    assert.ok(html.includes("select('account_id,debit,credit,qty_g').eq('entry_id', entryId)"), "مفيش فحص الكمية");
    assert.ok(html.includes("الإلغاء متوقف لحد ما الكمية تتحدد"), "مفيش رسالة التوقف");
  });
});
