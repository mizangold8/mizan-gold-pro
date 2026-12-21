"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("حماية إلغاء فاتورة الشراء — v153", () => {
  it("المطابقة على وسم الفاتورة بالظبط", () => {
    assert.ok(html.includes("var tag = '[purch:' + purchId + ']';"), "مفيش وسم دقيق");
    assert.ok(html.includes("indexOf(tag) > -1"), "مفيش تحقق من الوسم بعد الاستعلام");
  });
  it("الفحص قبل القيد العكسي مش بعده", () => {
    const i = html.indexOf("async function purchCancelDo");
    const seg = html.slice(i, i + 4200);
    const guard = seg.indexOf("مينفعش إلغاء");
    const rpc = seg.indexOf("SB.rpc('cancel_entry'");
    assert.ok(guard > 0 && rpc > guard, "الفحص لازم يسبق cancel_entry");
  });
  it("تأكيد لحظي قبل العكس", () => {
    assert.ok(html.includes("stillBusy"), "مفيش فحص لحظي قبل العكس");
  });
  it("العدد المعروض هو عدد القطع الحقيقي", () => {
    assert.ok(html.includes("' قطعة من الشراء ده اتباعت أو اتحجزت"), "الرسالة مش بتعرض العدد");
    assert.ok(!html.includes("'2 قطعة"), "فيه عدد ثابت");
  });
});
