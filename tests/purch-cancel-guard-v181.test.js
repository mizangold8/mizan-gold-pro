"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("إلغاء الشراء مايعكسش القيد من غير شيل القطع — v181", () => {
  it("فيه منع قبل العكس لو مفيش قطع", () => {
    const i = html.indexOf("if (!items.length) { say('مش لاقي قطع الشراء");
    const j = html.indexOf("cancel_entry");
    assert.ok(i > 0, "مفيش حماية القطع");
    assert.ok(i < html.indexOf("var busy = items.filter"), "الحماية مش قبل الفحص");
  });
});
