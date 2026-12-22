"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const GM = require("../gold-math.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

function seg(a, b) {
  const i = html.indexOf(a);
  assert.ok(i > -1, "مش لاقي: " + a);
  const j = html.indexOf(b, i);
  assert.ok(j > i, "مش لاقي نهاية: " + b);
  return html.slice(i, j);
}

describe("التحقق بعد التفريغ Fail-Closed — v252", () => {
  it("أي خطأ في استعلامات التحقق بيوقف المسح المحلي فورًا", () => {
    const s = seg("var resetBtn = document.getElementById('setResetData');", "document.getElementById('setSave').onclick");
    assert.ok(s.includes("verifyErrs.push"), "أخطاء التحقق مش بتتجمع");
    assert.ok(s.includes("if (verifyErrs.length)"), "مفيش وقفة على أخطاء التحقق");
    assert.ok(!s.includes("catch (eV) {}"), "لسه فيه ابتلاع صامت لخطأ التحقق");
    const guardIdx = s.indexOf("if (verifyErrs.length)");
    const wipeIdx = s.indexOf("var keys = [];");
    assert.ok(guardIdx > -1 && wipeIdx > guardIdx, "حارس التحقق لازم يكون قبل مسح المحلي");
    assert.ok((s.match(/لم تُمسح البيانات المحلية/g) || []).length >= 2, "رسالة سلامة المحلي لازم تظهر في فرعي التحقق والبواقي");
  });
});

describe("حارس أسعار الشراء أقل من البيع بالقروش في كل المسارات — v252", () => {
  it("الحالة المستحيلة المقاسة: شراء فضة 6,131.36 وبيع 74.00 بتنرفض بالقروش", () => {
    const buyC = GM.egpToCentsExact(6131.36);
    const sellC = GM.egpToCentsExact(74.0);
    assert.equal(buyC, 613136);
    assert.equal(sellC, 7400);
    assert.ok(buyC >= sellC, "الحارس لازم يرفض الحالة دي");
  });
  it("approvePriceRows فيها الحارس المركزي قبل أي حذف أو إضافة", () => {
    const s = seg("async function approvePriceRows(rows) {", "window.approvePriceRows = approvePriceRows;");
    assert.ok(s.includes("gBuyC > 0 && gSellC > 0 && gBuyC >= gSellC"), "الحارس المركزي ناقص");
    assert.ok(s.indexOf("gBuyC >= gSellC") < s.indexOf("SB.from('gold_prices').delete()"), "الحارس لازم يكون قبل مسح المعتمد القديم");
    assert.ok(s.includes("سعر الشراء لازم يكون أقل من سعر البيع"), "رسالة الرفض ناقصة");
  });
  it("الشاشات التلاتة (فضة 999 وفضة العيارات وذهب 21) بتحقق قبل الحفظ", () => {
    const sv = seg("async function gpSilverSave() {", "async function gpSilverLog() {");
    assert.ok(sv.includes("b999C >= s999C"), "فضة 999 من غير تحقق");
    const sv2 = seg("async function silverSave() {", "function addSilverEntry() {");
    assert.ok(sv2.includes("buyC5 >= sellC5"), "فضة العيارات من غير تحقق بالقروش");
    const gp = seg("async function gpSave() {", "async function gpFetchIsagha() {");
    assert.ok(gp.includes("buy21C >= sell21C"), "ذهب 21 من غير تحقق");
  });
});

describe("قيد الجرد الافتتاحي متوازن في الاتجاهين ورسالة صادقة — v252", () => {
  it("الأرصدة الدائنة للعملاء بتتاخد، والتجار نقدية وذهب على سطرين", () => {
    const s = seg("async function osDoClose() {", "function addOpeningEntry() {");
    assert.ok(s.includes("-arTotalC / 100"), "مفيش سطر دائن للعملاء");
    assert.ok(s.includes("أرصدة افتتاحية للتجار (نقدية)"), "سطر نقدية التجار ناقص");
    assert.ok(s.includes("أرصدة افتتاحية للتجار (ذهب وكسر)"), "سطر ذهب التجار ناقص");
    assert.ok(s.includes("convertGrams21ToCashCents"), "قيمة دهب التجار مش بالقروش الصحيحة");
    assert.ok(s.includes("jl(trAcct, trGoldValC / 100, 0, 21,"), "سطر الدهب لازم بكمية عيار 21");
  });
  it("الموازنة بالقروش في الاتجاهين ومفيش شرط إجمالي مدين بس", () => {
    const s = seg("async function osDoClose() {", "function addOpeningEntry() {");
    assert.ok(s.includes("var plugC = totalDC - totalCC;"), "حساب الفرق بالقروش ناقص");
    assert.ok(s.includes("else if (plugC < 0)"), "الفرق الدائن مش بيتحط مدينة");
    assert.ok(!s.includes("if (totalD > 0)"), "الشرط القديم (مدين بس) لسه موجود");
    assert.ok(s.includes("مفيش قيد افتتاحي: كل الأرصدة صفر"), "رسالة غياب القيد الصادقة ناقصة");
  });
  it("قيمة دهب التجار بالقروش: 17.143 جم × 5,810.00 = 99,600.83 جنيه", () => {
    assert.equal(GM.convertGrams21ToCashCents(17143, 581000), 9960083);
  });
});

describe("الفاتورة المرتجعة بره إجمالي البيع ومتوسمة مرتجعة — v252", () => {
  it("قايمة الفواتير بتستبعد المرتجعة من الجمع وبتوسمها", () => {
    const s = seg("الفواتير الملغاة بتختفي من القايمة والجمع", "async function invView(id) {");
    assert.ok(s.includes("__invReturned"), "عدّاد المرتجعات ناقص");
    assert.ok(s.includes("مرتجعة مش داخلة في الجمع"), "تنبيه الاستبعاد ناقص");
    assert.ok(s.includes("=== 'returned'") && s.includes("مرتجعة</span>"), "وسم مرتجعة ناقص في القايمة");
  });
  it("عرض الفاتورة والتقارير بيعاملوا المرتجعة صح", () => {
    assert.ok(html.includes("=== 'returned' ? 'مرتجعة'"), "وسم مرتجعة ناقص في عرض الفاتورة");
    const s = seg("async function repRun() {", "/* ---------- الإعدادات ---------- */");
    assert.ok(s.includes("var actRows = rows.filter"), "كروت التقارير لازم تبنى على النشطة بس");
    assert.ok(s.includes("actRows.reduce"), "مجاميع التقارير لسه من كل الصفوف");
  });
  it("متحقق من حالة المقاس: إجمالي 35,460 ومدفوع صفر يعني متبقي 35,460 مش صفر", () => {
    const effC = Math.max(0, GM.egpToCentsExact(35460) - GM.egpToCentsExact(0));
    assert.equal(effC, 3546000);
    assert.ok(html.includes("Math.max(0, tC - pC)"), "المتبقي الفعلي في المطابقة مش محسوب كده");
  });
});

describe("المطابقة على نفس الأساس للطرفين — v252", () => {
  it("أي فشل تحميل مستندات بيوقف الشاشة برسالة بدل أرقام ناقصة", () => {
    const s = seg("async function recLoad() {", "function addRecEntry() {");
    assert.ok(s.includes("docErrs"), "فحص أخطاء التحميل ناقص");
    assert.ok(s.includes("فشل تحميل مستندات المطابقة"), "رسالة الفشل الصريحة ناقصة");
  });
  it("العملاء ضد المتبقي الفعلي للنشطة بس (ملغاة ومرتجعة وملغية القيد بره)", () => {
    const s = seg("async function recLoad() {", "function addRecEntry() {");
    assert.ok(s.includes("canceledSale"), "استثناء قيود البيع الملغاة ناقص");
    assert.ok(s.includes("function effDueCents(x)"), "حساب المتبقي الفعلي ناقص");
    assert.ok(s.includes("docsArC / 100"), "صف العملاء مش مبني على المتبقي الفعلي");
    assert.ok(s.includes("effDueCents"), "المتبقي المخزن due لسه مستخدم في المقارنة");
  });
  it("الذهب شامل المستلم من الأبونيه ولم يُسكَّن بعد بالميلي", () => {
    const s = seg("async function recLoad() {", "function addRecEntry() {");
    assert.ok(s.includes("customer_vouchers"), "سندات الأبونيه مش داخلة في المقارنة");
    assert.ok(s.includes("stockedMils"), "القطع المسكّنة مش محسوبة");
    assert.ok(s.includes("unstockedG"), "المستلم غير المسكّن مش محسوب");
    assert.ok(s.includes("ولم يُسكَّن بعد"), "توضيح المستلم غير المسكّن ناقص");
    assert.equal(GM.gramsToMils("52.3"), 52300);
  });
  it("التجار سطران منفصلان: نقدية وذهب وكسر مكافئ 21", () => {
    const s = seg("async function recLoad() {", "function addRecEntry() {");
    assert.ok(s.includes("التجار (نقدية)'"), "سطر نقدية التجار ناقص");
    assert.ok(s.includes("التجار (ذهب وكسر"), "سطر ذهب التجار ناقص");
    assert.ok(!s.includes("التجار (نقدية فقط)"), "المقارنة القديمة (نقدية بس ضد مجمع) لسه موجودة");
    assert.ok(s.includes("weightTo21Mils(qqM, kkEq)"), "تحويل كمية التجار لمكافئ 21 ناقص");
    assert.equal(GM.weightTo21Mils(20000, 18), 17143);
  });
});

describe("رصيد التحويل ظاهر كامل تحت القايمة — v252", () => {
  it("تحت كل قايمة تحويل سطر رصيد مستقل بيتحدث مع الاختيار", () => {
    assert.ok(html.includes('id="xferFromBal"') && html.includes('id="xferToBal"'), "أسطر الرصيد ناقصة");
    assert.ok(html.includes("function treXferSync()"), "دالة مزامنة الرصيد ناقصة");
    assert.ok(html.includes("onchange = treXferSync"), "الرصيد مش مربوط بتغيير الاختيار");
    assert.ok(html.includes("'الرصيد: '"), "نص الرصيد الكامل ناقص");
  });
});
