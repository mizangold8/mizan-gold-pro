"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("إدخال الصنف: مفيش سطور شرح", () => {
  const banned = [
    "حتى 5 فصوص — سعر الفص يدوي",
    "مفيش فصوص — اضغط",
    "الحفظ في قاعدة البيانات مباشرة",
    "سجّل قطعة جديدة: النوع",
    "سعر الجرام بييجي من السعر المعتمد",
    "بتتحفظ في فولدر «ميزان جولد» على جهازك",
    "2D — كود المكان + تاريخ الإدخال + الوزن"
  ];
  for (const b of banned) {
    it("مش موجود: " + b.slice(0, 30), () => {
      assert.ok(!html.includes(b), "لسه موجود: " + b);
    });
  }
  it("لابل «باركود القطعة» لسه موجود من غير شرح", () => {
    assert.ok(/<label>باركود القطعة\s*<\/label>/.test(html), "لابل الباركود لازم يفضل زي ما هو");
  });
});
