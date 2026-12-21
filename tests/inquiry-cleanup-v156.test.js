"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("تنضيف شاشة الفواتير — v156", () => {
  it("تاب «قطع مباعة» اتشال من الشاشة", () => {
    assert.ok(!html.includes(">قطع مباعة</button>"), "التاب لسه موجود");
  });
  it("كلمة «المتبقي» اتشالت من هيدر القايمة", () => {
    assert.ok(!html.includes("'الإجمالي', 'المدفوع', 'المتبقي', 'الحالة'"), "لسه في الهيدر");
  });
  it("سطر «المتبقي» اتشال من تفاصيل الفاتورة", () => {
    assert.ok(!html.includes("'<span>المتبقي: <span dir=\"ltr\" style=\"color:' + (Number(inv.due || 0) > 0"), "لسه في التفاصيل");
  });
});
