"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("شريط انتهاء الاشتراك + مفتاحه — v171", () => {
  it("الشريط مخفي افتراضيًا", () => {
    assert.ok(html.includes("ss.id = 'subStrip'"), "مفيش عنصر الشريط");
    assert.ok(html.includes("display:none;padding:3px 10px;background:#12181c"), "الشريط مش مخفي افتراضيًا");
  });
  it("بيقرأ مفتاح المحل من إعدادات البرنامج", () => {
    assert.ok(html.includes("eq('key', 'sub_show:' + shop)"), "مفيش قراءة المفتاح");
  });
  it("مدى الحياه مقابل تاريخ الانتهاء", () => {
    assert.ok(html.includes("'الاشتراك: مدى الحياه'"), "مفيش نص مدى الحياه");
    assert.ok(html.includes("'الاشتراك لحد: '"), "مفيش نص تاريخ الانتهاء");
  });
  it("المفتاح بيتحفظ من لوحة المالك", () => {
    assert.ok(html.includes("key: 'sub_show:' + id"), "مفيش حفظ المفتاح");
    assert.ok(html.includes("data-subshow"), "مفيش زرار المفتاح في اللوحة");
  });
});
