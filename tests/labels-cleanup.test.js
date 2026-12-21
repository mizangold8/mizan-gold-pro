"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("تنضيف الكلام على الشاشات", () => {
  it("كلمة «المتبقي» اتشالت من الفاتورة والطباعة", () => {
    assert.ok(!html.includes("المتبقي على العميل"), "لسه فيه «المتبقي على العميل»");
  });
  it("مفيش «افتح الشجرة» ولا «شجرة الأصناف مش متاحة» على الشاشة", () => {
    assert.ok(!html.includes("افتح الشجرة"), "لسه فيه «افتح الشجرة»");
    assert.ok(!html.includes("شجرة الأصناف مش متاحة"), "لسه فيه «شجرة الأصناف مش متاحة»");
    assert.ok(html.includes("افتح التصنيفات"), "البديل «افتح التصنيفات» مش موجود");
  });
});

describe("قايمة الأطراف", () => {
  it("«المسوقجيه» اتشالت من القايمة", () => {
    const html2 = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    assert.ok(!/items: \['العملاء', 'التجار', 'الأبونيه', 'المسوقجيه'/.test(html2), "«المسوقجيه» لسه في قايمة الأطراف");
  });
});
