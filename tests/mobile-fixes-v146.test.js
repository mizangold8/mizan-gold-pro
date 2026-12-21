"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("شاشة المخزن على الموبايل — v146", () => {
  it("فلاتر المخزن عمود واحد", () => {
    assert.ok(html.includes("#stkModal #stkFilters{grid-template-columns:minmax(0,1fr)!important}"), "مفيش قاعدة فلاتر المخزن");
  });
  it("رأس شاشة المخزن بيلف بدل ما يطلع بره الشاشة", () => {
    assert.ok(html.includes('#stkModal>div>div[style*="display:flex"]{flex-wrap:wrap!important;gap:6px!important}'), "مفيش قاعدة لف الرأس");
  });
});

describe("شاشة حسابي على الموبايل — v146", () => {
  it("صف اسم المستخدم جوه الشاشة", () => {
    assert.ok(html.includes("grid-template-columns:minmax(0,1fr) 84px"), "صف اسم المستخدم مش متظبط");
    assert.ok(html.includes("#acctModal input,#acctModal select{min-width:0!important"), "مفيش قاعدة حسابي");
  });
  it("سطر شرح اسم المستخدم اتشال", () => {
    assert.ok(!html.includes("وده اللي هتدخل بيه بعد كده"), "لسه فيه سطر الشرح");
  });
});
