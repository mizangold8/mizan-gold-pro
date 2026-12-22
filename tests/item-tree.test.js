"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const GM = require(path.join(__dirname, "..", "gold-math.js"));
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function seg(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > -1, "لازم نلاقي بداية المقطع: " + from);
  const b = to ? html.indexOf(to, a + from.length) : -1;
  assert.ok(!to || b > a, "لازم نلاقي نهاية المقطع: " + to);
  return html.slice(a, to ? b : undefined);
}

function settingsSeg() {
  return seg("function settingsModal()", "async function loadAccts");
}

describe("قاعدة المصنعية الثابتة: الأعمق أولًا ثم العيار الدقيق (بالقروش)", () => {
  const rules = [
    { nodeId: "g1", karat: "", cents: 10000 },      // الجد: أي عيار 100 ج.م
    { nodeId: "p1", karat: "21", cents: 20000 },    // الأب عيار 21: 200 ج.م
    { nodeId: "c1", karat: "18", cents: 30000 },    // الابن عيار 18: 300 ج.م
    { nodeId: "c2", karat: "", cents: 5000 }        // ابن تاني: أي عيار 50 ج.م
  ];
  it("الابن بالعيار الدقيق بيكسب", () => {
    assert.equal(GM.findMakingRuleCents(rules, ["g1", "p1", "c1"], "18"), 30000);
  });

  describe("الحد الأدنى للمصنعية على عقدة الشجرة والعيار", () => {
    const rules = [
      { nodeId: "g1", karat: "", cents: 10000, minCents: 8000 },
      { nodeId: "p1", karat: "21", cents: 20000, minCents: 15000 },
      { nodeId: "c1", karat: "18", cents: 30000, minCents: 25000 }
    ];
    it("يطبق الحد الأدنى لنفس قاعدة العقدة والعمق الأعمق", () => {
      assert.equal(GM.findMinMakingRuleCents(rules, ["g1", "p1", "c1"], "18"), 25000);
      assert.equal(GM.findMinMakingRuleCents(rules, ["g1", "p1", "c1"], "21"), 15000);
    });
    it("أي عيار يرث الحد الأدنى من العقدة الأقرب", () => {
      assert.equal(GM.findMinMakingRuleCents(rules, ["g1", "p1", "c1"], "22"), 8000);
    });
    it("القواعد القديمة من غير حد أدنى ترجع صفر أو null بدون مسار", () => {
      assert.equal(GM.findMinMakingRuleCents([{ nodeId: "g1", karat: "", cents: 10000 }], ["g1"], "21"), 0);
      assert.equal(GM.findMinMakingRuleCents(rules, [], "21"), null);
    });
  });
  it("لو الابن معندوش قاعدة للعيار، قاعدة الأب للعيار بتتاخد", () => {
    assert.equal(GM.findMakingRuleCents(rules, ["g1", "p1", "c1"], "21"), 20000);
  });
  it("قاعدة أي عيار عند الابن بتكسب قاعدة الأب الدقيقة (العمق أولًا)", () => {
    assert.equal(GM.findMakingRuleCents(rules, ["g1", "p1", "c2"], "21"), 5000);
  });
  it("لو مفيش أي قاعدة في المسار بيرجع null", () => {
    assert.equal(GM.findMakingRuleCents(rules, ["gx", "px"], "21"), null);
    assert.equal(GM.findMakingRuleCents([], ["g1"], "21"), null);
    assert.equal(GM.findMakingRuleCents(rules, [], "21"), null);
  });
  it("مصنعية صفر قاعدة صالحة وبترجع 0 مش null", () => {
    assert.equal(GM.findMakingRuleCents([{ nodeId: "g1", karat: "21", cents: 0 }], ["g1"], "21"), 0);
  });
  it("عيارات الفضة النصية بتطابق زيها", () => {
    assert.equal(GM.findMakingRuleCents([{ nodeId: "g1", karat: "925", cents: 7500 }], ["g1"], "925"), 7500);
    assert.equal(GM.findMakingRuleCents([{ nodeId: "g1", karat: "925", cents: 7500 }], ["g1"], "999"), null);
  });
});

describe("شجرة الأصناف في الإعدادات: جد ← أب ← ابن لكل محل", () => {
  it("التنسيق الاحترافي موحّد وعرض الإعدادات يتسع للنظام", () => {
    assert.ok(html.includes("مظهر موحّد احترافي"), "نمط الواجهة الموحد ناقص");
    assert.ok(html.includes("min-height:44px"), "ارتفاع الحقول الموحد ناقص");
    assert.ok(html.includes("max-width:calc(100vw - 32px)"), "لوحة الإعدادات العريضة غير مضبوطة");
  });
  it("قسم الشجرة موجود في الإعدادات (إضافة تحت أب/جد + قائمة)", () => {
    const m = settingsSeg();
    assert.ok(m.includes("التصنيفات (رئيسي ← فرعي ← أدق)"), "عنوان قسم الشجرة/التصنيفات ناقص");
    for (const id of ["setTreeParent", "setTreeName", "setTreeAdd", "treeList", "setTreeMsg"]) {
      assert.ok(m.includes('id="' + id + '"'), id + " ناقص في قسم الشجرة");
    }
    assert.ok(html.includes("s.itemTree"), "الشجرة لازم تتحفظ في إعدادات المحل (itemTree)");
  });
  it("واجهة نوع المشغولات القديمة مش موجودة مع الشجرة لكن بيانات workTypes القديمة محفوظة للتوافق", () => {
    const m = settingsSeg();
    assert.ok(!m.includes('id="wtName"'), "واجهة نوع المشغولات القديمة لازم تتشال");
    assert.ok(!m.includes('نوع المشغولات'), "عنوان إدارة أنواع المشغولات القديم لازم يتشال");
    assert.ok(html.includes("workTypes"), "بيانات الأنواع القديمة لازم تفضل في التخزين للتوافق");
  });
  it("الإعدادات تحتوي تفريغ محمي لبيانات المحل من غير حذف بيانات الجلسة", () => {
    const m = settingsSeg();
    assert.ok(m.includes('id="setResetData"'), "زر التفريغ لازم يكون في الإعدادات");
    assert.ok(m.includes("تأكيد نهائي"), "التفريغ لازم يتطلب تأكيدًا واضحًا");
    assert.ok(m.includes("التأكيد الثاني"), "التفريغ لازم يتطلب تأكيدًا ثانيًا");
    assert.ok(m.includes("preserveAuth"), "التفريغ لازم يحافظ على مفاتيح الجلسة");
  });
  it("قسم المصنعية الثابتة موجود (نوع + عيار + مبلغ) وبيحفظ بالقروش", () => {
    const m = settingsSeg();
    assert.ok(m.includes("مصنعية ثابتة"), "عنوان قسم المصنعية الثابتة ناقص");
    for (const id of ["setRuleNode", "setRuleKarat", "setRuleAmount", "setRuleMinAmount", "setRuleAdd", "ruleList"]) {
      assert.ok(m.includes('id="' + id + '"'), id + " ناقص في قسم المصنعية الثابتة");
    }
    assert.ok(m.includes("egpToCentsExact"), "مبلغ المصنعية لازم يتحول لقروش بالحساب الدقيق");
    assert.ok(html.includes("s.makingRules"), "القواعد لازم تتحفظ في إعدادات المحل (makingRules)");
  });
  it("حفظ الشجرة/القواعد بيحدّث شاشة إدخال الصنف فورًا (itemTreeChanged)", () => {
    assert.ok(html.includes("itemTreeChanged"), "لازم حدث itemTreeChanged يربط الإعدادات بنموذج الصنف");
    assert.ok(html.includes("refreshItemTreeOptions"), "لازم دالة تحديث قوائم الشجرة في نموذج الصنف");
  });
});

describe("نموذج إدخال الصنف: اختيار جد/أب/ابن ووصف اختياري في الآخر ومصنعية مستدعاة", () => {
  it("فيه تلات قوائم شجرة (treeRoot/treeParent/treeChild) في بيانات الصنف", () => {
    for (const id of ["treeRoot", "treeParent", "treeChild"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " ناقصة في نموذج الصنف");
    }
    assert.ok(html.includes("data-field=\"treeRoot\""), "خانة الجد لازم مربوطة بالتحقق");
  });
  it("اسم الصنف من الشجرة بس: مفيش اسم بيتكتب بالإيد لما الشجرة شغالة", () => {
    assert.ok(html.includes("function composedItemName("), "لازم دالة تركيب اسم الصنف من مسار الشجرة");
    const c = seg("function composedItemName() {", "function refreshComposedItemNamePreview()");
    assert.ok(c.includes("var path = treePathNames().join(' - ')") && c.includes("return path;"), "الاسم لازم ييجي من مسار الشجرة");
    assert.ok(!c.includes("— ' + d"), "مفيش وصف بيتضاف للاسم بالإيد");
    const r = seg("function refreshItemTreeOptions() {", "window.refreshItemTreeOptions");
    assert.ok(r.includes("nameField.style.display = treeOn ? 'none' : ''"), "خانة الاسم لازم تختفي لما الشجرة شغالة");
    const v = seg("function validate() {", "function statusLabel(");
    assert.ok(v.includes("composedItemName"), "التحقق لازم يستخدم الاسم المركب");
  });
  it("شاشة إدخال الصنف مجموعات بتتفتح وتتقفل في شاشة واحدة", () => {
    for (const id of ["sec-item", "sec-making", "sec-source", "calcCard", "diamondsBlock", "listCard"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " ناقصة");
    }
    /* طلب عادل: بيانات الصنف والأجور والمصنعية ثابتين مفتوحين، واللي بيتفتح ويتقفل بس المصدر والفصوص */
    assert.ok(html.includes('class="grp-head grp-fixed"'), "الأقسام الثابتة لازم تبقى grp-fixed");
    assert.ok(!/class="grp-head" aria-expanded="true" data-grp-toggle><span class="dot"><\/span><span class="grp-t">بيانات الصنف/.test(html), "بيانات الصنف متتقفلش");
    assert.ok(html.includes("data-open=\"0\""), "لازم توجد مجموعات مقفولة افتراضيًا");
    assert.ok(html.includes('[data-grp-toggle]'), "سكربت فتح وقفل المجموعات ناقص");
  });
  it("حذف عقدة الشجرة بيشيل علاقتها: قواعد المصنعية وأصناف المخزن المرتبطة", () => {
    const s = seg("if (treeBox) treeBox.onclick", "var setTreeAddBtn");
    assert.ok(s.includes("treePathNamesOf"), "لازم حساب مسار العقدة قبل الحذف");
    assert.ok(s.includes("inventory_items"), "لازم معرفة الأصناف المرتبطة بالعقدة");
    assert.ok(s.includes("confirm("), "الحذف لازم يتأكد قبل ما يشيل العلاقة");
    assert.ok(s.includes("makingRules"), "قواعد المصنعية المرتبطة لازم تتشال مع العقدة");
  });
  it("اسم الصنف الناتج من الشجرة ظاهر ويتحدث مع الاختيار والوصف", () => {
    assert.ok(html.includes('id="treeNamePreview"'), "معاينة الاسم الناتج من الشجرة ناقصة");
    const preview = seg("function refreshComposedItemNamePreview()", "function applyTreeMakingRule(");
    assert.ok(preview.includes("composedItemName()"), "المعاينة لازم تستخدم الاسم المركب نفسه");
    assert.ok(html.includes("els.name.addEventListener('input', refreshComposedItemNamePreview)"), "تغيير الوصف لازم يحدث المعاينة");
    const treeEvents = seg("if (els.treeRoot) els.treeRoot.addEventListener", "/* تغيير العيار/المعدن");
    assert.ok(treeEvents.includes("refreshComposedItemNamePreview"), "اختيار عقد الشجرة لازم يحدث المعاينة");
  });
  it("نموذج الإدخال واحد على الشاشة ولا توجد نافذة إدخال مكررة", () => {
    assert.equal((html.match(/id="itemForm"/g) || []).length, 1, "يجب أن يبقى نموذج إدخال واحد");
    assert.ok(!html.includes("itemModal"), "نافذة إدخال الأصناف المكررة لازم تتشال");
    assert.ok(!html.includes("addItemBtn"), "زر فتح نموذج إدخال مكرر لازم يتشال");
    assert.ok(!html.includes("window.openItemModal"), "لازم مايبقاش فيه ربط لنافذة إدخال منفصلة");
  });
  it("حقول الإدخال تصطف في شبكة مرنة وتبقى حقول المعدن والعيار ضمن الصفوف", () => {
    assert.ok(html.includes("#itemForm #sec-item .fields{grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr))"), "شبكة الحقول المتجاوبة ناقصة");
    assert.ok(html.includes('#itemForm #sec-item .field[data-field="karat"],#itemForm #sec-item .field[data-field="metal"]{grid-column:auto'), "حقلا المعدن والعيار لا يجب أن يفرضا صفًا كاملًا");
  });
  it("اختيار النوع/العيار بيستدعي المصنعية الثابتة جوه خانة المصنعية (وقابلة للتعديل)", () => {
    assert.ok(html.includes("function applyTreeMakingRule("), "لازم دالة استدعاء المصنعية الثابتة");
    const s = seg("function applyTreeMakingRule(", "function refreshItemTreeOptions(");
    assert.ok(s.includes("findMakingRuleCents"), "الاستدعاء لازم يستخدم قاعدة العمق في GoldMath");
    assert.ok(s.includes("els.making.value"), "المصنعية لازم تتعبى في خانة المصنعية نفسها (قابلة للتعديل بعدها)");
  });
  it("الحفظ بيحفظ الاسم المركب من الشجرة", () => {
    const s = seg("var savedName = ", "var row = {");
    assert.ok(s.includes("composedItemName"), "اسم الحفظ لازم ييجي من composedItemName");
  });
});

describe("الشجرة كاملة في شاشات الفواتير (بيع وشراء)", () => {
  it("فاتورة البيع: قوائم الشجرة التلاتة جوه كارت اختيار الصنف وبتفلتر النتائج بالتصنيف", () => {
    for (const id of ["saleTreeRoot", "saleTreeParent", "saleTreeChild"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " ناقصة في كارت اختيار صنف البيع");
    }
    const s = seg("function saleSearchMatches(", "function saleSearchRender()");
    assert.ok(s.includes("saleTreeCatOk"), "بحث البيع لازم يفلتر بمسار الشجرة المختار");
    assert.ok(html.includes("كل الأصناف") || html.includes("جد — كل الأنواع") || html.includes("كل الشجرة"), "لازم خيار يلغي فلتر الشجرة ويرجع الكل");
  });
  it("فاتورة الشراء: قوائم الشجرة بتركّب اسم البند من المسار", () => {
    for (const id of ["purchTreeRoot", "purchTreeParent", "purchTreeChild"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " ناقصة في فاتورة الشراء");
    }
    assert.ok(html.includes("function purchComposedName("), "لازم دالة تركيب اسم بند الشراء من الشجرة");
  });
});
