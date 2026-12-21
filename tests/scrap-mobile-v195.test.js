"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("مخزون الكسر على الموبايل — v195", () => {
  it("ليبلات الكارت الأبيض بلون مقروء رغم الثيم الغامق", () => {
    assert.ok(html.includes("color:#5a666d!important"), "الليبلات ممكن تبان باهتة");
    assert.ok(html.includes("color:#2c3f4e!important"), "عنوان الكارت ممكن يبان باهت");
  });
  it("جدول الكسر بيدخل في 390 من غير قطع الهيدر", () => {
    assert.ok(html.includes("min-width:330px"), "الجدول لسه أعرض من الشاشة");
    assert.ok(html.includes("table-layout:fixed"), "الجدول مش ثابت الأعمدة");
  });
});
