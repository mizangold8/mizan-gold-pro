"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("تأكيد الباركود العشوائي بشكل البرنامج — v172", () => {
  it("مفيش window.confirm في مسار الباركود", () => {
    assert.ok(!html.includes('if (!window.confirm("سيتم توليد باركود عشوائي")) return;'), "لسه بيستخدم confirm المتصفح");
    assert.ok(html.includes("await mzConfirm('سيتم توليد باركود عشوائي'"), "مفيش الرسالة الجديدة");
  });
  it("الرسالة فيها زرار موافق وإلغاء", () => {
    assert.ok(html.includes("function mzConfirm(text, okLabel)"), "مفيش mzConfirm");
    assert.ok(html.includes("'موافق'"), "مفيش زرار موافق");
    assert.ok(html.includes(">إلغاء<"), "مفيش زرار إلغاء");
  });
  it("الزرار بيعمل async عشان يستنى الاختيار", () => {
    assert.ok(html.includes('$("genBcBtn").addEventListener("click", async function () {'), "الهاندلر مش async");
  });
});
