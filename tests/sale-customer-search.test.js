"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("بحث العميل الحر في فاتورة البيع (اسم وهاتف من كشف العملاء)", () => {
  it("قائمتا نتائج العميل موجودتان تحت خانتي الاسم والهاتف", () => {
    assert.ok(html.includes('id="saleCustNameResults"'), "نتائج الاسم ناقصة");
    assert.ok(html.includes('id="saleCustPhoneResults"'), "نتائج الهاتف ناقصة");
  });
  it("العملاء بيتحملوا من جدول customers للمحل الحالي في فتح شاشة البيع", () => {
    assert.ok(html.includes("sale.customers ="), "تخزين كاش العملاء ناقص");
    assert.ok(/from\('customers'\)\.select\('id,name,phone'\)\.eq\('shop_id', APP\.shopId\)/.test(html), "تحميل العملاء بقيد shop_id ناقص");
  });
  it("كل حرف في الاسم أو الهاتف بيعدّل القائمة (oninput للخانتين)", () => {
    assert.ok(/saleCNameEl\.oninput[\s\S]{0,160}saleCustRender\('name'\)/.test(html), "ربط بحث الاسم ناقص");
    assert.ok(/saleCPhoneEl\.oninput[\s\S]{0,160}saleCustRender\('phone'\)/.test(html), "ربط بحث الهاتف ناقص");
  });
  it("البحث بالهاتف بيقارن أرقامًا فقط (تجاهل فواصل/مسافات)", () => {
    const start = html.indexOf("function saleCustMatches(");
    const end = html.indexOf("function saleCustHide(", start);
    assert.ok(start > -1 && end > start, "بلوك saleCustMatches مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("replace(/\\D/g, '')"), "مقارنة أرقام الهاتف ناقصة");
    assert.ok(block.includes("sale.customers"), "البحث لازم يكون في كاش عملاء المحل");
  });
  it("اختيار عميل من أي قائمة بيملأ الخانتين من بياناته", () => {
    const start = html.indexOf("function saleCustPick(");
    const end = html.indexOf("function saleCustClearMarks(", start);
    assert.ok(start > -1 && end > start, "بلوك saleCustPick مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("saleCName") && block.includes("saleCPhone"), "الاختيار لازم يملأ الخانتين");
  });
  it("لو العميل مش موجود: الكتابة الحرة بتكمل والحفظ بيضيفه للكشف بالهاتف (سلوك الحفظ الحالي)", () => {
    assert.ok(/customers'\)\.insert\(\{ shop_id: APP\.shopId, name: name, phone: phone \}\)/.test(html), "إضافة العميل الجديد عند الحفظ ناقصة");
    assert.ok(/customers'\)\.select\('id,name,phone'\)\.eq\('phone', phone\)/.test(html), "البحث عن العميل بالهاتف عند الحفظ ناقص");
  });
});

describe("رسالة نقص بيانات العميل الاحترافية قبل حفظ الفاتورة", () => {
  it("مودال التنبيه موجود بنص الطلب الحرفي", () => {
    assert.ok(html.includes("m.id = 'saleNeedCustModal'"), "saleNeedCustModal مش موجود");
    assert.ok(html.includes("ادخل اسم العميل ورقم هاتفه قبل حفظ الفاتوره"), "نص الرسالة المطلوب ناقص");
  });
  it("الحفظ بيستدعي المودال عند نقص الاسم أو الهاتف بدل الصمت", () => {
    assert.ok(html.includes("saleNeedCustShow(missName, missPhone)"), "استدعاء مودال التنبيه من saleSave ناقص");
  });
  it("الخانات الناقصة بتتميّز بلون أحمر", () => {
    const start = html.indexOf("function saleNeedCustShow(");
    assert.ok(start > -1, "saleNeedCustShow مش موجودة");
    const block = html.slice(start, start + 1400);
    assert.ok(block.includes("#c82346"), "تمييز الخانة الناقصة ناقص");
  });
  it("زرار المودال بيرجع التركيز لخانة العميل الناقصة", () => {
    assert.ok(html.includes("saleNeedCustGo"), "زرار إدخال البيانات ناقص");
    assert.ok(/saleNeedCustGo'\)\.onclick[\s\S]{0,600}\.focus\(\)/.test(html), "التركيز على الخانة الناقصة ناقص");
  });
});

describe("فتح الفاتورة كاملة من صفحة العميل في كشف الحساب", () => {
  it("صفوف الفواتير في كشف العميل قابلة للفتح (data-crminv)", () => {
    assert.ok(html.includes("data-crminv"), "ربط فتح الفاتورة من كشف العميل ناقص");
    assert.ok(html.includes("invId: x.id"), "رقم الفاتورة لازم يتنقل في صف الكشف");
  });
  it("مودال الفاتورة من صفحة العميل بيحمل البنود والدفعات كاملة", () => {
    assert.ok(html.includes("async function crmInvView("), "crmInvView مش موجودة");
    const start = html.indexOf("async function crmInvView(");
    const end = html.indexOf("async function crmRollback(", start);
    assert.ok(start > -1 && end > start, "بلوك crmInvView مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("from('invoice_lines')"), "بنود الفاتورة لازم تتحمل");
    assert.ok(block.includes("from('payments')"), "دفعات الفاتورة لازم تتحمل");
    assert.ok(block.includes("from('invoices')"), "رأس الفاتورة لازم يتحمل");
  });
  it("الفاتورة المفتوحة من صفحة العميل قابلة للطباعة", () => {
    assert.ok(html.includes("function crmInvPrint("), "طباعة فاتورة العميل ناقصة");
  });
});

describe("ظهور الفاتورة في وضع «قطع مباعة» جوه «استعلام عن الفواتير» بعد قبولها", () => {
  it("الحفظ بيتحقق فعليًا إن كل قطعة اتعلمت «مباع» قبل اعتماد الفاتورة", () => {
    const start = html.indexOf("async function saleSave(");
    const end = html.indexOf("var INV_COLS", start);
    assert.ok(start > -1 && end > start, "بلوك saleSave مش كامل");
    const block = html.slice(start, end);
    assert.ok(block.includes("status !== 'sold'"), "التحقق من حالة «مباع» ناقص");
    assert.ok(block.includes("اترجعت الفاتورة كلها"), "التراجع عند فشل تأكيد البيع ناقص");
  });
  it("رقم الفاتورة في وضع «قطع مباعة» قابل للفتح كاملًا ومعاه اسم العميل", () => {
    const start = html.indexOf("async function invSoldList(");
    const hook = html.indexOf("sbody.querySelectorAll('[data-soldinv]')", start);
    assert.ok(start > -1 && hook > start, "بلوك invSoldList مش كامل");
    const block = html.slice(start, hook + 200);
    assert.ok(block.includes("data-soldinv"), "فتح الفاتورة من «قطع مباعة» ناقص");
    assert.ok(block.includes("crmInvView("), "الفتح لازم يروح لمودال الفاتورة الكاملة");
    assert.ok(block.includes("customer_name"), "اسم العميل في «قطع مباعة» ناقص");
  });
  it("وضع «قطع مباعة» مرتب بالأحدث بيعًا فوق", () => {
    const start = html.indexOf("async function invSoldList(");
    const end = html.indexOf("sbody.querySelectorAll('[data-soldinv]')", start);
    const block = html.slice(start, end);
    assert.ok(block.includes("invoice_date"), "الترتيب بتاريخ البيع ناقص");
  });
  it("وضع «قطع مباعة» اتشال من شاشة الاستعلام (طلب عادل 2026-12-21)", () => {
    assert.ok(!html.includes('id="invTabSold"'), "تاب «قطع مباعة» لسه موجود");
    assert.ok(html.includes("function invSetMode("), "دالة تبديل الوضع ناقصة");
    assert.ok(!html.includes("soldNavBtn"), "زرار المباع القديم لسه موجود");
    assert.ok(!html.includes("addSoldEntry"), "addSoldEntry لسه موجودة");
    assert.ok(!html.includes("'استعلام عن الفواتير', 'المباع'"), "المباع لسه في NAV_GROUPS");
  });
});
