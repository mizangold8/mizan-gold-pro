"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("شكل جدول الفاتورة", () => {
  it("راس الجدول لبني فاتح وكتابة أزرق غامق", () => {
    assert.ok(/\.sale-inv-table thead th\{background:#eef3f8!important;color:#1b3a5c!important/.test(html), "ستايل الراس مش مظبوط");
  });
  it("السعر في سطر واحد مش سطر كبير", () => {
    assert.ok(/\.sale-inv-table td\{white-space:nowrap\}/.test(html), "الخلايا لسه بتلف على سطر كبير");
  });
});
