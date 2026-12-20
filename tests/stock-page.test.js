"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
function count(re) { return (html.match(re) || []).length; }

describe("شاشة الأصناف والمخزن مستقلة عن شاشة الفواتير (منع رجوع عيب تداخل الدوال)", () => {
  it("تعريف واحد فقط invOpen — بتاعة الفواتير", () => {
    assert.equal(count(/async function invOpen\(/g), 1);
  });
  it("تعريف واحد فقط invModal — بتاعة الفواتير", () => {
    assert.equal(count(/function invModal\(/g), 1);
  });
  it("المخزن له stockOpen وstockModal بمعرفات stk* خاصة بيه", () => {
    assert.ok(/async function stockOpen\(/.test(html), "stockOpen مش موجودة");
    assert.ok(/function stockModal\(/.test(html), "stockModal مش موجودة");
    assert.ok(html.includes('id="stkBody"'), "stkBody مش موجود");
    assert.ok(html.includes("getElementById('stkModal')"), "stkModal id مش مستخدم");
  });
  it("زرار الأصناف والمخزن مربوط بـ stockOpen عبر window.invStockOpen", () => {
    assert.ok(html.includes("window.invStockOpen = stockOpen;"), "الربط ناقص");
    const start = html.indexOf("async function stockOpen(");
    const end = html.indexOf("window.invStockOpen = stockOpen;");
    assert.ok(start > -1 && end > start, "بلوك stockOpen مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("SB.from('inventory_items')"), "stockOpen لازم تجيب من inventory_items");
    assert.ok(!block.includes("SB.from('invoices')"), "stockOpen مينفعش تجيب فواتير");
  });
  it("invBody (جسم الفواتير) معرّف مرة واحدة بس في شاشة الفواتير", () => {
    assert.equal(count(/id="invBody"/g), 1);
  });
  it("شاشة المخزن لا تنشئ نموذج إدخال مكرر والتحويل يرجع للشاشة الأساسية", () => {
    assert.ok(!html.includes('id="stkAdd"'), "لازم مايبقاش فيه زر يفتح نموذج إدخال مكرر");
    assert.ok(!html.includes("window.openItemModal"), "لازم مايبقاش فيه نموذج إدخال منبثق");
    assert.ok(html.includes('data-stkconvert="'), "زر تحويل الكسر للفاترينة لازم يفضل ظاهرًا");
    const start = html.indexOf("function focusItemEntryScreen()");
    const end = html.indexOf("function stockModal()", start);
    assert.ok(start > -1 && end > start, "مسار التحويل للشاشة الأساسية ناقص");
    const block = html.slice(start, end);
    assert.ok(block.includes("window.closePage"), "الرجوع من شاشة المخزن لازم يفتح المحتوى الأساسي");
    assert.ok(block.includes("form.scrollIntoView"), "زر التحويل لازم ينقل المستخدم إلى نموذج الإدخال الأساسي");
  });
  it("صورة الصنف محلية على الجهاز (localStorage) من غير رفع سحابي", () => {
    assert.ok(html.includes("goldshop_photo_"), "مفتاح الصورة المحلية مش موجود");
    assert.ok(html.includes("savePhotoLocal"), "حفظ الصورة محليًا مش موجود");
    assert.ok(!html.includes("kind: 'item_image'"), "الصورة لسه بتترفع للسحابة");
    assert.ok(!html.includes("createSignedUrl"), "العرض لسه بروابط سحابية موقعة");
  });
  it("مستندات الشراء والحركات محلية في IndexedDB على الجهاز", () => {
    assert.ok(html.includes("mizan-local-docs"), "مخزن المستندات المحلي مش موجود");
    assert.ok(!html.includes("storage.from('docs')"), "الملفات لسه بتترفع لتخزين Supabase");
  });
  it("فولدر ميزان جولد على قرص المستخدم: صور + مستندات في مكان يختاره المستخدم", () => {
    assert.ok(html.includes("showDirectoryPicker"), "اختيار مجلد الحفظ (File System Access) مش موجود");
    assert.ok(html.includes("ميزان جولد"), "اسم الفولد ميزان جولد مش موجود");
    assert.ok(html.includes("getDirectoryHandle('صور'"), "فولدر الصور مش موجود");
    assert.ok(html.includes("getDirectoryHandle('مستندات'"), "فولدر المستندات مش موجود");
    assert.ok(html.includes('id="mzDirBtn"') && html.includes('id="stkDir"'), "زرار اختيار مجلد الحفظ مش موجود في الأماكن المتوقعة");
    assert.ok(html.includes("mzSavePhotoFile"), "حفظ صورة الملف داخل فولدر الصور مش موجود");
  });
  it("لو ما اختارش مكان بتطلع له رسالة تنبيه اختار مكان حفظ الصور والمستندات", () => {
    assert.ok(html.includes("mzWarnNoFolder"), "دالة رسالة التنبيه مش موجودة");
    assert.ok(html.includes("لسه ما اخترتش مكان حفظ الصور والمستندات على جهازك"), "نص رسالة التنبيه مش موجود");
    assert.ok(html.includes('id="mzWarnPick"'), "زرار اختيار مكان الحفظ في التنبيه مش موجود");
    assert.ok(html.includes("app:ready"), "التنبيه مش مربوط بفتح البرنامج");
  });
});

describe("بنود المالك المنفذة: عرض كامل + تحييد CSV", () => {
  it("شاشات القوائم بعرض الشاشة (مفيش سقف px على حاويات النوافذ)", () => {
    for (const px of ["820px", "980px", "900px", "1240px"]) {
      assert.ok(!html.includes("width:100%;max-width:" + px), "لسه سقف " + px + " موجود");
    }
    assert.ok(html.includes("max-width:calc(100vw - 16px)"), "العرض الكامل مش مطبق");
  });
  it("تصدير CSV بيحيّد خلايا المعادلات (= + - @)", () => {
    assert.ok(html.includes("تحييد حقن المعادلات"), "تحييد CSV مش موجود في csvCell");
  });
});
