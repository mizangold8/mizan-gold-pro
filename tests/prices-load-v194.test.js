"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("تحميل شاشة أسعار الذهب — v194", () => {
  it("بيستنى معرف المحل بدل ما يفضل «جارٍ التحميل»", () => {
    assert.ok(html.includes("waited < 12000"), "مفيش انتظار لمعرف المحل");
    assert.ok(html.includes("لسه بيسجّل الدخول"), "مفيش رسالة واضحة");
  });
  it("بيوري خطأ التحميل مع زرار «حاول تاني»", () => {
    assert.ok(html.includes("تعذّر تحميل الأسعار"), "مفيش رسالة خطأ");
    assert.ok(html.includes("حاول تاني"), "مفيش زرار إعادة");
  });
});
