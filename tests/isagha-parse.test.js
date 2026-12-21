"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const GM = require("../gold-math.js");

// نموذج HTML مبني على بنية صفحة iSagha الحقيقية (بلاطات prices-tile):
//- أول ذكر لـ «عيار 21» في SEO JSON — لازم يتجاهل
//- شريط ticker فيه data-unit برقم واحد بس — لازم يتجاهل
//- أزرار فلتر prices-chip فيها data-unit من غير prices-tile — لازم تتجاهل
//- صف جدول فيه البيع الأول وبعده فرق السعر — لازم يتجاهل (مش بلاطة)
//- البلاطة نفسها: الشراء الأول (buy) والبيع التاني (sell)
const SAMPLE = `
<html><head><script type="application/ld+json">{"name":"سعر الذهب عيار 21 اليوم"}</script></head>
<body>
<a data-testid="ticker-item" data-unit="24" data-metal="gold"><span>ذهب عيار 24</span><span data-testid="price-figure">6628.5</span></a>
<ul>
<li data-unit="21" data-testid="prices-tile">
  <span>عيار 21</span>
  <span class="prices-strip__price prices-strip__price--buy"><span>شراء</span><span data-testid="price-figure">5750</span></span>
  <span class="prices-strip__price prices-strip__price--sell"><span>بيع</span><span data-testid="price-figure">5800</span></span>
</li>
<li data-unit="18" data-testid="prices-tile">
  <span>عيار 18</span>
  <span class="prices-strip__price prices-strip__price--buy"><span>شراء</span><span data-testid="price-figure">4,928.5</span></span>
  <span class="prices-strip__price prices-strip__price--sell"><span>بيع</span><span data-testid="price-figure">4,971.5</span></span>
</li>
</ul>
<button data-unit="21" data-testid="prices-chip">عيار 21</button>
<table><tr data-unit="21"><td><span data-testid="price-figure">5800</span></td><td><span data-testid="price-figure">222</span></td><td><span data-testid="price-figure">5750</span></td></tr></table>
</body></html>`;

describe("parsePriceToCents - تحويل نص السعر لقروش صحيحة من غير float", () => {
  it('"5750" = 575000 قروش', () => assert.equal(GM.parsePriceToCents("5750"), 575000));
  it('"6,628.5" = 662850 قروش (فواصل آلاف وعشر واحد)', () => assert.equal(GM.parsePriceToCents("6,628.5"), 662850));
  it('"5,800.00" = 580000 قروش', () => assert.equal(GM.parsePriceToCents("5,800.00"), 580000));
  it('"123.456" = 12346 (تقريب نصف لأعلى على تالت رقم عشري)', () => assert.equal(GM.parsePriceToCents("123.456"), 12346));
  it('"123.454" = 12345 (مفيش تقريب لفوق)', () => assert.equal(GM.parsePriceToCents("123.454"), 12345));
  it("نص فاضي أو غير رقمي = صفر", () => {
    assert.equal(GM.parsePriceToCents(""), 0);
    assert.equal(GM.parsePriceToCents("abc"), 0);
    assert.equal(GM.parsePriceToCents(null), 0);
  });
});

describe("centsToEgpString - عرض القروش كنص جنيه", () => {
  it("575000 = 5750 من غير كسور", () => assert.equal(GM.centsToEgpString(575000), "5750"));
  it("662850 = 6628.50", () => assert.equal(GM.centsToEgpString(662850), "6628.50"));
  it("580001 = 5800.01", () => assert.equal(GM.centsToEgpString(580001), "5800.01"));
  it("صفر = 0", () => assert.equal(GM.centsToEgpString(0), "0"));
});

describe("parseIsaghaTiles - قراءة بلاطات أسعار iSagha", () => {
  it("عيار 21: الشراء 5750 والبيع 5800 بالقروش (الشراء الأول في البلاطة)", () => {
    const tiles = GM.parseIsaghaTiles(SAMPLE);
    assert.deepEqual(tiles["21"], { buyCents: 575000, sellCents: 580000 });
  });
  it("عيار 18 بفواصل الآلاف: شراء 4928.50 وبيع 4971.50", () => {
    const tiles = GM.parseIsaghaTiles(SAMPLE);
    assert.deepEqual(tiles["18"], { buyCents: 492850, sellCents: 497150 });
  });
  it("شريط ticker (24 برقم واحد) مش بلاطة — مش موجود في النتيجة", () => {
    const tiles = GM.parseIsaghaTiles(SAMPLE);
    assert.equal(tiles["24"], undefined);
  });
  it("نص فاضي أو من غير بلاطات = نتيجة فاضية", () => {
    assert.deepEqual(GM.parseIsaghaTiles(""), {});
    assert.deepEqual(GM.parseIsaghaTiles("<p>مفيش أسعار</p>"), {});
  });
  it("سعر بيع 21 المُحلَّل يشتق منه عيار 18 بالقروش صح (580000×18÷21)", () => {
    const tiles = GM.parseIsaghaTiles(SAMPLE);
    assert.equal(GM.derivePrice21Cents(tiles["21"].sellCents, 18), 497143);
  });
});

describe("stripDisplayPrice - الشريط الفسفوري مصدره iSagha الحي أولًا", () => {
  const live = { buyCents: 575000, sellCents: 580000, buy: 5750, sell: 5800 };
  const shop = { buy: 1111, sell: 2222 };
  it("سعر المحل المعتمد بيكسب اللايف (الفاتورة بتاخد رقم الشريط)", () => {
    const d = GM.stripDisplayPrice(live, shop);
    assert.equal(d.source, "shop");
    assert.equal(d.buyCents, 111100);
    assert.equal(d.sellCents, 222200);
  });
  it("من غير لايف: بيظهر سعر المحل المعتمد كاحتياطي", () => {
    const d = GM.stripDisplayPrice(null, shop);
    assert.equal(d.source, "shop");
    assert.equal(d.buyCents, 111100);
    assert.equal(d.sellCents, 222200);
  });
  it("لايف ناقص (شراء صفر): بيرجع لسعر المحل مش بيعرض ناقص", () => {
    const d = GM.stripDisplayPrice({ buyCents: 0, sellCents: 580000 }, shop);
    assert.equal(d.source, "shop");
  });
  it("من غير الاتنين: null", () => {
    assert.equal(GM.stripDisplayPrice(null, null), null);
    assert.equal(GM.stripDisplayPrice({ buy: 0, sell: 0 }, { buy: 0, sell: 0 }), null);
  });
});

describe("buildGoldRowsCents - صفوف اعتماد السعر (21 + عيارات محسوبة)", () => {
  it("شراء 5750 وبيع 5800 لعيار 21 بيطلعوا صفوف 21 و24 و22 و18 بالقروش", () => {
    const rows = GM.buildGoldRowsCents(575000, 580000, [24, 22, 18]);
    assert.equal(rows.length, 4);
    assert.deepEqual(rows[0], { karat: 21, buyCents: 575000, sellCents: 580000 });
    // 24: ×24÷21 — شراء 657143 (575000×24÷21=657142.86)، بيع 662857 (580000×24÷21=662857.14)
    assert.deepEqual(rows[1], { karat: 24, buyCents: 657143, sellCents: 662857 });
    // 18: شراء 492857 (575000×18÷21=492857.14)، بيع 497143 (580000×18÷21=497142.86)
    assert.deepEqual(rows[3], { karat: 18, buyCents: 492857, sellCents: 497143 });
  });
  it("أسعار صفرية بترجع صفوف بصفر (الحفظ برّه الدالة دي بيمنعها)", () => {
    const rows = GM.buildGoldRowsCents(0, 0, [18]);
    assert.deepEqual(rows[0], { karat: 21, buyCents: 0, sellCents: 0 });
    assert.deepEqual(rows[1], { karat: 18, buyCents: 0, sellCents: 0 });
  });
});
