"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const GM = require("../gold-math.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

function sliceBetween(a, b) {
  const i = html.indexOf(a);
  assert.ok(i > -1, "مش لاقي: " + a);
  const j = html.indexOf(b, i);
  assert.ok(j > i, "مش لاقي نهاية: " + b);
  return html.slice(i, j);
}

describe("تبويب الأبونيه بيفتح قايمة الجهات زي العملاء — v251", () => {
  it("مدخل الأبونيه في التبويب بيفتح القايمة مش شاشة الاستلام على طول", () => {
    const part = sliceBetween("function addPartyEntries() {", "function addCustomersEntry()");
    assert.ok(part.includes("vpPartiesOpen()"), "مدخل الأبونيه مش بيفتح قايمة الجهات");
    assert.ok(!part.includes("vchOpen()"), "مدخل الأبونيه لسه بيفتح الاستلام على طول من غير اختيار جهة");
    assert.ok(html.includes("window.vpPartiesOpen = vpPartiesOpen;"), "فتح القايمة مش متعرّض");
  });
  it("شاشة القايمة فيها بحث بالاسم أو الكود ونموذج إضافة جهة جديدة", () => {
    const part = sliceBetween("function vpListModal() {", "function vpListSay(t, ok)");
    assert.ok(part.includes('id="vpSearch"'), "خانة البحث ناقصة");
    assert.ok(part.includes("ابحث بالاسم أو الكود"), "نص البحث ناقص");
    assert.ok(part.includes('id="vpNewName"') && part.includes('id="vpNewCode"'), "نموذج إضافة جهة ناقص");
    assert.ok(part.includes("عدد الاستلامات"), "عمود عدد الاستلامات ناقص");
    assert.ok(part.includes("إجمالي المستلم (جم مكافئ 21)"), "عمود إجمالي المستلم ناقص");
  });
  it("القايمة بتحمّل الجهات من جدولها مرتبة بالكود، ومجموع المستلم بالميلي مكافئ 21", () => {
    const part = sliceBetween("async function vpPartiesOpen() {", "window.vpPartiesOpen = vpPartiesOpen;");
    assert.ok(part.includes("SB.from('voucher_parties')"), "القايمة مش بتحمّل من جدول الجهات");
    assert.ok(part.includes(".eq('shop_id', APP.shopId).order('code')"), "الجهات مش مفلترة بالمحل ومرتبة بالكود");
    assert.ok(part.includes("SB.from('customer_vouchers')"), "القايمة ما بتحسبش الاستلامات");
    assert.ok(part.includes("GoldMath.weightTo21Mils(GoldMath.gramsToMils(x.total_weight_18), 18)"), "تحويل عيار 18 لمكافئ 21 ناقص");
    assert.ok(part.includes("GoldMath.weightTo21Mils(GoldMath.gramsToMils(x.total_weight_24), 24)"), "تحويل عيار 24 لمكافئ 21 ناقص");
    assert.ok(part.includes("GoldMath.gramsToMils(x.total_weight_21)"), "عيار 21 مش داخل بالميلي");
  });
  it("قاعدة حساب القايمة بالميلي: 20 جم 18 + 10 جم 21 = 27.143 جم مكافئ 21", () => {
    const mils21 = GM.weightTo21Mils(GM.gramsToMils("20"), 18) + GM.gramsToMils("10");
    assert.equal(mils21, 27143);
    assert.equal(GM.milsToGramsString(mils21), "27.143");
  });
  it("الدوس على اسم جهة في القايمة بيفتح صفحة الجهة نفسها", () => {
    const part = sliceBetween("function vpPartiesRender(q) {", "async function vpPartiesOpen() {");
    assert.ok(part.includes("data-vprow"), "صفوف القايمة مش قابلة للدوس");
    assert.ok(part.includes("title=\"افتح صفحة الجهة\""), "تلميح فتح صفحة الجهة ناقص");
    assert.ok(part.includes("vpPage(p)"), "الدوس على الاسم مش بيفتح صفحة الجهة");
  });
  it("كتلة القايمة وصفحة الجهة في النطاق الرئيسي مش جوه دالة الإعدادات — التبويب يشتغل من غير فتح الإعدادات", () => {
    const part = sliceBetween("async function custOpenStatement(id) {", "function addPartyEntries()");
    assert.ok(part.includes("async function vpPartiesOpen() {"), "دالة القايمة مش في النطاق الرئيسي");
    assert.ok(part.includes("async function vpPage(p) {"), "صفحة الجهة مش في النطاق الرئيسي");
    assert.ok(part.includes("function vpListModal() {"), "مودال القايمة مش في النطاق الرئيسي");
    const st = html.indexOf("function settingsModal() {");
    assert.ok(html.indexOf("async function vpPage(p) {") < st, "صفحة الجهة لسه جوه دالة الإعدادات");
  });
  it("إضافة جهة من القايمة بتحترم الكود الرقمين وتفرد الكود، وبتحدّث قايمة الإعدادات", () => {
    const part = sliceBetween("async function vpPartiesAdd() {", "async function vpPage(p) {");
    assert.ok(part.includes("الكود لازم رقمين"), "قاعدة الكود الرقمين ناقصة");
    assert.ok(part.includes("الكود ده مستخدم بالفعل"), "فحص تفرد الكود ناقص");
    assert.ok(part.includes("SB.from('voucher_parties').insert"), "حفظ الجهة الجديدة ناقص");
    assert.ok(part.includes("__vpReload"), "تحديث قايمة الإعدادات بعد الإضافة ناقص");
  });
});

describe("صفحة الجهة من القايمة فيها التلات اختيارات — v251", () => {
  it("صفحة الجهة فيها كشف حساب وسداد وحركات واستلام مصوغات", () => {
    const part = sliceBetween("async function vpPage(p) {", "m.querySelector('#vpPgClose')");
    assert.ok(part.includes("كشف حساب"), "تاب كشف الحساب ناقص");
    assert.ok(part.includes("سداد وحركات"), "تاب السداد ناقص");
    assert.ok(part.includes("استلام مصوغات"), "زرار استلام المصوغات ناقص");
  });
  it("زرار استلام المصوغات بيفتح شاشة الاستلام على الجهة المختارة بالكود", () => {
    assert.ok(html.includes("m.querySelector('#vpPgRecv').onclick = function () { vchOpen(p); };"), "استلام المصوغات مش مربوط بالجهة المختارة");
  });
});
