"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("زرارين مبيعات/مشتريات في الاستعلام — v160", () => {
  it("الزرارين موجودين جنب بعض", () => {
    assert.ok(html.includes('id="invTabInv"'), "زرار المبيعات ناقص");
    assert.ok(html.includes('id="invTabPurch"'), "زرار المشتريات ناقص");
    assert.ok(html.includes(">فواتير المبيعات<"), "نص زرار المبيعات ناقص");
    assert.ok(html.includes(">فواتير المشتريات<"), "نص زرار المشتريات ناقص");
  });
  it("التبديل بيحصل جوه نفس الصفحة", () => {
    assert.ok(html.includes("async function invPurchList()"), "دالة قايمة المشتريات ناقصة");
    assert.ok(html.includes("if (__invMode === 'purch') { invPurchList(); return; }"), "التبديل مش مربوط");
  });
  it("المشتريات من قيود الشراء في الدفتر", () => {
    const i = html.indexOf("async function invPurchList()");
    const seg = html.slice(i, i + 700);
    assert.ok(seg.includes("ref_type"), "مفيش فلتر نوع القيد");
    assert.ok(seg.includes("'purchase'"), "مفيش نوع purchase");
  });
});

describe("توليد الباركود بالقاعدة الجديدة — v160", () => {
  it("توليد فوري لو المكوّنات كاملة، ورسالة عشوائي لو ناقصة", () => {
    assert.ok(html.includes('if (!window.confirm("سيتم توليد باركود عشوائي")) return;'), "مفيش رسالة العشوائي");
    assert.ok(html.includes("var full = !!(code && mfrCode() && els.place.value);"), "مفيش شرط الاكتمال");
  });
});
