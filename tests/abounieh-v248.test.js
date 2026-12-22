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

describe("حسابات الأبونيه بالميلي والقروش الصحيحة (GoldMath)", () => {
  it("أوزان السطور بتتجمع بالميلي لكل عيار والمجموع الكلي صح", () => {
    const t = GM.voucherTotals([
      { karat: 18, weightMils: GM.gramsToMils("10.005"), cashCents: 50000, pieces: 2 },
      { karat: 21, weightMils: GM.gramsToMils("2.96"), cashCents: 20000, pieces: 1 },
      { karat: 24, weightMils: GM.gramsToMils("0.1"), cashCents: 5000, pieces: 3 }
    ]);
    assert.equal(t.w18Mils, 10005);
    assert.equal(t.w21Mils, 2960);
    assert.equal(t.w24Mils, 100);
    assert.equal(t.wMils, 13065);
    assert.equal(t.pieces, 6);
    assert.equal(t.cashCents, 75000);
  });
  it("توزيع النقدية على العيارات مجموعه يساوي إجمالي النقدية (توازن قيد الشراء)", () => {
    const t = GM.voucherTotals([
      { karat: 18, weightMils: 10000, cashCents: 10120, pieces: 1 },
      { karat: 18, weightMils: 5000, cashCents: 5060, pieces: 1 },
      { karat: 21, weightMils: 7000, cashCents: 9999, pieces: 2 }
    ]);
    const sumPerKarat = Object.values(t.perKaratCents).reduce((a, b) => a + b, 0);
    assert.equal(sumPerKarat, t.cashCents);
    assert.equal(t.perKaratCents[18], 15180);
    assert.equal(t.perKaratCents[21], 9999);
    assert.equal(t.perKaratMils[18], 15000);
  });
  it("الفيه = النقدية ÷ الوزن تقريب نصف لأعلى بالقروش مرة واحدة", () => {
    // 100.01 جنيه ÷ 2 جم = 50.005/جم -> 5001 قروش (نصف لأعلى)
    assert.equal(GM.perGramCentsFromTotal(10001, 2000), 5001);
    // 100.00 جنيه ÷ 3 جم = 33.333... -> 3333 قروش
    assert.equal(GM.perGramCentsFromTotal(10000, 3000), 3333);
    // وزن صفر = صفر (مفيش قسمة على صفر)
    assert.equal(GM.perGramCentsFromTotal(10000, 0), 0);
  });
  it("النقدية من الفيه والوزن: ميلي × قروش ÷ 1000 نصف لأعلى", () => {
    // 2.5 جم × 50.01 = 125.025 -> 12503 قروش؟ لا: 2500×5001÷1000 = 12502.5 -> 12503
    assert.equal(GM.roundHalfUpDiv(2500 * 5001, 1000), 12503);
  });
  it("حارس التسكين: التساوي مسموح والزيادة بالميلي الواحد مرفوضة", () => {
    assert.equal(GM.exceedsStockingMils(220000, 0, 220000), false);
    assert.equal(GM.exceedsStockingMils(219999, 1, 220000), false);
    assert.equal(GM.exceedsStockingMils(220000, 1, 220000), true);
    assert.equal(GM.exceedsStockingMils(0, 5, 0), false);
  });
  it("عرض الجرامات من الميلي من غير float وبحد أقصى 3 خانات", () => {
    assert.equal(GM.milsToGramsString(2960), "2.96");
    assert.equal(GM.milsToGramsString(10005), "10.005");
    assert.equal(GM.milsToGramsString(3000), "3");
    assert.equal(GM.milsToGramsString(100), "0.1");
    assert.equal(GM.milsToGramsString(0), "0");
  });
  it("تحويل أوزان ونقود كسرية لصحيح من غير أخطاء float التجميع", () => {
    assert.equal(GM.gramsToMils(2.96), 2960);
    assert.equal(GM.gramsToMils("0.1") + GM.gramsToMils("0.2"), 300);
    assert.equal(GM.egpToCentsExact(20.015), 2002);
    assert.equal(GM.sumCentsExact([0.1, 0.2, 0.3]), 60);
  });
});

describe("شاشة الأبونيه — الترتيب والربط بالكود (من غير عميل)", () => {
  it("ترتيب سطر الإدخال زي الفيديو: وزن، عيار، عدد، فيه، نقدية، صنف، بيان، تعريف", () => {
    const order = ["vchW", "vchK", "vchP", "vchF", "vchC", "vchItem", "vchBayan", "vchDef"]
      .map((id) => html.indexOf('id="' + id + '"'));
    order.forEach((p) => assert.ok(p > -1, "خانة ناقصة"));
    for (let i = 1; i < order.length; i++) assert.ok(order[i] > order[i - 1], "الترتيب غلط عند العنصر " + i);
  });
  it("الترويسة: كود الأبونيه ثم رقم السند ثم التاريخ، والاسم من السجل للقراءة بس", () => {
    const form = sliceBetween("function vchModal()", "document.getElementById('vchClose')");
    const no = form.indexOf('id="vchNo"');
    const date = form.indexOf('id="vchDate"');
    const code = form.indexOf('id="vchPartyCode"');
    const name = form.indexOf('id="vchPartyName"');
    assert.ok(no > -1 && date > no && code > date && name > code);
    assert.ok(html.includes('id="vchPartyName" readonly'));
  });
  it("مفيش عميل: مفيش خانات عميل/تليفون ولا قايمة سندات قديمة ولا بحث بالاسم", () => {
    assert.ok(!html.includes('id="vchName"'));
    assert.ok(!html.includes('id="vchPhone"'));
    assert.ok(!html.includes('id="vchVName"'));
    assert.ok(!html.includes('id="vchPick"'));
    assert.ok(!html.includes("vchCustPaint"));
    assert.ok(!html.includes("vchLoadCustBalance"));
  });
  it("البحث بالكود بيقرا من جدول الجهات (voucher_parties) على كود الجهة بالظبط", () => {
    assert.ok(html.includes(".from('voucher_parties').select('id,name,code').eq('shop_id', APP.shopId).eq('code', cd)"));
  });
  it("الحفظ بيطلب الجهة بالكود الأول ومفيش حفظ من غيرها", () => {
    assert.ok(html.includes("ابحث بكود الأبونيه الأول"));
  });
  it("فتح سند قديم بيرجع ربط الجهة (party_id/party_code/party_name) عشان الحفظ التاني ما يمسحوش", () => {
    assert.ok(html.includes("party_id,party_code,party_name,journal_entry_id"));
    assert.ok(html.includes("vchCache.party = v.data.party_id"));
  });
  it("الطباعة ما بتلمسش عناصر العميل المحذوفة (كانت بتكرش)", () => {
    const print = sliceBetween("function vchPrint()", "/* ---------- التسكين");
    assert.ok(!print.includes("vchName"));
    assert.ok(!print.includes("vchPhone"));
    assert.ok(print.includes("جهة الأبونيه"));
  });
  it("إذن جديد لنفس الجهة (مش لنفس العميل) وبيفتح بنفس الجهة", () => {
    assert.ok(html.includes("إذن جديد لنفس الجهة"));
    assert.ok(!html.includes("إذن جديد لنفس العميل"));
  });
});

describe("حسابات الشاشة مربوطة بـ GoldMath ومفيش float تراكمي", () => {
  it("vchTotals بتستخدم GoldMath.voucherTotals", () => {
    const part = sliceBetween("function vchTotals()", "function vchRender()");
    assert.ok(part.includes("GoldMath.voucherTotals"));
  });
  it("الفيه والنقدية والعكس بيتحسبوا بميلي/قروش صحيحة", () => {
    const part = sliceBetween("قراءة الوزن بالميلي جرام", "/* ── السطور ── */");
    assert.ok(part.includes("perGramCentsFromTotal"));
    assert.ok(part.includes("voucherLineCashCents('gram'"));
    assert.ok(part.includes("voucherLineCashCents('piece'"));
  });
  it("قيد التعديل: عكس القيد القديم بباسورد المالك قبل أي كتابة لو المبالغ اتغيرت", () => {
    const part = sliceBetween("async function vchSave()", "async function vchShowList()");
    assert.ok(part.includes("verify_shop_owner_password"));
    assert.ok(part.includes("cancel_entry"));
    assert.ok(part.indexOf("cancel_entry") < part.indexOf("customer_vouchers').update(hdr)"));
  });
  it("لو راس السند اتحفظ والسطور فشلت، إعادة الحفظ بتحدّث نفس السند", () => {
    const part = sliceBetween("async function vchSave()", "async function vchShowList()");
    assert.ok(part.includes("vchCache.current = { id: vid, number: vno, journalId: null }"));
  });
});

describe("التسكين — قطعة قطعة بأسلوب إضافة صنف وشرط تساوي الأوزان", () => {
  it("مفيش خانة سعر بيع ميتة ولا عداد قطع مضاعف في التسكين", () => {
    assert.ok(!html.includes('id="stkPrice"'));
    assert.ok(!html.includes('id="stkPieces"'));
    assert.ok(!html.includes("stkPrice"));
    assert.ok(!html.includes("stkPieces"));
  });
  it("الحفظ قطعة واحدة (pieces: 1) بكود ومصنعية", () => {
    const part = sliceBetween("async function stkSavePiece()", "/* ---------- المرمات");
    assert.ok(part.includes("pieces: 1"));
    assert.ok(part.includes("making_per_g: makingCents / 100"));
    assert.ok(part.includes("barcode: barcode"));
  });
  it("شرط التساوي بالميلي: الزيادة تترفض والنقص عند اكتمال السطر يترفض قبل الكتابة", () => {
    const part = sliceBetween("async function stkSavePiece()", "/* ---------- المرمات");
    assert.ok(part.includes("exceedsStockingMils"));
    assert.ok(part.includes("لازم يساوي المستلم بالضبط"));
    assert.ok(part.indexOf("لازم يساوي المستلم بالضبط") < part.indexOf("insert({"));
  });
  it("كود القطعة المدخل يدويًا بيتمنع تكراره في المخزن", () => {
    const part = sliceBetween("async function stkSavePiece()", "/* ---------- المرمات");
    assert.ok(part.includes("مستخدم قبل كده على قطعة تانية"));
  });
  it("التسكين بيتعرض بوزن الميلي من غير خانة عميل", () => {
    const part = sliceBetween("function stkRenderPiece()", "async function stkSavePiece()");
    assert.ok(!part.includes("customer_name"));
    assert.ok(part.includes("party_name"));
  });
});

describe("كشف حساب الأبونيه — له/لنا بالعيارات 18/21/24 والنقدية", () => {
  it("كشف الأبونيه موحد بصفوف زمنية ومجموعات عيار/نقدية واضحة", () => {
    assert.ok(html.includes("له عندنا — علينا"));
    assert.ok(html.includes("لنا عنده — لنا"));
    assert.ok(html.includes("صافي الحساب"));
    assert.ok(html.includes("استلام مصوغات — سند "));
    assert.ok(html.includes("الرصيد النهائي"));
  });
  it("الصافي يوازن العيارات داخليًا ويعرضه بعيار التعامل الأعلى وزنًا", () => {
    assert.ok(html.includes("netGoldInKarat(net21, netKarat)"));
    assert.ok(html.includes("weightFrom21Mils"));
    assert.ok(html.includes("صافي الذهب: "));
    assert.ok(!html.includes("صافي الجرام مكافئ 21"));
    assert.ok(html.includes("egpToCentsExact(Number(x.total_cash || 0))"));
    assert.ok(html.includes("partyBalance"));
  });
  it("كل سطر يعرض رصيدًا تراكميًا، والألوان لا تتأثر بالثيم", () => {
    assert.ok(html.includes("cur = GM ? GM.partyBalance(rs, ms) : b"));
    assert.ok(html.includes("color:#b4232c!important;font-weight:800"));
    assert.ok(html.includes("color:#17764d!important;font-weight:800"));
  });
  it("الجدول بعرض الشاشة وملخص صافي صغير بجانب اسم الأبونيه", () => {
    assert.ok(html.includes("max-width:none;padding:14px"));
    assert.ok(html.includes("id=\"vpPgBalTop\""));
    assert.ok(html.includes("<table style=\"border-collapse:collapse;font-size:10.5px"));
    assert.ok(html.includes("id=\"vpPgTabSt\""));
    assert.ok(html.includes("id=\"vpPgTabPay\""));
    assert.ok(html.includes("id=\"vpPgRecv\""));
  });
  it("المدفوع محسوب من قيود سندات الجهة من غير نص داخلي مسرب للواجهة", () => {
    assert.ok(html.includes("eq('ref_type', 'voucher')"));
    assert.ok(!html.includes("التسديد لسه مش مبني"));
  });
  it("مفيش إعادة تحميل متكررة لقايمة الجهات كل ثانية ونص", () => {
    assert.ok(!html.includes("__vpTimer"));
  });
});
