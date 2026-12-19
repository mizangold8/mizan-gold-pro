"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const GM = require("../gold-math.js");

describe("egpToCentsExact — تحويل جنيه لقروش من غير أخطاء float", () => {
  it("1.005 بتتقرب 101 (Math.round(1.005*100) كان بيغلط ويدي 100 بسبب float)", () => {
    assert.equal(Math.round(1.005 * 100), 100); // خطأ float الموثق في JS
    assert.equal(GM.egpToCentsExact(1.005), 101);
  });
  it("20.015 بتتقرب 2002", () => {
    assert.equal(GM.egpToCentsExact(20.015), 2002);
  });
  it("سعر مشتق طويل 4928.571428571429 → 492857 قرش", () => {
    assert.equal(GM.egpToCentsExact(4928.571428571429), 492857);
  });
  it("قيم سالبة: -12.345 → -1235", () => {
    assert.equal(GM.egpToCentsExact(-12.345), -1235);
  });
  it("70983.75 → 7098375", () => {
    assert.equal(GM.egpToCentsExact(70983.75), 7098375);
  });
  it("صفر وفاضي → 0", () => {
    assert.equal(GM.egpToCentsExact(0), 0);
    assert.equal(GM.egpToCentsExact(null), 0);
    assert.equal(GM.egpToCentsExact(undefined), 0);
  });
});

describe("weightRateCents — وزن × معدل بأعداد صحيحة", () => {
  it("12.345 جم × 5750 = 70983.75 → 7098375 قرش", () => {
    assert.equal(GM.weightRateCents(12345, 5750), 7098375);
  });
  it("حد نصف قرش بالظبط: 10.005 جم × 1.00 → 1001 قرش (نصف لأعلى)", () => {
    assert.equal(GM.weightRateCents(10005, 1), 1001);
  });
  it("10.004 جم × 1.00 → 1000 قرش (تحت النصف)", () => {
    assert.equal(GM.weightRateCents(10004, 1), 1000);
  });
  it("معدل فيه 3 خانات: 2 جم × 55.555 = 111.11 → 11111 قرش", () => {
    assert.equal(GM.weightRateCents(2000, 55.555), 11111);
  });
});

describe("saleLineCents — إجمالي السطر = مجموع مكوناته المقربة (إصلاح عيب القيد غير المتوازن)", () => {
  it("السيناريو اللي كان بيكسر القيد: ذهب خام 1000.4 قرش + مصنعية خام 1000.4 قرش", () => {
    // القديم: gold_value=10.00 وmaking_value=10.00 وline_total=round(20.008)=20.01 → فرق قرش في القيد
    const s = GM.saleLineCents(10004, 1, 1, 0);
    assert.equal(s.goldCents, 1000);
    assert.equal(s.makingCents, 1000);
    assert.equal(s.totalCents, 2000);
    assert.equal(s.totalCents, s.goldCents + s.makingCents + s.diamondsCents);
  });
  it("مع ألماس: الإجمالي = ذهب + مصنعية + ألماس دايمًا", () => {
    const cases = [
      [12345, 5750, 120, 350],
      [8500, 4928.57, 95.5, 0],
      [250, 6628.5, 300, 1250.75],
      [10005, 5750, 33.335, 10.005]
    ];
    for (const [w, p, m, d] of cases) {
      const s = GM.saleLineCents(w, p, m, d);
      assert.equal(s.totalCents, s.goldCents + s.makingCents + s.diamondsCents, `case ${w}/${p}/${m}/${d}`);
    }
  });
  it("ألماس 10.005 جنيه بيتحسب 1001 قرش في الإجمالي", () => {
    const s = GM.saleLineCents(1000, 10, 0, 10.005);
    assert.equal(s.diamondsCents, 1001);
    assert.equal(s.totalCents, 1000 + 0 + 1001);
  });
});

describe("plugEntryCents — توصيل فرق التقريب الصغير في القيد", () => {
  const rows = (a) => a.map(([d, c]) => ({ debitCents: d, creditCents: c }));
  const totals = (rs) => rs.reduce((a, r) => [a[0] + r.debitCents, a[1] + r.creditCents], [0, 0]);

  it("قيد متوازن → plugCents صفر ومفيش تعديل", () => {
    const p = GM.plugEntryCents(rows([[1000, 0], [0, 600], [0, 400]]), 5);
    assert.equal(p.plugCents, 0);
    assert.deepEqual(totals(p.rows), [1000, 1000]);
  });
  it("فرق قرش واحد (مدين ناقص) → بيروح لأكبر سطر مدين", () => {
    const p = GM.plugEntryCents(rows([[1000, 0], [0, 1001]]), 5);
    assert.equal(p.plugCents, 1);
    assert.equal(p.side, "debit");
    assert.deepEqual(totals(p.rows), [1001, 1001]);
  });
  it("فرق قرش واحد (دائن ناقص) → بيروح لأكبر سطر دائن", () => {
    const p = GM.plugEntryCents(rows([[1001, 0], [0, 1000]]), 5);
    assert.equal(p.side, "credit");
    assert.deepEqual(totals(p.rows), [1001, 1001]);
  });
  it("فرق أكبر من المسموح (6 قروش والحد 5) → null (القيد مرفوض)", () => {
    assert.equal(GM.plugEntryCents(rows([[1000, 0], [0, 1006]]), 5), null);
  });
  it("سيناريو مرتجع فاتورة قديمة بإجمالي مخزن مختلف عن مكوناته بقرش → القيد يتوازن", () => {
    // فاتورة قديمة: line_total المخزن 2001 بينما ذهب 1000 + مصنعية 1000؛ تكلفة المخزن 800
    const p = GM.plugEntryCents(rows([[1000, 0], [1000, 0], [800, 0], [0, 2001], [0, 800]]), 5);
    assert.ok(p);
    assert.equal(p.plugCents, 1);
    assert.deepEqual(totals(p.rows), [2801, 2801]);
  });
  it("محاكاة قيد بيع كامل من saleLineCents → متوازن من غير أي توصيل", () => {
    const a = GM.saleLineCents(12345, 5750, 120, 350);
    const b = GM.saleLineCents(8500, 4928.57, 95.5, 0);
    const total = a.totalCents + b.totalCents;
    const costA = GM.weightRateCents(12345, 5400);
    const costB = GM.weightRateCents(8500, 4600);
    const je = rows([
      [total, 0],
      [0, a.goldCents + b.goldCents + a.diamondsCents + b.diamondsCents],
      [0, a.makingCents + b.makingCents],
      [costA, 0], [0, costA], [costB, 0], [0, costB]
    ]);
    const p = GM.plugEntryCents(je, 5);
    assert.equal(p.plugCents, 0);
    assert.deepEqual(totals(p.rows), [total + costA + costB, total + costA + costB]);
  });
});

describe("minMakingCents — الحد الأدنى لمصنعية السطر بالوزن", () => {
  it("10 جم × 50 ج.م/جرام = 50000 قرش بالظبط", () => {
    assert.equal(GM.minMakingCents(10000, 50), 50000);
  });
  it("2.09 جم × 33.335 = 6967 قرش (6967.015 نصف لأعلى)", () => {
    assert.equal(GM.minMakingCents(2090, 33.335), 6967);
  });
  it("حد نصف قرش: 10.005 جم × 1.00 = 1001 قرش", () => {
    assert.equal(GM.minMakingCents(10005, 1), 1001);
  });
  it("وزن صفر أو حد أدنى صفر = صفر", () => {
    assert.equal(GM.minMakingCents(0, 50), 0);
    assert.equal(GM.minMakingCents(5000, 0), 0);
  });
});

describe("isMakingBelowMinCents — مقارنة مبلغ المصنعية المعدّل بالحد الأدنى بالقروش", () => {
  it("المبلغ مساوي للحد الأدنى = مش أقل (البيع مسموح من غير باسورد)", () => {
    assert.equal(GM.isMakingBelowMinCents(10000, 50000, 50), false);
  });
  it("قرش واحد أقل من الحد الأدنى = أقل (يحتاج موافقة صاحب المحل)", () => {
    assert.equal(GM.isMakingBelowMinCents(10000, 49999, 50), true);
  });
  it("أكبر من الحد الأدنى = مش أقل", () => {
    assert.equal(GM.isMakingBelowMinCents(10000, 50001, 50), false);
  });
  it("عند حد النصف: 1000 قرش أقل من حد 1001، و1001 مساوي له", () => {
    assert.equal(GM.isMakingBelowMinCents(10005, 1000, 1), true);
    assert.equal(GM.isMakingBelowMinCents(10005, 1001, 1), false);
  });
  it("مفيش حد أدنى (صفر): أي مبلغ موجب أو صفر مقبول", () => {
    assert.equal(GM.isMakingBelowMinCents(10000, 1, 0), false);
    assert.equal(GM.isMakingBelowMinCents(10000, 0, 0), false);
    assert.equal(GM.isMakingBelowMinCents(0, 0, 50), false);
  });
  it("مبلغ سالب مرفوض دايمًا حتى من غير حد أدنى", () => {
    assert.equal(GM.isMakingBelowMinCents(10000, -1, 0), true);
    assert.equal(GM.isMakingBelowMinCents(10000, -50000, 50), true);
  });
});

describe("lineTotalWithMakingCents — إجمالي السطر بعد تعديل المصنعية", () => {
  it("الإجمالي = ذهب + مصنعية + ألماس بجمع قروش صحيحة", () => {
    assert.equal(GM.lineTotalWithMakingCents(7098375, 123456, 1001), 7098375 + 123456 + 1001);
  });
  it("تخفيض المصنعية ينقّص الإجمالي بنفس الفرق بالظبط", () => {
    const before = GM.lineTotalWithMakingCents(100000, 50000, 0);
    const after = GM.lineTotalWithMakingCents(100000, 40000, 0);
    assert.equal(before - after, 10000);
  });
  it("قيم صفرية آمنة", () => {
    assert.equal(GM.lineTotalWithMakingCents(0, 0, 0), 0);
    assert.equal(GM.lineTotalWithMakingCents(null, undefined, ""), 0);
  });
});
