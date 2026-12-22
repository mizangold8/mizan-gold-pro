"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const GM = require("../gold-math.js");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

describe("تحويل النقدية لجرامات والعكس بسعر يدوي — ميلي وقروش صحيحة", () => {
  it("مثال المالك: 20000 ميلي عيار 18 = 17143 ميلي مكافئ 21 (20000×18÷21)", () => {
    assert.equal(GM.weightTo21Mils(20000, 18), 17143);
    assert.equal(GM.weightFrom21Mils(17143, 18), 20000);
  });
  it("تحويل نقدية زايدة لجرام 21 بسعر يدوي: 10000 قروش ÷ 5000 قروش/جم = 2000 ميلي", () => {
    assert.equal(GM.convertCashToGrams21Mils(10000, 5000), 2000);
    assert.equal(GM.convertCashToGrams21Mils(10001, 5000), 2000);
    assert.equal(GM.convertCashToGrams21Mils(10000, 0), 0);
  });
  it("تحويل جرام 21 زايد لنقدية بسعر يدوي: 17143 ميلي × 5810.00÷... بالضبط", () => {
    // 17.143 جم × 5810 ج/جم = 99600.73 ج -> 9960073 قروش (نصف لأعلى مرة واحدة)
    assert.equal(GM.convertGrams21ToCashCents(17143, 581000), 9960083);
    assert.equal(GM.convertGrams21ToCashCents(0, 581000), 0);
  });
});

describe("تقسيم حركة على حساب الجهة بين النقدية والجرام (partyMoveSplit)", () => {
  it("سداد نقدي أقل من رصيد النقدية: كله على النقدية من غير تحويل", () => {
    const s = GM.partyMoveSplit({ grams21Mils: 17143, cashCents: 60000 }, { kind: "cash_out", cashCents: 40000, priceCentsPerGram21: 0 });
    assert.equal(s.convGrams21Mils, 0);
    assert.equal(s.convCashCents, 0);
  });
  it("سداد نقدي أكتر من النقدية: الزيادة بتتسوى من رصيد الجرام بسعر يدوي", () => {
    // رصيد نقدية 600.00، دفع 700.00، سعر 21 يدوي 50.00/جم
    // الزيادة 100.00 = 2000 ميلي 21، وقيمتها المحسوبة 100.00 بالضبط
    const s = GM.partyMoveSplit({ grams21Mils: 17143, cashCents: 60000 }, { kind: "cash_out", cashCents: 70000, priceCentsPerGram21: 5000 });
    assert.equal(s.convGrams21Mils, 2000);
    assert.equal(s.convCashCents, 10000);
  });
  it("لو رصيد الجرام كمان مش كافي، الباقي بيفضل مديونية نقدية علينا له (سالب)", () => {
    const s = GM.partyMoveSplit({ grams21Mils: 1000, cashCents: 0 }, { kind: "cash_out", cashCents: 100000, priceCentsPerGram21: 5000 });
    // كل رصيد الجرام (1 جم) بيتسوى = 5000 قروش، والباقي 95000 قروش نقدية سالبة بعد الرصيد
    assert.equal(s.convGrams21Mils, 1000);
    assert.equal(s.convCashCents, 5000);
  });
  it("أخذ دهب أقل من رصيد الجرام: كله من الجرام", () => {
    const s = GM.partyMoveSplit({ grams21Mils: 17143, cashCents: 60000 }, { kind: "gold_take", weight21Mils: 10000, priceCentsPerGram21: 0 });
    assert.equal(s.convGrams21Mils, 10000);
    assert.equal(s.convCashCents, 0);
  });
  it("أخذ دهب أكتر من رصيد الجرام: الزيادة بتبقى مديونية نقدية بسعر يدوي", () => {
    // رصيد جرام 98.57...؟ هنا: رصيد 1 جم21، أخذ 3 جم21، سعر 50/جم -> زيادة 2 جم = 100.00 مديونية نقدية
    const s = GM.partyMoveSplit({ grams21Mils: 1000, cashCents: 20000 }, { kind: "gold_take", weight21Mils: 3000, priceCentsPerGram21: 5000 });
    assert.equal(s.convGrams21Mils, 1000);
    assert.equal(s.convCashCents, 10000);
  });
  it("رد دهب: كله بيروح لرصيد الجرام", () => {
    const s = GM.partyMoveSplit({ grams21Mils: -5000, cashCents: -1000 }, { kind: "gold_in", weight21Mils: 3000, priceCentsPerGram21: 5000 });
    assert.equal(s.convGrams21Mils, 3000);
    assert.equal(s.convCashCents, 0);
  });
  it("دفع الجهة نقدية: لو فوق مديونيته النقدية، الزيادة بتسوي مديونية الجرام", () => {
    // عليه نقدية 100.00 وجرام 21 سالب -4000 ميلي، دفع 150.00 بسعر 50/جم
    // الزيادة 50.00 = 1000 ميلي جرام بتقلل مديونية الجرام
    const s = GM.partyMoveSplit({ grams21Mils: -4000, cashCents: -10000 }, { kind: "cash_in", cashCents: 15000, priceCentsPerGram21: 5000 });
    assert.equal(s.convGrams21Mils, 1000);
    assert.equal(s.convCashCents, 5000);
  });
});

describe("رصيد الجهة (partyBalance) — له عندنا / لنا عنده بالعيارات والنقدية", () => {
  it("استلامات بس: جرامات لكل عيار ومكافئ 21 ونقدية ناقص المدفوع وقت الاستلام", () => {
    const b = GM.partyBalance(
      [{ w18Mils: 20000, w21Mils: 0, w24Mils: 0, cashCents: 100000, paidCents: 40000 }],
      []
    );
    assert.equal(b.g18Mils, 20000);
    assert.equal(b.grams21Mils, 17143);
    assert.equal(b.cashCents, 60000);
  });
  it("أخذ دهب عيار 21 مقابل رصيد عيار 18 بالتحويل: 17.140 جم21 من 20 جم18", () => {
    const b = GM.partyBalance(
      [{ w18Mils: 20000, w21Mils: 0, w24Mils: 0, cashCents: 100000, paidCents: 100000 }],
      [Object.assign({ kind: "gold_take", karat: 21, weightMils: 17140, weight21Mils: 17140 }, GM.partyMoveSplit({ grams21Mils: 17143, cashCents: 0 }, { kind: "gold_take", weight21Mils: 17140, priceCentsPerGram21: 0 }))]
    );
    assert.equal(b.g21Mils, -17140); // صف العيار نفسه بالحركة الفيزيائية
    assert.equal(b.grams21Mils, 3); // والمكافئ الصافي 3 ميلي بس
  });
  it("سداد لاحق وأخذ زيادة: الرصيد بيبقى لنا عنده نقدية لو الدفع عدى الرصيدين", () => {
    // الرصيد قبل الحركة: جرام 21 صافي 1000 ميلي (من استلام) ونقدية صفر (اتدفعت كلها وقت الاستلام)
    const split = GM.partyMoveSplit({ grams21Mils: 1000, cashCents: 0 }, { kind: "cash_out", cashCents: 100000, priceCentsPerGram21: 5000 });
    const b = GM.partyBalance(
      [{ w18Mils: 0, w21Mils: 1000, w24Mils: 0, cashCents: 0, paidCents: 0 }],
      [Object.assign({ kind: "cash_out", cashCents: 100000 }, split)]
    );
    // الجرام اتسوّى كله (0)، وباقي النقدية المدفوعة 950.00 بقت مديونية علينا له تعني: لنا عنده
    assert.equal(b.grams21Mils, 0);
    assert.equal(b.cashCents, -95000);
  });
});

describe("فيه السطر: على الجرام ولا على القطعة (سبائك وجنيهات)", () => {
  it("على الجرام: 2.960 جم × 5810.00 = 17197.60 جنيه", () => {
    assert.equal(GM.voucherLineCashCents("gram", 2960, 1, 581000), 1719760);
  });
  it("على القطعة: 3 سبائك × 6500.00 = 19500.00 جنيه مهما كان الوزن", () => {
    assert.equal(GM.voucherLineCashCents("piece", 31000, 3, 650000), 1950000);
    assert.equal(GM.voucherLineCashCents("piece", 5000, 3, 650000), 1950000);
  });
  it("سعر صفر أو عدد صفر = صفر", () => {
    assert.equal(GM.voucherLineCashCents("gram", 2960, 1, 0), 0);
    assert.equal(GM.voucherLineCashCents("piece", 31000, 0, 650000), 0);
  });
});

describe("ربط الواجهة بقرارات المالك (v249)", () => {
  it("بلوك منع كروم اتشال: الأساس v247 زي اللايف", () => {
    assert.ok(!html.includes("mzNoAutofill"));
    assert.ok(!html.includes("mzNfOne"));
  });
  it("فيه خانة مدفوع وقت الاستلام في شاشة الأبونيه", () => {
    ["vchPaid18", "vchPaid21", "vchPaid24", "vchPaidCash"].forEach((id) => assert.ok(html.includes('id="' + id + '"')));
  });
  it("قيد الاستلام بيعدي على حساب الجهة عبر ensurePartyAccount", () => {
    const part = html.slice(html.indexOf("async function vchSave()"), html.indexOf("async function vchShowList()"));
    assert.ok(part.includes("ensurePartyAccount"));
    assert.ok(html.includes("function vchPaidNowCents()") && html.includes("vchPaidCash") && html.includes("gold_take") && html.includes("cash_out"));
  });
  it("السداد من شاشة الاستلام ومن شاشة سداد وحركات يدخل كشف الحساب", () => {
    const receiptSave = html.slice(html.indexOf("async function vchSave()"), html.indexOf("async function vchShowList()"));
    const moveSave = html.slice(html.indexOf("async function vpPgSaveMove(p)"), html.indexOf("/* ---------- قايمة جهات الأبونيه"));
    assert.ok(receiptSave.includes(".insert(payRows)"));
    assert.ok(receiptSave.includes("voucher_id: vid"));
    assert.ok(moveSave.includes(".insert(rows).select('id')"));
    assert.ok(html.includes("parent.payments.push(x)"));
    assert.ok(html.includes("var parent = x.voucher_id ? receiptEventById[String(x.voucher_id)] : null"));
  });
  it("كشف الحساب فيه نموذج حركة على حساب الجهة والحركات بتتسجل في جدولها", () => {
    assert.ok(html.includes('id="vpMoveKind"'));
    assert.ok(html.includes("voucher_party_moves"));
  });
  it("كل جهة ليها صفحة مستقلة باختيار: كشف حساب / سداد / استلام مصوغات", () => {
    assert.ok(html.includes("vpPageModal"));
    assert.ok(html.includes("استلام مصوغات"));
    assert.ok(html.includes("سداد وحركات"));
    const reg = html.slice(html.indexOf("جهات الأبونيه: سجل حقيقي"), html.indexOf("function vpStatement") > -1 ? html.indexOf("async function vpStatement") : html.indexOf("async function vpPage"));
    assert.ok(html.includes("data-vppage"));
  });
  it("ملف ترقية قاعدة البيانات لحركات الجهات موجود", () => {
    const mig = fs.readFileSync(path.join(root, "supabase/migrations/20261222190000_voucher_party_moves.sql"), "utf8");
    assert.ok(mig.includes("voucher_party_moves"));
    assert.ok(mig.includes("enable row level security"));
  });
});

describe("سداد جهة الأبونيه بذهب كسر من عيارات متعددة", () => {
  it("نموذج السداد يعرض أوزان 18 و21 و24 والنقدية في الحفظ نفسه", () => {
    for (const id of ["vpMoveWeight18", "vpMoveWeight21", "vpMoveWeight24", "vpMoveSettleCash"]) {
      assert.ok(html.includes('id="' + id + '"'), "خانة ناقصة: " + id);
    }
    const start = html.indexOf("async function vpPgSaveMove(p)");
    const end = html.indexOf("/* ---------- قايمة جهات الأبونيه", start);
    assert.ok(start >= 0 && end > start, "دالة حفظ حركة الجهة مش موجودة");
    const save = html.slice(start, end);
    for (const id of ["vpMoveWeight18", "vpMoveWeight21", "vpMoveWeight24", "vpMoveSettleCash"]) {
      assert.ok(save.includes(id), "الحفظ لا يقرأ " + id);
    }
    assert.ok(save.includes(".insert(rows).select('id')"), "مكونات التسوية مش بتتحفظ معًا");
    assert.ok(save.includes("readGold('vpMoveWeight18', 18, 'gold_take')"), "ذهب الكسر مش مربوط بخصم رصيد الجهة");
  });
});
