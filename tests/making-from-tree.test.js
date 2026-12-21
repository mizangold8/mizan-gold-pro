"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function seg(from, to) {
  const a = html.indexOf(from);
  assert.ok(a > -1, "لازم نلاقي بداية المقطع: " + from);
  const b = html.indexOf(to, a + from.length);
  assert.ok(b > a, "لازم نلاقي نهاية المقطع: " + to);
  return html.slice(a, b);
}

describe("المصنعية: الشجرة افتراضي والصنف هو الأساس وقت البيع", () => {
  it("فيه دالة بتجيب مصنعية الشجرة للعيار", () => {
    assert.ok(html.includes("function treeMakingByKarat("), "دالة treeMakingByKarat ناقصة");
    const s = seg("function treeMakingByKarat(", "function saleAddById(");
    assert.ok(s.includes("makingRules"), "لازم تقرا قواعد المصنعية من الإعدادات");
  });
  it("البيع بياخد مصنعية الصنف، ولو صفر يرجع للشجرة", () => {
    const s = seg("function saleAddById(", "function saleMinMakingPerG(");
    assert.ok(s.includes("it.making_per_g"), "مصنعية الصنف لازم تكون الأساس");
    assert.ok(s.includes("if (!(makingPerG > 0))"), "شرط الرجوع للشجرة لما الصنف بصفر ناقص");
    assert.ok(s.includes("treeMakingByKarat(k)"), "الرجوع لازم يكون لقيمة الشجرة لنفس العيار");
  });
  it("الشراء بيعبي المصنعية من الشجرة لو سطر الشراء مفيهوش قيمة", () => {
    const s = seg("var rows = purch.lines.map(", "var r = await SB.from('inventory_items').insert(rows)");
    assert.ok(s.includes("mkRow"), "حساب المصنعية لسطر الشراء ناقص");
    assert.ok(s.includes("treeMakingByKarat(x.karat)"), "الرجوع لقيمة الشجرة في الشراء ناقص");
    assert.ok(s.includes("making_per_g: mkRow"), "الحفظ لازم يستخدم القيمة المحسوبة");
  });
  it("تعديل مصنعية القطعة بيفضل للقطعة بس ومش بيكتب على الشجرة", () => {
    const s = seg("function saleApplyMaking(", "function saleRender(");
    assert.ok(s.includes("it.making_value"), "تعديل قيمة المصنعية للقطعة ناقص");
    assert.ok(!s.includes("settingsSet("), "التعديل مينفعش يكتب على إعدادات المحل/الشجرة");
    assert.ok(!s.includes("makingRules"), "التعديل مينفعش يلمس قواعد الشجرة");
  });
});

describe("شاشة إدخال الصنف: فصوص الألماظ قبل زرار الحفظ", () => {
  it("قسم الفصوص بعد بيانات الصنف والأجور، وقبل زرار الحفظ (طلب عادل: تتحفظ مع القطعة)", () => {
    const item = html.indexOf('id="sec-item"');
    const making = html.indexOf('id="sec-making"');
    const dm = html.indexOf('id="diamondsBlock"');
    const save = html.indexOf('id="saveBtn"');
    assert.ok(item > -1 && making > item, "بيانات الصنف ثم الأجور والمصنعية");
    assert.ok(dm > making, "الفصوص لازم تيجي بعد الأجور والمصنعية");
    assert.ok(save > dm, "الفصوص لازم تيجي قبل زرار الحفظ");
    assert.ok(dm < html.indexOf('</form>'), "الفصوص جوه الفورم فبتتحفظ مع القطعة");
  });
  it("الفصوص قسم مستقل بكارت زي باقي الأقسام", () => {
    assert.ok(html.includes('<section class="card grp" id="diamondsBlock"'), "الفصوص لازم يبقى قسم كارت مستقل");
  });
});
