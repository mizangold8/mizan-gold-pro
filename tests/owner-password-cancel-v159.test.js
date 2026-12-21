"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("إلغاء الفواتير بباسورد صاحب المحل — v159", () => {
  it("إلغاء فاتورة البيع بيتحقق بباسورد صاحب المحل على السيرفر", () => {
    const i = html.indexOf("async function invCancelDo");
    const seg = html.slice(i, i + 4000);
    assert.ok(seg.includes("verify_shop_owner_password"), "فحص صاحب المحل ناقص في إلغاء البيع");
    assert.ok(seg.indexOf("verify_shop_owner_password") < seg.indexOf("SB.rpc('cancel_entry'"), "الفحص لازم يسبق الإلغاء");
  });
  it("إلغاء فاتورة الشراء بيتحقق بباسورد صاحب المحل على السيرفر", () => {
    const i = html.indexOf("async function purchCancelDo");
    const seg = html.slice(i, i + 4200);
    assert.ok(seg.includes("verify_shop_owner_password"), "فحص صاحب المحل ناقص في إلغاء الشراء");
    assert.ok(seg.indexOf("verify_shop_owner_password") < seg.indexOf("SB.rpc('cancel_entry'"), "الفحص لازم يسبق الإلغاء");
  });
  it("الرسالة بتقول إنه باسورد صاحب المحل", () => {
    assert.ok(html.includes("الإلغاء محتاج باسورد صاحب المحل"), "مفيش رسالة واضحة");
  });
});
