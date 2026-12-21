"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function block() {
  const i = html.indexOf("@media (max-width:599px){");
  assert.ok(i > 0, "مفيش بلوك 599");
  return html.slice(i, i + 2200);
}

describe("شريط الموبايل سطرين — v161", () => {
  it("فيه فاصل بيقسّم الشريط لسطرين", () => {
    assert.ok(block().includes("#groupBar::after{content:'';flex:0 0 100%;height:0;order:4}"), "مفيش فاصل السطرين");
  });
  it("السطر الأول: أسعار الذهب وزرارها فوق، وخروج على الشمال", () => {
    const b = block();
    assert.ok(b.includes("#groupBar #connGoldBtn{order:1"), "زرار أسعار الذهب مش في السطر الأول");
    assert.ok(b.includes("#groupBar #priceStrip{order:2"), "شريط الأسعار مش في السطر الأول");
    assert.ok(b.includes("#groupBar #logoutTop{order:3"), "خروج مش في السطر الأول");
    assert.ok(b.includes("margin-inline-start:auto!important"), "خروج مش مدفوع على الشمال");
    assert.ok(b.includes("#b3261e"), "خروج مش أحمر");
  });
  it("السطر التاني: ☰ والأقسام", () => {
    const b = block();
    assert.ok(b.includes("#groupBar #navToggle{order:5"), "☰ مش في السطر التاني");
    assert.ok(b.includes("#groupBar #groupsBox{order:7"), "الأقسام مش في السطر التاني");
  });
});

describe("ترتيب زرار أسعار الذهب مش بيتعارض — v162", () => {
  it("قاعدة 700 متقصورة على 600-700 ومش بتلمس 390", () => {
    const html2 = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    assert.ok(!html2.includes("@media (max-width:700px){#groupBar #connGoldBtn{order:4!important}}"), "قاعدة 700 لسه بتضرب على 390");
    assert.ok(html2.includes("@media (min-width:600px) and (max-width:700px){#groupBar #connGoldBtn{order:4!important}}"), "قاعدة 600-700 ناقصة");
  });
});
