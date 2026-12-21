"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("توليد الباركود بعد تأكيد — v158", () => {
  it("فيه تأكيد قبل التوليد", () => {
    assert.ok(html.includes("تحب أولّد باركود للقطعة دي دلوقتي؟"), "مفيش رسالة تأكيد");
  });
  it("سطر شرح شاشة الأسعار اتشال", () => {
    assert.ok(!html.includes("اكتب شراء وبيع 999 وباقي العيارات هتتحسب"), "لسه فيه سطر الشرح");
  });
});
