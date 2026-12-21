"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الدفع الافتراضي في فاتورة البيع: مبلغ الفاتورة في خانة الدفع النقدي", () => {
  it("التعبئة التلقائية موجودة بعلم حالة salePaidAuto", () => {
    assert.ok(html.includes("var salePaidAuto = true;"), "salePaidAuto مش معرّف");
    assert.ok(html.includes("function salePaidSync("), "salePaidSync مش موجودة");
  });
  it("الدفع النقدي الافتراضي = إجمالي الفاتورة ناقص الدفعات الإضافية (بالقروش)", () => {
    const start = html.indexOf("function salePaidSync(");
    const end = html.indexOf("function saleDueUpdate(", start);
    assert.ok(start > -1 && end > start, "بلوك salePaidSync مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("totC - extrasC"), "النقدي الافتراضي لازم = الإجمالي - الإضافي");
    assert.ok(block.includes("salePaid"), "salePaidSync لازم تكتب في خانة الدفع النقدي");
  });
  it("التعبئة التلقائية بتشتغل مع إعادة رسم الفاتورة (saleRender)", () => {
    assert.ok(/saleRender\(\)[\s\S]{0,4000}salePaidSync\(totC\)/.test(html) || html.includes("salePaidSync(totC);"), "ربط salePaidSync مع saleRender ناقص");
  });
  it("أي تعديل يدوي في الدفع النقدي بيوقف التعبئة التلقائية", () => {
    assert.ok(/salePaid'\)\.addEventListener\('input'[\s\S]{0,200}salePaidAuto = false/.test(html), "إيقاف التعبئة التلقائية عند التعديل اليدوي ناقص");
  });
  it("إضافة دفع متعدد متاحة: الدفعات الإضافية بتتخصم من النقدي الافتراضي تلقائيًا ما دام لم يُعدّل يدويًا", () => {
    assert.ok(html.includes("function saleExtrasCents("), "saleExtrasCents مش موجودة");
    assert.ok(/saleExtraPays'\)\.addEventListener\('input'/.test(html), "ربط مدخلات الدفعات الإضافية ناقص");
  });
  it("بعد حفظ فاتورة ناجحة التعبئة التلقائية بترجع للفاتورة اللي بعدها", () => {
    assert.ok(/salePaid'\)\.value = ''[\s\S]{0,200}salePaidAuto = true/.test(html), "إعادة تفعيل التعبئة التلقائية بعد الحفظ ناقصة");
  });
  it("خانة الدفع النقدي مكتوب عليها «الدفع النقدي»", () => {
    assert.ok(html.includes('placeholder="الدفع النقدي"'), "تسمية خانة الدفع النقدي ناقصة");
  });
});

describe("خط المتبقي على العميل أثناء البيع", () => {
  it("عنصر saleDueLine موجود في شاشة البيع", () => {
    assert.ok(html.includes('id="saleDueLine"'), "saleDueLine مش موجود");
    assert.ok(html.includes("function saleDueUpdate("), "saleDueUpdate مش موجودة");
  });
  it("بيوري المتبقي/المدفوعة بالكامل/تجاوز المدفوع للإجمالي", () => {
    assert.ok(/money\(dueC \/ 100\) \+ ' ج\.م'/.test(html), "سطر المبلغ المتبقي ناقص (بعد شيل كلمة «المتبقي»)");
    assert.ok(html.includes("الفاتورة مدفوعة بالكامل"), "رسالة السداد الكامل ناقصة");
    assert.ok(html.includes("المدفوع أكبر من الإجمالي"), "رسالة تجاوز المدفوع ناقصة");
  });
  it("حارس الحفظ لسه بيمنع المدفوع الأكبر من الإجمالي قبل أي حفظ", () => {
    assert.ok(html.includes("__paidInC > __totC"), "حارس تجاوز المدفوع ناقص");
  });
});
