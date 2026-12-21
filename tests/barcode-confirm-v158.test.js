"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("توليد الباركود بعد تأكيد — v158", () => {
  it("القاعدة اتعدلت 1:57 م: توليد فوري لو المكوّنات كاملة، ورسالة عشوائي لو ناقصة", () => {
    assert.ok(html.includes('if (!window.confirm("سيتم توليد باركود عشوائي")) return;'), "مفيش رسالة العشوائي");
    assert.ok(html.includes("var full = !!(code && mfrCode() && els.place.value);"), "مفيش شرط الاكتمال");
  });
  it("سطر شرح شاشة الأسعار اتشال", () => {
    assert.ok(!html.includes("اكتب شراء وبيع 999 وباقي العيارات هتتحسب"), "لسه فيه سطر الشرح");
  });
});
