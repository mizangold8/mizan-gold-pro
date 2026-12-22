"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const ver = JSON.parse(fs.readFileSync(path.join(root, "version.json"), "utf8"));

function sliceBetween(a, b) {
  const i = html.indexOf(a);
  assert.ok(i > -1, "مش لاقي: " + a);
  const j = html.indexOf(b, i);
  assert.ok(j > i, "مش لاقي نهاية: " + b);
  return html.slice(i, j);
}
function mobile599Block() {
  const i = html.indexOf("@media (max-width:599px){");
  assert.ok(i > 0, "مفيش بلوك 599");
  return html.slice(i, i + 2600);
}

describe("الشريط العلوي على الموبايل سطرين من غير تراكب — v250", () => {
  it("الشريط بيلف على سطرين ومفيش سكرول أفقي عليه", () => {
    const b = mobile599Block();
    assert.ok(b.includes("#groupBar{flex-wrap:wrap!important"), "الشريط مش بيلف على سطرين");
    assert.ok(!b.includes("#groupBar{flex-wrap:nowrap"), "الشريط لسه سطر واحد مضغوط");
    assert.ok(!b.includes("overflow-x:auto!important;overflow-y:hidden!important;white-space:nowrap"), "الشريط لسه بيسكرول أفقي");
  });
  it("شيب الأسعار وزرار الاعتماد جوه سطر أول مضبوط: الشيب بيصغر والاعتماد ثابت", () => {
    const b = mobile599Block();
    assert.ok(b.includes("#groupBar #priceStrip{order:2"), "الشيب مش في السطر الأول");
    assert.ok(b.includes("min-width:0!important"), "الشيب مش بيصغر على الشاشة الضيقة");
    assert.ok(b.includes("#priceStrip #priceAdoptBtn{flex:0 0 auto!important"), "زرار الاعتماد مش ثابت العرض");
    assert.ok(b.includes("#groupBar #logoutTop{order:3"), "خروج مش في السطر الأول");
    assert.ok(b.includes("margin-inline-start:auto!important"), "خروج مش مدفوع على الشمال");
  });
  it("الفاصل بين السطرين موجود والترتيب بعده ☰ ثم الأقسام", () => {
    const b = mobile599Block();
    assert.ok(b.includes("#groupBar::after{content:'';flex:0 0 100%;height:0;order:4}"), "مفيش فاصل السطرين");
    assert.ok(b.includes("#groupBar #navToggle{order:5"), "☰ مش في السطر التاني");
    assert.ok(b.includes("#groupBar #groupsBox{order:7"), "الأقسام مش في السطر التاني");
  });
  it("فاصل الشيب نفسه في مكانه: شراء ثم الفاصل ثم بيع ثم اعتماد", () => {
    assert.ok(html.includes('body:not(.mz-side) #groupBar #priceStrip>div[style*="width:1px"]{order:2}'), "فاصل الشيب مش مرتب");
    assert.ok(html.includes("align-items:stretch;gap:6px;padding:0;border-radius:10px;"), "الشيب من غير فجوة بين العناصر");
  });
});

describe("الشريط الجانبي على الكمبيوتر من غير سكرول أفقي — v250", () => {
  it("وضع mz-side بيمنع السكرول الأفقي وبيصفر هامش زرار أسعار الذهب", () => {
    assert.ok(html.includes("body.mz-side #groupBar{overflow-x:hidden!important}"), "مفيش منع سكرول أفقي للشريط الجانبي");
    assert.ok(html.includes("body.mz-side #groupBar #connGoldBtn{margin-inline:0!important"), "هامش زرار أسعار الذهب لسه بيطلع بره");
  });
});

describe("جدول الأصناف على الموبايل بيتسحب جوه حاويته — v250", () => {
  it("حاوية جدول المخزن بتسكرول أفقي والجدول يفضل جدول بعرضه الأدنى", () => {
    assert.ok(html.includes("#stkModal .tbl-scroll{overflow-x:auto!important"), "حاوية جدول الأصناف مش بتسكرول");
    assert.ok(html.includes("#stkModal table{display:table!important;min-width:620px!important"), "جدول الأصناف مش محتفظ بعرضه الأدنى");
  });
  it("الجدول نفسه لسه فيه أعمدة الحالة والباركود والتاريخ في الترويسة", () => {
    const part = sliceBetween("function stockModal()", "document.body.appendChild(m);");
    assert.ok(part.includes("الحالة") && part.includes("الباركود") && part.includes("تاريخ الإدخال"), "أعمدة الحالة/الباركود/التاريخ ناقصة");
    assert.ok(part.includes("min-width:620px"), "الجدول مش معرّف بعرض أدنى");
  });
});

describe("مربعات الأبونيه متناسقة وعلى قدها — v250", () => {
  it("المودال له سقف عرض 760 مش بعرض الشاشة كلها", () => {
    const part = sliceBetween("function vchModal()", "document.getElementById('vchClose')");
    assert.ok(part.includes("max-width:760px"), "مودال الأبونيه لسه بعرض الشاشة");
  });
  it("الترويسة أعمدة مخصوصة: كود قصير، رقم سند، تاريخ، واسم بياخد الباقي", () => {
    assert.ok(html.includes("#vchModal .vch-head{display:grid;grid-template-columns:72px 104px 128px minmax(190px,1fr)"), "أعمدة الترويسة مش مضغوطة للمحتوى");
    const part = sliceBetween("function vchModal()", "document.getElementById('vchClose')");
    const code = part.indexOf('id="vchPartyCode"');
    const no = part.indexOf('id="vchNo"');
    const date = part.indexOf('id="vchDate"');
    const name = part.indexOf('id="vchPartyName"');
    assert.ok(code > -1 && no > code && date > no && name > date, "ترتيب الترويسة اتكسر");
  });
  it("سطر الإدخال صفين: أرقام فوق ونصوص تحت، واختيار أساس الفيه جنب الفيه نفسه", () => {
    assert.ok(html.includes("#vchModal .vch-rowA{display:grid;grid-template-columns:88px 58px 54px minmax(150px,1.15fr) minmax(100px,.85fr)"), "صف الأرقام مش مخصوص");
    assert.ok(html.includes("#vchModal .vch-rowB{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1.25fr) minmax(0,1fr)"), "صف النصوص مش مخصوص");
    const part = sliceBetween("function vchModal()", "document.getElementById('vchClose')");
    assert.ok(!part.includes("vch-g8"), "المودال لسه بيستعمل شبكة ٨ أعمدة متساوية");
    const fee = part.indexOf('id="vchF"');
    const basis = part.indexOf('id="vchBasis"');
    const cash = part.indexOf('id="vchC"');
    assert.ok(fee > -1 && basis > fee && cash > basis, "اختيار أساس الفيه مش جنب الفيه");
    assert.ok(part.includes("vch-fee"), "الفيه والاختيار مش في صف واحد");
  });
  it("المدفوع وقت الاستلام في صف الملاحظات بعرض ثابت مش بعرض الشاشة", () => {
    assert.ok(html.includes("#vchModal .vch-head2{display:grid;grid-template-columns:minmax(0,1fr) 212px"), "صف الملاحظات/المدفوع مش مضبوط");
  });
  it("على الموبايل الشبكات بتتجمع لعمودين من غير ما خانة تضيع", () => {
    assert.ok(html.includes("#vchModal .vch-head{grid-template-columns:1fr 1fr}"), "ترويسة الموبايل مش عمودين");
    assert.ok(html.includes("#vchModal .vch-rowA{grid-template-columns:1fr 1fr}"), "صف الأرقام على الموبايل مش عمودين");
    assert.ok(html.includes("#vchModal .vch-rowB .vch-f:nth-child(3){grid-column:1/-1}"), "خانة تعريف الموبايل مش بعرض كامل");
  });
});

describe("زر استلام الأبونيه يعرض حالة الحفظ فورًا — v256", () => {
  it("يعرض بداية الحفظ والنتيجة أو الخطأ بطريقة مقروءة", () => {
    assert.ok(html.includes("id=\"vchMsg\" role=\"status\" aria-live=\"assertive\""));
    assert.ok(html.includes("vchMsg('بدأ حفظ السند…', true)"));
    assert.ok(html.includes("catch (eSave) { vchMsg('تعذر إكمال الحفظ:"));
  });
});

describe("حفظ الأبونيه يرسل اسم الجهة المطلوب في قاعدة البيانات — v257", () => {
  it("يحفظ اسم جهة الأبونيه في customer_name غير القابل لـNULL", () => {
    const save = sliceBetween("async function vchSave()", "async function vchShowList()");
    assert.ok(save.includes("customer_name: vp.name || 'جهة الأبونيه'"));
    assert.ok(!save.includes("customer_name: null"));
  });
});

describe("جدول الاستلام واضح والتمرير طبيعي — v255", () => {
  it("صفوف الأصناف مقروءة ومضغوطة بدون تمرير داخلي للجدول", () => {
    assert.ok(html.includes("#vchModal table.vch-tbl th{padding:6px 5px;font-size:11px}"));
    assert.ok(html.includes("#vchModal table.vch-tbl td{padding:5px 5px;font-size:11.5px;line-height:1.25}"));
    assert.ok(html.includes("#vchModal .vch-tblwrap{overflow-x:auto;overflow-y:visible}"));
  });
  it("محتوى الاستلام يتمرر طبيعيًا داخل الشاشة", () => {
    assert.ok(html.includes("#vchModal>div{display:flex;flex-direction:column;max-height:calc(100vh - 24px);overflow-y:auto}"));
    assert.ok(html.includes("class=\"vch-actions\""));
  });
});

describe("ختم البناء ورقم النسخة متطابقين ومش في المستقبل — v250", () => {
  it("الختم الزمني في الصفحة يساوي version.json وهو وقت البناء الفعلي", () => {
    const m = html.match(/var BUILD = '([^']+)'/);
    assert.ok(m, "BUILD مش موجود");
    assert.equal(m[1], ver.build);
    const parts = m[1].split(" ");
    assert.equal(parts.length, 2, "الختم مش بصيغة تاريخ ووقت");
    const [y, mo, d] = parts[0].split("-").map(Number);
    const [hh, mm] = parts[1].split(":").map(Number);
    const built = new Date(y, mo - 1, d, hh, mm);
    assert.ok(!isNaN(built.getTime()), "الختم مش تاريخ صالح");
    assert.ok(built.getTime() <= Date.now() + 60000, "الختم في المستقبل: " + m[1]);
    assert.equal(ver.version, "260");
  });
});
