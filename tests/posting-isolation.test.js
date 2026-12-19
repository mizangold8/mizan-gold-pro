"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const GM = require("../gold-math.js");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("gramsToMils — وزن الجرام لميلي جرام صحيح من غير float", () => {
  it("2.96 جم → 2960 ميلي بالظبط", () => {
    assert.equal(GM.gramsToMils(2.96), 2960);
  });
  it("12.345 جم → 12345", () => {
    assert.equal(GM.gramsToMils(12.345), 12345);
  });
  it("0.0005 جم بتتقرب نصف لأعلى → 1 ميلي", () => {
    assert.equal(GM.gramsToMils(0.0005), 1);
  });
  it("صفر وفاضي → 0", () => {
    assert.equal(GM.gramsToMils(0), 0);
    assert.equal(GM.gramsToMils(null), 0);
    assert.equal(GM.gramsToMils(""), 0);
  });
});

describe("sumCentsExact — مجموع مبالغ بالقروش صحيحة", () => {
  it("0.1 + 0.2 → 30 قرش (من غير خطأ float التراكمي)", () => {
    assert.equal(GM.sumCentsExact([0.1, 0.2]), 30);
  });
  it("كل مبلغ بيتقرب لوحده الأول: 20.015 + 10.005 → 2002 + 1001", () => {
    assert.equal(GM.sumCentsExact([20.015, 10.005]), 3003);
  });
  it("قائمة فاضية → 0", () => {
    assert.equal(GM.sumCentsExact([]), 0);
    assert.equal(GM.sumCentsExact(null), 0);
  });
});

describe("pickAccount — اختيار حساب الترحيل (عيار مطابق أولًا، عزل محلات، خزينة إلزامية للنقدية)", () => {
  const A = (id, role, karat, extra) => Object.assign({ id, role, karat, is_postable: true, shop_id: "shopA" }, extra || {});
  it("الحساب المطابق بالعيار بيكسب العام حتّى لو العام ظهر قبله في الدليل", () => {
    const list = [A("gen", "gold_inv", null), A("k21", "gold_inv", 21), A("k18", "gold_inv", 18)];
    assert.equal(GM.pickAccount(list, "gold_inv", 21, null, "shopA").id, "k21");
    assert.equal(GM.pickAccount(list, "gold_inv", 24, null, "shopA").id, "gen");
  });
  it("الحسابات غير القابلة للترحيل بتتعدّى (is_postable=false)", () => {
    const list = [A("k21x", "gold_inv", 21, { is_postable: false }), A("gen", "gold_inv", null)];
    assert.equal(GM.pickAccount(list, "gold_inv", 21, null, "shopA").id, "gen");
  });
  it("حساب محل تاني ما بيتاخدش أبدًا (عزل المحلات)", () => {
    const list = [A("other", "gold_inv", 21, { shop_id: "shopB" }), A("mine", "gold_inv", 21, { shop_id: "shopA" })];
    assert.equal(GM.pickAccount(list, "gold_inv", 21, null, "shopA").id, "mine");
    assert.equal(GM.pickAccount(list, "gold_inv", 21, null, "shopC"), null);
  });
  it("النقدية من غير treasuryId → null (ما نرحّلش على خزينة غلط)", () => {
    const list = [A("c1", "cash", null, { treasury_id: "t1" })];
    assert.equal(GM.pickAccount(list, "cash", null, null, "shopA"), null);
    assert.equal(GM.pickAccount(list, "cash", null, "t1", "shopA").id, "c1");
    assert.equal(GM.pickAccount(list, "cash", null, "tX", "shopA"), null);
  });
});

describe("entryPlugLine — تسوية القيد الافتتاحي بالقروش", () => {
  it("قيد فيه خزينة سالبة (دائن موجود): المدين 1000 والدائن 300 → حقوق ملكية دائن 700", () => {
    // السيناريو اللي كان بيكسر الجرد الافتتاحي: حقوق الملكية = إجمالي المدين بس → فرق = الخزينة السالبة
    const p = GM.entryPlugLine(100000, 30000);
    assert.deepEqual(p, { debitCents: 0, creditCents: 70000 });
  });
  it("الجهة العكسية: مدين 300 ودائن 1000 → تسوية مدين 700", () => {
    const p = GM.entryPlugLine(30000, 100000);
    assert.deepEqual(p, { debitCents: 70000, creditCents: 0 });
  });
  it("متوازن → صفر", () => {
    assert.deepEqual(GM.entryPlugLine(500, 500), { debitCents: 0, creditCents: 0 });
  });
});

describe("distributeReceiptCents — توزيع تحصيل العميل على فواتيره بالقروش", () => {
  it("تحصيل 1500 على مستحقات [1000, 800, 500] → [1000, 500, 0] بالترتيب الأقدم", () => {
    const r = GM.distributeReceiptCents(150000, [100000, 80000, 50000]);
    assert.deepEqual(r.allocations, [100000, 50000, 0]);
    assert.equal(r.totalCents, 150000);
    assert.equal(r.remainderCents, 0);
  });
  it("مبلغ أكبر من كل المستحقات → الباقي بيرجع remainder ومفيش فاتورة بتعدّي مستحقها", () => {
    const r = GM.distributeReceiptCents(999999, [100000]);
    assert.deepEqual(r.allocations, [100000]);
    assert.equal(r.remainderCents, 899999);
  });
  it("فاتورة مستحقها صفر → تاخد صفر، وقرش واحد بيروح لأول فاتورة مستحقة", () => {
    const r = GM.distributeReceiptCents(1, [0, 250]);
    assert.deepEqual(r.allocations, [0, 1]);
  });
  it("مبلغ صفر → كله صفر", () => {
    const r = GM.distributeReceiptCents(0, [100]);
    assert.deepEqual(r.allocations, [0]);
    assert.equal(r.totalCents, 0);
  });
});

describe("scrapAvgValueCents + perGramCentsFromTotal — تحويل الكسر لصنف بمتوسط التكلفة", () => {
  it("تكلفة 100000 قرش على 10000 ميلي، بناخد 2500 ميلي → 25000 قرش", () => {
    assert.equal(GM.scrapAvgValueCents(100000, 10000, 2500), 25000);
  });
  it("بناخد الكل → التكلفة كلها بالظبط من غير بقايا تقريب", () => {
    assert.equal(GM.scrapAvgValueCents(100001, 10000, 10000), 100001);
    assert.equal(GM.scrapAvgValueCents(100001, 10000, 12000), 100001);
  });
  it("تقريب نصف لأعلى مرة واحدة: 100 قرش على 3000 ميلي، ناخد 1000 → 33 قرش", () => {
    assert.equal(GM.scrapAvgValueCents(100, 3000, 1000), 33);
  });
  it("سعر الجرام بالقروش: إجمالي 25000 قرش على 2500 ميلي → 10000 قرش/جم (250 ج.م ÷ 2.5 جم = 100 ج.م/جم)", () => {
    assert.equal(GM.perGramCentsFromTotal(25000, 2500), 10000);
  });
  it("صفر أو وزن صفر → صفر", () => {
    assert.equal(GM.scrapAvgValueCents(500, 0, 10), 0);
    assert.equal(GM.perGramCentsFromTotal(0, 1000), 0);
    assert.equal(GM.perGramCentsFromTotal(500, 0), 0);
  });
});

describe("عزل المحلات وتراجع القيد — ثوابت ساكنة في index.html", () => {
  it("بحث العميل بالموبايل في البيع مربوط بالمحل الحالي", () => {
    assert.ok(html.includes("sb.from('customers')") || html.includes("SB.from('customers')"));
    assert.ok(/from\('customers'\)\.select\('id,name,phone'\)\.eq\('phone', phone\)\.eq\('shop_id', APP\.shopId\)/.test(html), "بحث العميل من غير قيد المحل");
  });
  it("حساب الطرف (ensurePartyAccount) بيبحث جوه المحل الحالي بس", () => {
    assert.ok(/from\('accounts'\)\.select\('id,name,role'\)\.eq\('role', accRole\)\.eq\('shop_id', APP\.shopId\)/.test(html), "بحث حساب الطرف من غير قيد المحل");
  });
  it("مخزون الكسر بيتحدّث بقيد المحل (مش بالعيار وحده لكل المحلات)", () => {
    assert.ok(/from\('scrap_stock'\)\.update\(\{ weight_g: newW, cost_total: newC, updated_at: new Date\(\)\.toISOString\(\) \}\)\.eq\('karat', karat\)\.eq\('shop_id', APP\.shopId\)/.test(html), "تحديث الكسر من غير قيد المحل");
  });
  it("loadAccts ما بيحمّلش حسابات كل المحلات لو مفيش محل حالي", () => {
    assert.ok(html.includes("رجّع فاضي بدل حسابات كل المحلات"), "حارس loadAccts ناقص");
  });
  it("تحصيل العميل (crmPay) بيرجّع الفواتير والدفعات لو القيد فشل", () => {
    assert.ok(html.includes("distributeReceiptCents"), "توزيع التحصيل بالقروش ناقص");
    assert.ok(/crmRollback[\s\S]{0,400}payments'\)\.delete\(\)\.in\('id', appliedPayIds\)/.test(html), "رجوع دفعات التحصيل ناقص");
  });
  it("حركة التاجر النقدية بتستخدم حساب خزينة حقيقي (مش acct('cash') من غير خزينة)", () => {
    assert.ok(!html.includes("var cashAcc = acct('cash');"), "acct('cash') من غير خزينة لسه موجود");
    assert.ok(html.includes("defaultTreasuryId()"), "الخزينة الافتراضية للقيد ناقصة");
  });
  it("postJE بيرفض أي حساب مش في دليل حسابات المحل الحالي", () => {
    assert.ok(html.includes("حساب مش في دليل حسابات المحل الحالي"), "فحص عضوية الحساب في postJE ناقص");
  });
});
