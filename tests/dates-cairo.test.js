"use strict";
/* 2026-12-21: تاريخ الدفعة كان بيظهر 2026-12-20 لأن created_at بيتعرض UTC — كل التواريخ بتتعرض بتوقيت مصر */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("التواريخ بتتعرض بتوقيت مصر", () => {
  it("فيه دالة مركزية mzDate بتوقيت Africa/Cairo ومتعرّضة على window", () => {
    assert.ok(html.includes("function mzDate(ts)"), "mzDate مش موجودة");
    assert.ok(/mzDate[\s\S]{0,600}Africa\/Cairo/.test(html), "توقيت القاهرة مش مستخدم");
    assert.ok(html.includes("window.mzDate = mzDate"), "mzDate مش متعرّضة");
  });
  it("جدول الدفعات في شاشة الفاتورة بيعرض التاريخ بـmzDate", () => {
    assert.ok(html.includes("mzDate(x.paid_at)"), "تاريخ الدفعة لسه UTC");
    assert.ok(!html.includes("String(x.paid_at || '').slice(0, 10)"), "العرض القديم لسه موجود");
  });
  it("إلغاء القيد وتاريخ الإغلاق وسجل الحركات بيعرضوا بـmzDate", () => {
    assert.ok(html.includes("mzDate(je.canceled_at)"), "تاريخ إلغاء القيد");
    assert.ok(html.includes("mzDate(e.canceled_at)"), "تاريخ إلغاء الحركة");
    assert.ok(html.includes("mzDate(openCache.row.closed_at)"), "تاريخ إغلاق اليومية");
  });
  it("طباعة الفاتورة بتستخدم توقيت مصر", () => {
    assert.ok(html.includes("mzDateTime(new Date())"), "تاريخ الطباعة مش بتوقيت مصر");
  });
});
