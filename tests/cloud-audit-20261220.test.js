"use strict";
/* مراجعة سحابة 2026-12-20: سلفة الموظفين بالقروش الصحيحة + مزامنة عند رجوع الشاشة
   + سلامة كل سكربتات الصفحة (نحويًا). */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const GM = require(path.join(__dirname, "..", "gold-math.js"));
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function seg(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > -1, "لازم نلاقي بداية المقطع: " + from);
  const b = to ? html.indexOf(to, a + from.length) : -1;
  assert.ok(!to || b > a, "لازم نلاقي نهاية المقطع: " + to);
  return html.slice(a, to ? b : undefined);
}

describe("سلفة الشهر في شاشة الموظفين: تجميع وطرح بالقروش الصحيحة (مش float)", () => {
  it("التجميع بيحول كل سلفة لقروش صحيحة بـ egpToCentsExact", () => {
    const s = seg("async function hrLoad()", "async function hrAdd()");
    assert.ok(s.includes("egpToCentsExact(x.amount"), "تجميع السلفة لازم بالقروش الصحيحة");
    assert.ok(s.includes("egpToCentsExact(x.salary"), "الراتب لازم يتحول لقروش صحيحة");
  });
  it("المتبقي = راتب قروش − سلف قروش، ومفيش Math.round على فرق جنيهات float", () => {
    const s = seg("async function hrLoad()", "async function hrAdd()");
    assert.ok(s.includes("salC - advC"), "المتبقي لازم يتحسب بالقروش");
    assert.ok(!s.includes("Math.round((sal - adv)"), "الطرح الـ float القديم لازم يتشال");
    assert.ok(!s.includes("+ Number(x.amount"), "تجميع السلفة بالجنيهات float لازم يتشال");
  });
  it("egpToCentsExact: 20.015 تُقرب نصف لأعلى لـ 2002 قرش (مش 2001 بخطأ float)", () => {
    assert.equal(GM.egpToCentsExact(20.015), 2002);
    assert.equal(GM.egpToCentsExact("0.10"), 10);
    assert.equal(GM.egpToCentsExact(10000.10), 1000010);
  });
  it("طرح السلفة من الراتب بالقروش: 10000.10 − 0.10 = 1000000 قرش بالظبط", () => {
    const leftC = GM.egpToCentsExact(10000.10) - GM.egpToCentsExact(0.10);
    assert.equal(leftC, 1000000);
  });
});

describe("المزامنة عند رجوع الشاشة: شجرة الأصناف + مخزن مفتوح (بيانات جهاز تاني)", () => {
  it("بلوك المزامنة موجود وبيسمع visibilitychange وfocus", () => {
    const s = seg("mzResyncOnReturn", "</script>");
    assert.ok(s.includes("visibilitychange"), "لازم يسمع رجوع تبويب/تطبيق");
    assert.ok(s.includes("addEventListener('focus'"), "لازم يسمع رجوع تركيز النافذة");
  });
  it("بيحدّث شجرة الأصناف من المحل، وبيعمل كده بس بعد تسجيل الدخول وفيه محل حالي", () => {
    const s = seg("mzResyncOnReturn", "</script>");
    assert.ok(s.includes("APP.shopId"), "المزامنة لازم تشترط محل حالي (عزل المحلات)");
    assert.ok(s.includes("syncShopItemTree()"), "لازم يسحب شجرة الأصناف من المحل في السحابة");
  });
  it("قائمة المخزن بتتحدث بس لو مفتوحة فعلًا والمستخدم مش بيكتب دلوقتي", () => {
    const s = seg("mzResyncOnReturn", "</script>");
    assert.ok(s.includes("stkModal"), "التحديث مشروط بفتح شاشة المخزن");
    assert.ok(s.includes("activeElement"), "ممنوع التحديث والمستخدم بيكتب في خانة");
    assert.ok(s.includes("invStockOpen"), "التحديث بيعيد جلب المخزن من السيرفر");
  });
});

describe("سلامة سكربتات الصفحة الداخلية", () => {
  it("كل سكربت داخلي في index.html بيعدي فحص النحو (تركيب فقط)", () => {
    const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
    let m, i = 0, fails = [];
    while ((m = re.exec(html))) {
      i++;
      try { new Function(m[1]); } catch (e) { fails.push("script#" + i + ": " + e.message); }
    }
    assert.ok(i >= 10, "عدد السكربتات الداخلية منطقي");
    assert.deepEqual(fails, []);
  });
});
