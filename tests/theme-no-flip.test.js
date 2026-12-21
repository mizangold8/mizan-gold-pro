"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الثيم مايتقلبش بعد إعادة تنشيط الصفحة", () => {
  it("مصدر واحد للمظهر: window.THEME من اختيار الجهاز", () => {
    assert.ok(html.includes("localStorage.getItem('goldshop_theme_v2') || 'light'"), "الاختيار المحفوظ هو الأساس");
    assert.ok(!/window\.THEME \|\| st\.theme/.test(html), "مفيش مصدر تاني للمظهر");
  });
  it("الثيم بيتطبق فورًا بعد تعريف applyTheme", () => {
    const i = html.indexOf("window.applyTheme = applyTheme;");
    assert.ok(i > 0, "applyTheme مش معرّف");
    const seg = html.slice(i, i + 700);
    assert.ok(/try \{ applyTheme\(\); \}/.test(seg), "لازم تطبيق فوري بعد التعريف");
  });
  it("لما الصفحة ترجع للواجهة (PWA/موبايل) الثيم بيتقرا ويتطبق تاني", () => {
    assert.ok(html.includes("document.addEventListener('visibilitychange'"), "مفيش مراقبة رجوع الصفحة");
    const anchor = html.indexOf("window.applyTheme = applyTheme;");
    assert.ok(anchor > 0, "applyTheme مش معرّف");
    const seg = html.slice(anchor, anchor + 800);
    assert.ok(/goldshop_theme_v2/.test(seg), "لازم قراءة الاختيار المحفوظ عند الرجوع");
    assert.ok(/applyTheme\(\)/.test(seg), "لازم تطبيق الثيم عند الرجوع");
  });
  it("كلاس dark و mz-dark بيتحركوا مع بعض دايمًا", () => {
    const m = html.match(/function force\(\) \{[\s\S]{0,500}?\}/);
    assert.ok(m, "دالة force مش موجودة");
    assert.ok(/classList\.toggle\('dark', dk\)/.test(m[0]) && /classList\.toggle\('mz-dark', dk\)/.test(m[0]), "الكلاسين لازم يتغيروا سوا");
  });
});
