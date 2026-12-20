"use strict";
/* مراجعة 2026-12-21 (شكوى adel: «فاتورة البيع ما بتاخدش من الصنف اللي في المخزن، مش قاري المخزن»):
   - دوال شجرة الأصناف لازم تتعرض على window، لأن شاشات الفاتورة في سكريبت تاني بتناديها
     (من غير كده saleModal بترمي ReferenceError عند أول فتح وكل الأزرار بتفضل من غير هاندلر).
   - مخزن الفاتورة: أصناف المحل الحالي بس، وكل الأصناف مش آخر ٢٠٠، والمحجوز يبان،
     وفلتر التصنيف ما يخفاش الأصناف، وعمود الحذف يبقى ليه عنوان. */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function seg(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > -1, "لازم نلاقي بداية المقطع: " + from);
  const b = to ? html.indexOf(to, a + from.length) : -1;
  assert.ok(!to || b > a, "لازم نلاقي نهاية المقطع: " + to);
  return html.slice(a, to ? b : undefined);
}

describe("شاشة فاتورة البيع بتفتح من أول مرة (دوال الشجرة معرّضة على window)", () => {
  it("fillTreeSelects / saleTreeCatOk / purchComposedName معرّضين على window", () => {
    assert.ok(html.includes("window.fillTreeSelects = fillTreeSelects;"), "fillTreeSelects مش معرّض");
    assert.ok(html.includes("window.saleTreeCatOk = saleTreeCatOk;"), "saleTreeCatOk مش معرّض");
    assert.ok(html.includes("window.purchComposedName = purchComposedName;"), "purchComposedName مش معرّض");
  });
  it("الدوال دي معرّفة في نفس السكريبت اللي بيتعرّضوا فيه (مش في سكريبت تاني)", () => {
    const i = html.indexOf('"use strict";');
    const blockStart = html.lastIndexOf("<script>", i);
    const blockEnd = html.indexOf("</script>", i);
    const block = html.slice(blockStart, blockEnd);
    assert.ok(block.includes("function fillTreeSelects("), "fillTreeSelects لازم تبقى في نفس البلوك");
    assert.ok(block.includes("function saleTreeCatOk("), "saleTreeCatOk لازم تبقى في نفس البلوك");
    assert.ok(block.includes("function purchComposedName("), "purchComposedName لازم تبقى في نفس البلوك");
  });
  it("شاشة البيع والشراء بينادوا الدوال بالأسماء العامة", () => {
    assert.ok(seg("function saleModal()", "function saleSearchMatches(").includes("fillTreeSelects("), "شاشة البيع لازم تنادي fillTreeSelects");
    assert.ok(seg("function purchModal()", "function purchSave(").includes("fillTreeSelects("), "شاشة الشراء لازم تنادي fillTreeSelects");
  });
});

const stockBlock = seg("async function saleStockLoad()", "async function saleOpen()");
const openBlock = seg("async function saleOpen()", "function payDestName(");

describe("مخزن فاتورة البيع: بيقرا من محلّه هو، وكل أصنافه", () => {
  it("تحميل مخزن الفاتورة مفصول في saleStockLoad ومستخدم جوه saleOpen", () => {
    assert.ok(openBlock.includes("await saleStockLoad()"), "saleOpen لازم تنادي saleStockLoad");
    assert.ok(!openBlock.includes(".limit(200)"), "سقف ٢٠٠ صنف لازم يتشال من فاتورة البيع");
  });
  it("الاستعلام بيفلتر المحل الحالي زي شاشة المخزن", () => {
    assert.ok(stockBlock.includes("SB.from('inventory_items')"), "القراءة لازم تكون من inventory_items");
    assert.ok(stockBlock.includes("eq('shop_id', APP.shopId)"), "لازم فلتر shop_id");
  });
  it("بيجيب المتاح والمحجوز زي شاشة المخزن (مش المتاح بس)", () => {
    assert.ok(stockBlock.includes("in('status', ['available', 'reserved'])"), "الحالات لازم تكون available + reserved");
    assert.ok(!stockBlock.includes("eq('status', 'available')"), "فلتر المتاح لوحده بيرجّع المحجوز مستخبي");
  });
  it("أول صفحة محدودة، والباقي بييجي من بحث السيرفر على كل الصفوف", () => {
    assert.ok(stockBlock.includes(".limit(SALE_STOCK_PAGE)"), "أول تحميل لازم يكون صفحة محددة");
    assert.ok(stockBlock.includes("async function saleServerSearch("), "بحث السيرفر ناقص");
    assert.ok(stockBlock.includes(".or('name.ilike.' + like + ',barcode.ilike.' + like)"), "بحث السيرفر لازم يبحث بالاسم والباركود");
    assert.ok(stockBlock.includes("if (seq !== __saleSearchSeq) return null;"), "لازم حماية من نتيجة قديمة اتأخرت");
    assert.ok(stockBlock.includes("saleStockMerge(r.data || [])"), "نتايج السيرفر لازم تتضاف لمخزن الشاشة عشان الاختيار يشتغل");
  });
  it("بحث السيرفر بيفلتر المحل ويقبل المحجوز", () => {
    const srv = seg("async function saleServerSearch(", "async function saleSearchQuery(");
    assert.ok(srv.includes("eq('shop_id', APP.shopId)"), "بحث السيرفر لازم يفلتر shop_id");
    assert.ok(srv.includes("in('status', ['available', 'reserved'])"), "بحث السيرفر لازم يقبل المتاح والمحجوز");
  });
  it("الكتابة في خانة الصنف بتروح لبحث السيرفر بعد الرسم المحلي", () => {
    assert.ok(html.includes("saleSearchQuery(qNow)"), "خانة الصنف لازم تنادي saleSearchQuery");
    const q = seg("async function saleSearchQuery(q)", "async function saleBarcodeLookup(");
    assert.ok(q.includes("saleSearchPaint(saleSearchMatches(q))"), "الرسم المحلي الفوري ناقص");
    assert.ok(q.includes("await saleServerSearch(q)"), "نداء السيرفر ناقص");
  });
  it("الباركود اللي بره الصفحة المحمّلة بيتجاب من السيرفر", () => {
    assert.ok(stockBlock.includes("async function saleBarcodeLookup("), "saleBarcodeLookup ناقصة");
    assert.ok(html.includes("if (!hit) hit = await saleBarcodeLookup(code);"), "زرار الباركود لازم يجرّب السيرفر");
  });
  it("لو التحميل فشل، الفاتورة بتقول كده صريح ومبتسيبش المخزن فاضي في صمت", () => {
    assert.ok(stockBlock.includes("if (r.error) return { error: r.error, rows: [] };"), "خطأ السيرفر لازم يرجع");
    assert.ok(openBlock.includes("تعذر تحميل المخزن"), "رسالة الخطأ لازم تظهر للمستخدم");
  });
});

describe("فلتر التصنيف في فاتورة البيع", () => {
  const catBlock = seg("function saleTreeCatOk(x)", "function purchTreeIds()");
  it("مش بيعتمد على عمود type (مش موجود في صفوف المخزن في القاعدة)", () => {
    assert.ok(!catBlock.includes("x.type"), "x.type مش بيتجاب في استعلام المخزن — الاعتماد عليه بيخفي كل الأصناف");
    assert.ok(catBlock.includes("x.name"), "المطابقة لازم تكون بالاسم");
  });
  it("اختيار التصنيف بيتصفّر مع كل فتحة للشاشة (مفيش فلتر قديم معلّق)", () => {
    assert.ok(/\['saleTreeRoot', 'saleTreeParent', 'saleTreeChild'\]\.forEach\(function \(id\) \{ var el = document\.getElementById\(id\); if \(el\) el\.value = ''; \}\)/.test(openBlock), "تصفير قوائم التصنيف عند الفتح ناقص");
    assert.ok(openBlock.includes("fillTreeSelects(document.getElementById('saleTreeRoot')"), "القوائم لازم تتعمر من جديد بعد التصفير");
  });
  it("لما مفيش نتايج والتصنيف مختار، الرسالة بتقول ده بدل «مفيش صنف بالمخزن»", () => {
    assert.ok(html.includes("مفيش صنف في التصنيف المختار"), "رسالة التصنيف المختار ناقصة");
  });
});

describe("القطعة المحجوزة: بتبان في البحث ومبتتباعش", () => {
  it("نتيجة البحث بتوضح إن القطعة محجوزة", () => {
    assert.ok(/hit-meta[\s\S]{0,400}محجوز/.test(html), "علامة «محجوز» في نتيجة البحث ناقصة");
  });
  it("الإضافة بترفض القطعة المحجوزة برسالة واضحة", () => {
    const addBlock = seg("function saleAddById(id)", "/* ── تعديل المصنعية");
    assert.ok(addBlock.includes("it.status !== 'available'"), "منع بيع المحجوز ناقص");
    assert.ok(addBlock.includes("فك الحجز الأول"), "رسالة منع بيع المحجوز ناقصة");
  });
});

describe("عمود الحذف في جدول الفاتورة", () => {
  it("رأس عمود الحذف بقى ليه عنوان بدل خانة فاضية", () => {
    assert.ok(html.includes("}).join('') + '<th>حذف</th>';"), "عنوان عمود الحذف ناقص");
    assert.ok(!html.includes("}).join('') + '<th></th>';"), "الخانة الفاضية لسه موجودة");
  });
});
