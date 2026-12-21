"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function seg(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > -1, "لازم نلاقي بداية المقطع: " + from);
  const b = to ? html.indexOf(to, a + from.length) : -1;
  assert.ok(!to || b > a, "لازم نلاقي نهاية المقطع: " + to);
  return html.slice(a, to ? b : undefined);
}

describe("شاشة الفواتير: بحث حر برقم الفاتورة بيستدعيها من قاعدة البيانات", () => {
  it("فيه خانة بحث حر (invSearch) في مودال الفواتير مربوطة حية بالكتابة", () => {
    assert.ok(html.includes('id="invSearch"'), "خانة بحث الفواتير لازم تكون موجودة");
    const m = seg("function invModal()", "async function invOpen()");
    assert.ok(m.includes("invSearch"), "خانة البحث لازم تتعمل جوه invModal");
    assert.ok(/getElementById\('invSearch'\)\.onclick|invSearchClear/.test(m) || m.includes("oninput"), "زر/حدث مسح البحث لازم يكون مربوط");
    assert.ok(/addEventListener\('input'|oninput\s*=/.test(m), "البحث لازم يشتغل حيًا مع الكتابة");
  });
  it("invList بتاخد استعلام وتبحث في السيرفر برقم الفاتورة واسم العميل/تليفونه", () => {
    const s = seg("async function invList(", "async function invView(");
    assert.ok(s.includes("ilike('number', like)"), "البحث لازم يضرب السيرفر برقم الفاتورة مش يفلتر المعروض بس");
    assert.ok(s.includes("name.ilike."), "البحث باسم العميل لازم يكون موجود");
    assert.ok(s.includes("phone.ilike."), "البحث بتليفون العميل لازم يكون موجود");
  });
  it("أرقام البحث العربية المشرقية بتتطبع لإنجليزية قبل ما تتبعت للسيرفر", () => {
    const s = seg("async function invList(", "async function invView(");
    assert.ok(s.includes("enDigits("), "invList لازم تطبع الأرقام المشرقية بـ enDigits");
  });
  it("من غير بحث الشاشة بترجع لكل الفواتير على صفحات (مفيش حد أقصى)، والرجوع من عرض الفاتورة بيصفر البحث", () => {
    assert.ok(html.includes("async function loadAll("), "لازم محمّل على صفحات loadAll");
    assert.ok(html.includes("order('invoice_date', { ascending: false })") && !html.includes("order('invoice_date', { ascending: false }).limit(200)"), "قايمة الفواتير الافتراضية لازم تتحمل كلها على صفحات مش تتقفل على ٢٠٠");
    const v = seg("async function invView(", "function invPrint(");
    assert.ok(v.includes("invList('')") || v.includes('invList("")') || v.includes("invRefresh()"), "الرجوع للقائمة لازم ينادي invList('') أو invRefresh()");
  });
});

describe("البحث الحر الشامل: رقم الفاتورة بيتلاقى وبيتفتح", () => {
  it("fsRun بيطبع الأرقام العربية قبل البحث في الفواتير", () => {
    const s = seg("async function fsRun(", "function fsOpen()");
    assert.ok(s.includes("enDigits("), "fsRun لازم تطبع أرقام الاستعلام بـ enDigits");
  });
  it("صف نتيجة الفاتورة قابل للضغط وبيفتح الفاتورة كاملة (data-invopen ← invView)", () => {
    assert.ok(html.includes("data-invopen"), "صف الفاتورة لازم يحمل data-invopen");
    assert.ok(html.includes("getAttribute('data-invopen')"), "لازم هاندلر يقرأ رقم/معرف الفاتورة من الصف");
    assert.ok(/data-invopen[\s\S]{0,500}invView\(/.test(html), "الضغط على نتيجة الفاتورة لازم يفتحها بـ invView");
  });
  it("enDigits بتحول المشرقي لمعادلته الإنجليزية صح (123.45)", () => {
    const a = html.indexOf("function enDigits(");
    const b = html.indexOf("function salePaidSync", a);
    assert.ok(a > -1 && b > a, "لازم نلاقي دالة enDigits");
    const enDigits = eval(html.slice(a, b) + "\nenDigits;");
    assert.equal(enDigits("١٢٣٫٤٥"), "123.45");
    assert.equal(enDigits("INV-١٢٣٤"), "INV-1234");
    assert.equal(enDigits("123.45"), "123.45");
    assert.equal(enDigits("۱۲۳"), "123");
  });
});

describe("عرض مربعات الكتابة ثابت ومتناسب مع البيانات (مش بيتمدد مع الشاشة)", () => {
  it("الخانات النصية (بما فيها من غير type صريح) عرضها ثابت 300px", () => {
    assert.ok(/input\[type=text\][^{]*\{[^}]*width:300px!important/.test(html), "خانات النص لازم عرض ثابت 300px");
    assert.ok(html.includes("input:not([type])"), "الخانات من غير type صريح لازم تشملها القاعدة برضه");
  });
  it("الأرقام والتاريخ عرض ثابت 180px، والقوائم 280px، والملاحظات 500px", () => {
    assert.ok(/input\[type=number\]\{width:180px!important/.test(html), "خانات الأرقام لازم عرض ثابت 180px");
    assert.ok(/input\[type=date\]\{width:180px!important/.test(html), "خانات التاريخ لازم عرض ثابت 180px");
    assert.ok(/select\{width:280px!important/.test(html), "القوائم لازم عرض ثابت 280px");
    assert.ok(/textarea\{width:500px!important/.test(html), "الملاحظات لازم عرض ثابت 500px");
  });
  it("الخانة الثابتة ما بتكسرش الحاويات الضيقة على الشاشات الصغيرة (max-width:100%)", () => {
    assert.ok(/width:300px!important;max-width:100%/.test(html), "العرض الثابت لازم معاه max-width:100% للأمان على الضيق");
  });
  it("خانات البحث الكبيرة لها عرض ثابت مخصوص أوسع (fsQuery و saleItemSearch و invSearch و saleBarcode)", () => {
    assert.ok(/#fsQuery\{width:560px!important/.test(html), "بحث الشامل عرضه الثابت 560px");
    assert.ok(/#saleItemSearch\{width:520px!important/.test(html), "بحث صنف البيع عرضه الثابت 520px");
    assert.ok(/#invSearch\{width:440px!important/.test(html), "بحث الفواتير عرضه الثابت 440px");
    assert.ok(/#saleBarcode\{width:240px!important/.test(html), "باركود البيع عرضه الثابت 240px");
  });
  it("خانات الجداول مستثناة من العروض الثابتة العامة (تفضل بعرض خلاياها)", () => {
    assert.ok(/\.dm-table input,\.dm-table select\{width:100%!important/.test(html), "خانات جدول الألماس لازم تفضل بعرض الخلية");
    assert.ok(/\.sale-inv-table input\.making-input\{width:118px!important/.test(html), "خانة مصنعية البند لازم تفضل 118px");
    assert.ok(/\.sale-inv-table input\.lineprice-input\{width:110px!important/.test(html), "خانة سعر البند لازم تفضل 110px");
  });
});
