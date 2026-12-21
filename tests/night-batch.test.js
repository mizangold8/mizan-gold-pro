"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("دفعة الليل: الثيم، الموبايل، هيدر الأسعار، تعديل الصنف", () => {
  it("الثيم: اختيار الجهاز أسبق من قيمة المحل فمفيش قلب بعد refresh", () => {
    const i = html.indexOf("async function loadTheme()");
    const block = html.slice(i, i + 900);
    assert.ok(block.includes("__localTheme"), "لازم نقرا اختيار الجهاز قبل قيمة المحل");
    assert.ok(/&& !__localTheme/.test(block), "قيمة المحل متطبّقش لو فيه اختيار محفوظ على الجهاز");
  });
  it("إعدادات الموبايل: القائمة الجانبية شريط فوق واللوحة بعرض الشاشة", () => {
    const i = html.indexOf("function mizanSettingsShellCss()");
    const block = html.slice(i, i + 7000);
    assert.ok(block.includes("@media (max-width:700px)"), "لازم media query للموبايل في شل الإعدادات");
    assert.ok(block.includes("flex-direction:column!important"), "الشل لازم يبقى عمود واحد على الموبايل");
    assert.ok(block.includes(".mz-set-rail{width:100%!important"), "القائمة الجانبية تاخد عرض الشاشة كشريط");
  });
  it("شريط الأسعار: الشراء يمين والبيع شمال", () => {
    const i2 = html.indexOf('function buildPriceStrip(');
    const block = html.slice(i2, i2 + 3500);
    const buy = block.indexOf('>شراء عيار 21<');
    const sell = block.indexOf('>بيع عيار 21<');
    assert.ok(buy > -1 && sell > -1, "عناصر شريط الأسعار ناقصة");
    assert.ok(buy < sell, "الشراء لازم ييجي قبل البيع (يمين في RTL)");
  });
  it("زرار أسعار الذهب ملزوق في النقطة الخضراء وظاهر على كل المقاسات", () => {
    assert.ok(html.includes("connGoldBtn"), "الزرار لازم يتزرع جنب النقطة الخضراء");
    assert.ok(html.includes("dot.parentNode.insertBefore(cg, dot.nextSibling)"), "الزرار لازم يبقى جار النقطة");
    assert.ok(html.includes("setProperty('background', '#f6d36b', 'important')"), "الزرار ذهبي بنص أسود");
    assert.ok(!html.includes('id="tbGoldBtn"'), "زرار الهيدر المخفي لازم يتشال");
    assert.ok(!html.includes('id="stripGoldBtn"'), "مفيش زرار مكرر في شريط الأسعار");
  });
  it("تعديل صنف موجود: مصنعية وحد أدنى بيتحفظوا على الصنف ده بس", () => {
    assert.ok(html.includes("function itemEditOpen("), "مودال تعديل الصنف ناقص");
    const i = html.indexOf("async function itemEditSave()");
    const block = html.slice(i, i + 900);
    assert.ok(block.includes("making_per_g") && block.includes("min_making_per_g"), "الحفظ لازم يشمل المصنعية والحد الأدنى");
    assert.ok(block.includes(".eq('id', id)"), "التحديث لازم يكون للصنف المحدد بس");
    assert.ok(!block.includes("makingRules"), "التعديل مينفعش يلمس الشجرة");
    assert.ok(html.includes('data-stkedit'), "زرار التعديل في قائمة المخزن ناقص");
  });
});

describe("الموبايل: القايمة المنسدلة بتتقفل قبل شاشة الإعدادات", () => {
  it("settingsModal بتقفل أي قايمة منسدلة مفتوحة", () => {
    const i = html.indexOf("function settingsModal()");
    const block = html.slice(i, i + 400);
    assert.ok(block.includes("ddClose"), "لازم نقفل القايمة المنسدلة عند فتح الإعدادات");
  });
});

describe("التحديث: زرار بس، مفيش reload تلقائي (قرار 2026-12-21 22:10)", () => {
  it("مفيش تحديث تلقائي — الزرار هو الطريق الوحيد", () => {
    const i = html.indexOf("var BUILD =");
    const block = html.slice(i, i + 2600);
    assert.ok(!block.includes("gsAutoReload"), "لسه فيه تحديث تلقائي");
    assert.ok(block.includes("فيه تحديث جديد للبرنامج"), "زرار التحديث لازم يفضل");
    assert.ok(block.includes("b.onclick = hardRefresh"), "الزرار لازم ينادي hardRefresh عند الضغط");
  });
  it("ذاكرة الخدمة بتاخد السيطرة فورًا (skipWaiting + claim)", () => {
    const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");
    assert.ok(/self\.skipWaiting\(\)/.test(sw), "skipWaiting مطلوب عشان التحديث يمشي لوحده");
    assert.ok(/self\.clients\.claim\(\)/.test(sw), "clients.claim مطلوب");
  });
});

describe("البيع من تجار — المرحلة ١", () => {
  it("تشيك بوكس «البيع من تجار» في هيدر فاتورة البيع", () => {
    assert.ok(html.includes('id="saleFromTrader"'), "التشيك بوكس ناقص");
    assert.ok(html.includes("البيع من تجار"), "نص التشيك بوكس ناقص");
  });
  it("اسم التاجر ببحث من قايمة التجار المسجلين بس", () => {
    assert.ok(html.includes('id="saleTraderName"') && html.includes('id="saleTraderPick"'), "حقل التاجر وقايمة الاختيار ناقصين");
    assert.ok(html.includes("function saleTraderFilter("), "فلترة القايمة ناقصة");
    const i = html.indexOf("async function saleTradersFill()");
    const block = html.slice(i, i + 500);
    assert.ok(block.includes("from('traders')"), "القايمة لازم تيجي من جدول التجار");
  });
  it("الصنف يدوي (اسم + عيار + وزن) وزرار إضافة ينزل سطر", () => {
    assert.ok(html.includes('id="saleTrName"') && html.includes('id="saleTrKarat"') && html.includes('id="saleTrWeight"') && html.includes('id="saleTrAdd"'), "حقول الصنف اليدوي ناقصة");
    const i = html.indexOf("function saleTraderAdd()");
    const block = html.slice(i, i + 2800);
    assert.ok(block.includes("traderLine: true"), "السطر لازم يتعلم إنه من تاجر");
    assert.ok(block.includes("saleLineCents"), "السطر لازم يتحسب بسعر ومصنعية زي أي سطر");
    assert.ok(block.includes("trader_id"), "السطر لازم يتربط بالتاجر");
  });
  it("الحفظ بيسجل القطعة في المخزن «مباع» مربوطة بالتاجر من غير أي مبلغ", () => {
    const i = html.indexOf("var traderItems = sale.items.filter");
    const block = html.slice(i, i + 900);
    assert.ok(block.includes("status: 'sold'"), "القطعة لازم تتسجل مباعة");
    assert.ok(block.includes("[trader:"), "لازم علامة التاجر في الملاحظة");
    assert.ok(block.includes("making_per_g: 0"), "مفيش مبالغ من ناحية البيع");
  });
  it("صفحة التاجر بتعرض قطعه: الاسم والتاريخ والوزن والعيار", () => {
    const i = html.indexOf("async function trdItemsShow(");
    const block = html.slice(i, i + 1400);
    assert.ok(block.includes("entry_date") && block.includes("weight_g") && block.includes("karat"), "أعمدة قطع التاجر ناقصة");
    assert.ok(!block.includes("line_total"), "مفيش مبالغ في صفحة التاجر");
  });
  it("عنوان شاشة التجار من غير «والمسواقجي»", () => {
    assert.ok(!html.includes(">التجار والمسواقجي<"), "اللقب لسه في العنوان");
    assert.ok(html.includes(">التجار</div>"), "العنوان الجديد ناقص");
  });
});

describe("الثيم قبل أول رسم", () => {
  it("فيه سكربت مبكر بيحط كلاس الثيم من اختيار الجهاز قبل أي رسم", () => {
    const i = html.indexOf('<body>');
    const head = html.slice(i, i + 700);
    assert.ok(head.includes('goldshop_theme_v2'), "السكربت المبكر لازم يقرا اختيار الجهاز");
    assert.ok(head.includes("classList.toggle('dark'"), "لازم يحط كلاس الوضع الغامق قبل الرسم");
  });
});

describe("كشف الحساب من جوه شاشة العملاء", () => {
  it("صف العميل بيفتح كشف الحساب", () => {
    assert.ok(html.includes('data-custrow'), "صف العميل لازم يبقى قابل للضغط");
    const i = html.indexOf("async function custOpenStatement(");
    assert.ok(i > -1, "دالة فتح الكشف من العملاء ناقصة");
    const block = html.slice(i, i + 300);
    assert.ok(block.includes("crmOpen()"), "لازم تفتح شاشة كشف الحساب");
  });
  it("مفيش زرار/شاشة مستقلة لكشف الحساب", () => {
    assert.ok(!html.includes("crmNavBtn"), "زرار كشف الحساب المستقل لسه موجود");
    assert.ok(!html.includes("function addCrmEntry("), "addCrmEntry لسه موجودة");
    assert.ok(!html.includes("'كشف حساب عميل'"), "العنصر لسه في NAV_GROUPS");
  });
});

describe("إعدادات الموبايل: سكرول واحد للصفحة", () => {
  it("مفيش ارتفاع ثابت ولا سكرول جوّه اللوحة على الموبايل", () => {
    const i = html.indexOf("function mizanSettingsShellCss()");
    const block = html.slice(i, i + 7000);
    assert.ok(block.includes("#settingsModal .mz-set-shell{height:auto!important"), "الشل لازم يبقى ارتفاع تلقائي");
    assert.ok(block.includes("#settingsModal .mz-set-body{overflow:visible!important"), "مفيش سكرول جوّه اللوحة");
  });
});

describe("الأطراف: مداخل الأبونيه والمسوقجيه", () => {
  it("الأبونيه في القايمة، والمسوقجيه اتشالت (طلب عادل)", () => {
    assert.ok(html.includes("'الأبونيه', 'الفضة'"), "الأبونيه لازم يفضل في NAV_GROUPS");
    assert.ok(!html.includes("'الأبونيه', 'المسوقجيه'"), "«المسوقجيه» لازم تتشال من القايمة");
  });
  it("كل واحد بيفتح شاشة «تحت التنفيذ»", () => {
    const i = html.indexOf("function addPartyEntries(");
    const block = html.slice(i, i + 700);
    assert.ok(block.includes("aboNavBtn") && block.includes("msqNavBtn"), "المدخلين ناقصين");
    assert.ok(block.includes("partySoonModal("), "لازم يفتحوا شاشة الشغل المؤجل");
    assert.ok(html.includes("تحت التنفيذ"), "نص «تحت التنفيذ» ناقص");
  });
  it("عنوان شاشة التجار من غير «والمسواقجي»", () => {
    const i = html.indexOf("function trdModal()");
    const block = html.slice(i, i + 900);
    assert.ok(block.includes(">التجار</div>"), "عنوان شاشة التجار لازم يبقى «التجار»");
    assert.ok(!block.includes("والمسواقجي"), "اللقب لسه في عنوان الشاشة");
  });
  it("ترتيب الأطراف: العملاء، التجار، الأبونيه، الفضة", () => {
    const i = html.indexOf("label: 'الأطراف'");
    const block = html.slice(i, i + 200);
    const a = block.indexOf("'العملاء'"), b = block.indexOf("'التجار'"), c = block.indexOf("'الأبونيه'"), d = block.indexOf("'الفضة'");
    assert.ok(a > -1 && b > a && c > b && d > c, "الترتيب المطلوب مش مطبّق");
  });
});

describe("البيع من تجار: شريط عرضي والتاجر اختيار من القايمة", () => {
  it("صندوق التاجر سطر واحد عرضي مش طولي", () => {
    const i = html.indexOf('id="saleTraderBox"');
    const block = html.slice(i, i + 900);
    assert.ok(block.includes("display:flex;flex-wrap:wrap"), "الصندوق لازم يبقى صف عرضي");
    assert.ok(!block.includes("grid-template-columns:minmax(0,1fr)"), "مفيش ستاك طولي");
  });
  it("مفيش كتابة يدوي: لازم اختيار من القايمة", () => {
    assert.ok(html.includes("function saleTraderFilter("), "فلترة القايمة ناقصة");
    const i = html.indexOf("function saleTraderAdd()");
    const block = html.slice(i, i + 700);
    assert.ok(block.includes("t.id === sale.traderId"), "الإضافة لازم تتطلب تاجر مختار من القايمة");
  });
});

describe("شاشة التجار: إضافة تاجر من نافذة منبثقة", () => {
  it("زرار «إضافة تاجر» بيفتح نافذة الاسم والتليفون", () => {
    assert.ok(html.includes('id="trdAddBtn"'), "زرار إضافة تاجر ناقص");
    assert.ok(html.includes('id="trdAddModal"'), "نافذة الإضافة ناقصة");
    const i = html.indexOf("document.getElementById('trdAddBtn')");
    assert.ok(i > -1 && html.slice(i, i + 200).includes("style.display = 'flex'"), "الزرار لازم يفتح النافذة");
  });
});

describe("شاشة التجار: كروت + صفحة التاجر", () => {
  it("التجار بيظهروا كروت ودبل كليك يفتح الصفحة", () => {
    assert.ok(html.includes('id="trdCards"'), "حاوية الكروت ناقصة");
    assert.ok(html.includes('data-trcard'), "كروت التجار ناقصة");
    assert.ok(html.includes('ondblclick'), "دبل كليك لازم يفتح صفحة التاجر");
  });
  it("صفحة التاجر فيها «أنا عليه» والتفصيل بالجرام", () => {
    assert.ok(html.includes('id="trdBalance"'), "سطر الرصيد ناقص");
    const i = html.indexOf("var __cash = Number(t.cash || 0);");
    const block = html.slice(i, i + 700);
    assert.ok(block.includes("أنا عليه"), "نص الرصيد ناقص");
    assert.ok(block.includes("gold_g") && block.includes("scrap_g"), "تفصيل الجرامات ناقص");
  });
});

describe("صفحة التاجر: حركة بالجرام والنقدية في عمودين ليه/عليه", () => {
  it("جدول الحركات فيه ذهب/كسر/نقدية × ليه/عليه", () => {
    const i = html.indexOf("var sign = {};");
    assert.ok(i > -1, "خريطة اتجاه الحركة ناقصة");
    const block = html.slice(i, i + 2200);
    ['ذهب ليه','ذهب عليه','كسر ليه','كسر عليه','نقدية ليه','نقدية عليه'].forEach(function (h) {
      assert.ok(block.includes(h), "عمود ناقص: " + h);
    });
    assert.ok(block.includes("الصنف") && block.includes("التاريخ"), "الصنف والتاريخ ناقصين");
  });
});

describe("زرار أسعار الذهب: ذهبي بنص أسود في كل الأوضاع", () => {
  it("فيه قاعدة CSS بـ!important بتمنع أي أوفر رايد", () => {
    const i = html.indexOf("#connGoldBtn,#connGoldBtn:focus");
    assert.ok(i > -1, "قاعدة الزرار ناقصة");
    const block = html.slice(i, i + 220);
    assert.ok(block.includes("background:#f6d36b!important"), "الخلفية الذهبية لازم تكون !important");
    assert.ok(block.includes("color:#111!important"), "النص الأسود لازم يكون !important");
  });
});

describe("قايمة التجار بتحمّل حتى بدون الداتاليست", () => {
  it("saleTradersFill ما بترجعش قبل تحميل الأسماء", () => {
    const i = html.indexOf("async function saleTradersFill()");
    const block = html.slice(i, i + 600);
    assert.ok(block.indexOf("from('traders')") < block.indexOf("if (dl)"), "التحميل لازم يحصل قبل أي خروج");
    assert.ok(!block.includes("if (!dl) return;"), "الخروج المبكر بيمنع تحميل التجار");
  });
});

describe("زرار أسعار الذهب: ذهبي بنص أسود وملزوق جنب النقطة الخضراء", () => {
  it("قاعدة الخلفية الذهبية بتغلب قاعدة أزرار #groupBar", () => {
    assert.ok(html.includes("#groupBar #connGoldBtn,#groupBar #connGoldBtn:focus"), "محتاج تخصيص أعلى من #groupBar button");
    assert.ok(html.includes("background:#f6d36b!important;background-image:none!important"), "لازم نلغي التدرج الأزرق");
  });
  it("الزرار مش بياخد order على الديسكتوب (يفضل بين النقطة وسعر الشراء)", () => {
    const i = html.indexOf("cg.style.cssText");
    const line = html.slice(i, i + 220);
    assert.ok(!line.includes("order:4"), "order:4 بيرمي الزرار على الشمال في الديسكتوب");
    assert.ok(html.includes("@media (min-width:600px) and (max-width:700px){#groupBar #connGoldBtn{order:4!important}}"), "قاعدة 600-700 لسه محتاجة order:4");
  });
});

describe("الوضع الغامق: خانات الكتابة بيضا والكتابة سودا", () => {
  it("قاعدة mz-dark للـinput خلفية بيضا ونص غامق", () => {
    const i = html.indexOf("body.mz-dark input,body.mz-dark select,body.mz-dark textarea,");
    const block = html.slice(i, i + 400);
    assert.ok(block.includes("background:#f7fbff!important"), "الخلفية لازم تبقى لبني فاتح");
    assert.ok(block.includes("color:#2b1d05!important"), "الكتابة لازم تبقى سمراء غامقة");
    assert.ok(!block.includes("#123c57"), "الخلفية الكحلي القديمة لازم تتشال");
  });
  it("الـfocus كمان بيضا مش كحلي", () => {
    const i = html.indexOf("body.mz-dark input:focus,body.mz-dark select:focus");
    const block = html.slice(i, i + 320);
    assert.ok(block.includes("background:#fbfdff!important"), "الخلفية وقت التركيز لازم تفضل لبني فاتح");
  });
});

describe("خانات الكتابة بيضا في التلات أوضاع", () => {
  it("الذهبي والفاتح كمان خلفية بيضا ونص غامق", () => {
    const i = html.indexOf("body.mz-royal input,body.mz-royal select,body.mz-royal textarea,");
    const block = html.slice(i, i + 320);
    assert.ok(block.includes("background:#f7fbff!important"), "الذهبي: خلفية لبني فاتح");
    assert.ok(block.includes("color:#2b1d05!important"), "الذهبي: نص سمراء غامقة");
    assert.ok(!block.includes("#0f2c47"), "الخلفية الكحلي في الذهبي لازم تتشال");
    const j = html.indexOf("body.mz-light input,body.mz-light select,body.mz-light textarea,");
    assert.ok(j > -1 && html.slice(j, j + 320).includes("background:#f7fbff!important"), "الفاتح: خلفية لبني فاتح");
  });
});

describe("هيدر أسعار الذهب: العيار مكتوب «عيار 21» ومتوسّط", () => {
  it("صف 21 مكتوب «عيار 21» ومتوسّط، وباقي العيارات «عيار 24»/«عيار 18»", () => {
    assert.ok(html.includes('line-height:1.2">عيار 21</div>'), "العيار الأساسي لازم يبقى «عيار 21»");
    assert.ok(html.includes("line-height:1.2" + '">عيار ' + "' + k + '"), "باقي العيارات «عيار k»");
    assert.ok(!html.includes('21K</div>'), "الشكل اللاتيني 21K اتلغى بطلب عادل");
    const gp = html.slice(html.indexOf('async function gpLoad('), html.indexOf('async function gpLoad(') + 4200);
    const i = gp.indexOf('عيار 21</div>');
    const block = gp.slice(Math.max(0, i - 420), i);
    assert.ok(block.includes('text-align:center'), "خانة العيار لازم تكون متوسّطة");
  });
});

describe("سجل الأسعار وشيل عيار 22", () => {
  it("سجل الأسعار: مستخدم + وقت + سعر 21 + حذف، وبيتحمّل مع شاشة الأسعار", () => {
    assert.ok(html.includes("async function gpLogRender("), "دالة السجل ناقصة");
    const i = html.indexOf("async function gpLogRender(");
    const block = html.slice(i, i + 2600);
    assert.ok(block.includes("updated_by"), "لازم يظهر اسم المستخدم");
    assert.ok(block.includes("approved_at || x.created_at"), "لازم يظهر التاريخ والوقت");
    assert.ok(block.includes("data-gpdel"), "لازم يبقى فيه زرار حذف لكل سطر");
    assert.ok(block.includes(".delete()"), "الحذف لازم يتم على القاعدة");
    assert.ok(html.includes('<div id="gpLogBox"'), "صندوق السجل لازم يتحط تحت جدول الأسعار");
    assert.ok(html.includes("try { gpLogRender(); } catch (eLog) {}"), "السجل لازم يتحمّل مع الشاشة");
  });
  it("عيار 22 اتشال من كل الاختيارات والقوايم", () => {
    assert.ok(!html.includes('id="k22"'), "راديو 22 لازم يتشال");
    assert.ok(!html.includes('data-k="22"'), "بطاقة 22 في شريط الأسعار لازم تتشال");
    assert.ok(!html.includes('<option value="22">'), "خيار 22 في أي قايمة لازم يتشال");
    assert.ok(!html.includes("'24', '22'"), "قوايم العيارات لازم تبقى 24/21/18");
    assert.ok(!html.includes("[24, 22, 18]"), "حساب العيارات لازم 24/18");
  });
});

describe("قسم فصوص الألماظ: جوه الفورم قبل زرار الحفظ", () => {
  it("ترتيب الشاشة: فصوص الألماظ بعد الأجور والمصنعية وقبل حفظ الصنف", () => {
    const iForm = html.indexOf('<form id="itemForm"') > -1 ? html.indexOf('<form id="itemForm"') : html.indexOf('<form');
    const iDia = html.indexOf('id="diamondsBlock"');
    const iSave = html.indexOf('id="saveBtn"');
    const iWages = html.indexOf('data-field="wages"') > -1 ? html.indexOf('data-field="wages"') : html.indexOf('الأجور المدفوعة');
    assert.ok(iDia > -1 && iSave > -1, "العناصر ناقصة");
    assert.ok(iDia < iSave, "فصوص الألماظ لازم تيجي قبل زرار الحفظ");
    assert.ok(iDia > iWages, "فصوص الألماظ لازم تيجي بعد الأجور والمصنعية");
    assert.ok(iDia < html.indexOf('</form>'), "فصوص الألماظ لازم تبقى جوه الفورم فبتتحفظ مع القطعة");
  });
  it("قيمة الفصوص بتتحفظ مع الصنف", () => {
    assert.ok(html.includes("diamonds_value: dmTotal"), "لازم الحفظ ياخد إجمالي الفصوص");
    assert.ok(html.includes("id=\"dmTotal\""), "إجمالي الفصوص لازم يظهر");
  });
});

describe("شاشة أسعار الذهب: الأزرار تحت الأسعار والسجل آخر حاجة", () => {
  it("الحفظ والتحديث تحت الجدول، وصندوق السجل بعدهم", () => {
    const iBox = html.indexOf('id="gpBox"');
    const iIsagha = html.indexOf('id="gpIsagha"');
    const iSave = html.indexOf('id="gpSave"');
    const iLog = html.indexOf('id="gpLogBox"');
    assert.ok(iBox > -1 && iIsagha > iBox && iSave > iIsagha, "الأزرار لازم تيجي بعد جدول الأسعار");
    assert.ok(iLog > iSave, "السجل لازم يبقى آخر حاجة تحت الأزرار");
    const loadBlock = html.slice(html.indexOf("async function gpLoad("), html.indexOf("async function gpLoad(") + 4200);
    assert.ok(!loadBlock.includes('id="gpLogBox"'), "صندوق السجل ميتكررش جوه جدول الأسعار");
  });
  it("الحذف بيتأكد إن السطر اتحذف فعلًا", () => {
    const i = html.indexOf("data-gpdel");
    const block = html.slice(i, i + 1600);
    assert.ok(block.includes(".select('id')"), "لازم نتأكد من الحذف بإرجاع الصفوف");
    assert.ok(block.includes("!gone"), "لو مفيش صفوف اتحذفت لازم تطلع رسالة");
  });
});

describe("شاشة أسعار الذهب والفضة: تقسيم العرض", () => {
  it("الذهب ٧٠٪+ والفضة ربع على الشمال، والفضة مش في الهيدر", () => {
    const i = html.indexOf('id="svBuy999"');
    assert.ok(i > -1, "خانة سعر الفضة جوه الشاشة ناقصة");
    const block = html.slice(Math.max(0, i - 1500), i + 400);
    assert.ok(block.includes("grid-template-columns:minmax(0,1fr) 264px"), "الذهب ياخد الباقي والفضة عمود ٢٤٠px على الشمال");
    assert.ok(html.includes("async function gpSilverSave("), "حفظ سعر الفضة ناقص");
    assert.ok(html.includes("async function gpSilverLog("), "سجل الفضة ناقص");
    assert.ok(html.includes('id="svSell999"'), "خانة بيع الفضة ناقصة");
    assert.ok(html.indexOf('id="svBuy999"') < html.indexOf('id="svSell999"'), "الشراء يمين والبيع شمال");
    assert.ok(html.includes("SV_KARATS = ['999', '925', '900', '800', '600']"), "عيارات الفضة لازم 999/925/900/800/600");
    assert.ok(html.includes("Number(base || 0) * Number(k) / 1000"), "الحساب لازم يكون 999 × (العيار ÷ 1000)");
  });
});

describe("سعر الفضة من iSagha زي الذهب", () => {
  it("بيجيب من market.isagha.com/prices/silver وفيه زرار اعتماد وسجل", () => {
    assert.ok(html.includes("market.isagha.com/prices/silver"), "مصدر الفضة لازم صفحة الفضة في iSagha");
    assert.ok(html.includes("async function gpSilverFetch("), "دالة جلب سعر الفضة ناقصة");
    assert.ok(html.includes("اعتماد سعر الفضة"), "زرار الاعتماد ناقص");
    assert.ok(html.includes("data-svdel"), "حذف سطر سجل الفضة ناقص");
    assert.ok(html.includes("source: (lv ? 'isagha' : 'manual')"), "لازم نسجل مصدر السعر");
  });
});

describe("فصوص الألماظ مفتوح دايمًا قبل زرار الحفظ", () => {
  it("القسم مفتوح افتراضيًا (data-open=1) وآخر قسم قبل الحفظ", () => {
    assert.ok(html.includes('id="diamondsBlock" data-open="1"'), "قسم الفصوص لازم يفتح مفتوح");
    const iDia = html.indexOf('id="diamondsBlock"');
    const iSave = html.indexOf('id="saveBtn"');
    assert.ok(iDia < iSave, "الفصوص قبل زرار الحفظ");
    assert.ok(!html.includes('id="diamondsBlock" data-open="0"'), "مش مقفول");
  });
});

describe("ترتيب شاشة إدخال الصنف النهائي", () => {
  it("بيانات الصنف ← الأجور ← المصدر ← أصناف الجلسة ← الفصوص ← الحفظ", () => {
    const o = ['id="sec-item"','id="sec-making"','id="sec-source"','id="diamondsBlock"','id="saveBtn"'].map(k => html.indexOf(k));
    for (let i = 1; i < o.length; i++) assert.ok(o[i] > o[i-1], "ترتيب الأقسام غلط عند " + i);
    assert.ok(html.includes('id="sec-making" data-open="1"'), "الأجور والمصنعية مفتوحة");
    assert.ok(html.includes('id="genBcBtn"'), "زرار توليد الباركود لازم يفضل موجود");
    assert.ok(html.indexOf('id="genBcBtn"') < html.indexOf('id="sec-source"') + 4000, "الباركود جوه قسم المصدر وبيانات إضافية");
  });
  it("الحفظ وتفريغ الشاشة ذهبي بكتابة سمراء", () => {
    const i = html.indexOf('id="saveBtn"');
    const block = html.slice(i, i + 200);
    assert.ok(block.includes('linear-gradient(160deg,#b8860b') && block.includes('color:#1b1400!important'), "زرار الحفظ ذهبي معدني بكتابة سمراء");
    const j = html.indexOf('id="resetBtn"');
    const b2 = html.slice(j, j + 200);
    assert.ok(b2.includes('linear-gradient(160deg,#b8860b') && b2.includes('color:#1b1400!important'), "زرار التفريغ ذهبي معدني بكتابة سمراء");
  });
});

describe("لون الذهب المعدني وشيل أصناف الجلسة", () => {
  it("أصناف الجلسة مش ظاهرة في شاشة إدخال الصنف", () => {
    const i = html.indexOf('id="listCard"');
    assert.ok(i > -1, "الكارت لازم يفضل موجود للكود");
    assert.ok(html.slice(i, i + 80).includes('display:none'), "أصناف الجلسة لازم تكون مخفية");
  });
  it("تدرج ذهب عيار 24 على كل عنصر ذهبي", () => {
    assert.ok(html.includes("linear-gradient(160deg,#b8860b 0%,#f6e27a 38%,#e8c95a 62%,#d4af37 100%)"), "تدرج الذهب المعدني ناقص");
    assert.ok(html.includes('#saveBtn,#resetBtn,#connGoldBtn,#pbGoldBtn'), "الأزرار الذهبية لازم تاخد التدرج");
    assert.ok(html.includes('color:#1b1400!important'), "النص سمراء غامقة");
  });
});

describe("خانات لبني فاتح وترتيب العيار", () => {
  it("الخلفية لبني فاتح جدًا والكتابة سمراء في التلات أوضاع", () => {
    assert.ok(html.includes("background:#f7fbff!important;color:#2b1d05!important"), "خانات لبني فاتح");
    assert.ok(!html.includes("background:#ffffff!important;color:#111827!important"), "الأبيض اتلغى");
  });
  it("ترتيب العيار من اليمين: 18 ثم 21 ثم 24", () => {
    const i18 = html.indexOf('id="k18" value="18"');
    const i21 = html.indexOf('id="k21" value="21"');
    const i24 = html.indexOf('id="k24" value="24"');
    assert.ok(i18 < i21 && i21 < i24, "الترتيب لازم 18 ← 21 ← 24");
  });
});

describe("شبكة إدخال الصنف: الفصوص في صف والحفظ في اللي بعده", () => {
  it("diamondsBlock في grid-row 3 والحفظ في 4", () => {
    assert.ok(html.includes("#diamondsBlock{grid-column:1 / -1;grid-row:3}"), "الفصوص لازم تاخد صف كامل بعد الأجور والمصدر");
    assert.ok(html.includes(".actions{grid-column:1 / -1;grid-row:4"), "الحفظ لازم يبقى في الصف اللي بعد الفصوص");
  });
});

describe("أقسام ثابتة في إدخال الصنف", () => {
  it("بيانات الصنف والأجور مفتوحين دايمًا، والمصنعية التلاتة في سطر واحد", () => {
    assert.ok(html.includes('class="grp-head grp-fixed" aria-expanded="true"><span class="dot"></span><span class="grp-t">بيانات الصنف'), "بيانات الصنف ثابتة");
    assert.ok(html.includes('class="grp-head grp-fixed" aria-expanded="true"><span class="dot"></span><span class="grp-t">الأجور والمصنعية'), "الأجور ثابتة");
    assert.ok(html.includes("grid-template-columns:repeat(3,minmax(0,1fr))"), "التلات خانات في سطر واحد");
  });
});

describe("الفضة شراء وبيع", () => {
  it("خانتين شراء يمين وبيع شمال، والسجل فيه شراء وبيع", () => {
    assert.ok(html.includes('id="svBuy999"') && html.includes('id="svSell999"'), "خانات الفضة الاتنين ناقصة");
    assert.ok(html.indexOf('id="svBuy999"') < html.indexOf('id="svSell999"'), "الشراء قبل البيع (يمين)");
    const i = html.indexOf("async function gpSilverLog(");
    const block = html.slice(i, i + 1800);
    assert.ok(block.includes("x.buy_price") && block.includes("x.sell_price"), "السجل لازم يعرض شراء وبيع");
    const j = html.indexOf("async function gpSilverSave(");
    const b2 = html.slice(j, j + 1400);
    assert.ok(b2.includes("buy_price: buy") && b2.includes("sell_price: sell"), "الحفظ لازم يكتب الاتنين");
  });
  it("هيدر الأسعار: شراء عيار 21 وبيع عيار 21 بالنص", () => {
    assert.ok(html.includes('>شراء عيار 21<') && html.includes('>بيع عيار 21<'), "تسميات الهيدر ناقصة");
  });
});

describe("تنسيق شاشة الأسعار: صفوف متقابلة", () => {
  it("تحديث قصاد تحديث، اعتماد قصاد اعتماد، سجل قصاد سجل، ومفيش سطور شرح", () => {
    const g = html.slice(html.indexOf("function gpModal()"), html.indexOf("function gpModal()") + 4200);
    const order = ['id="gpIsagha"','id="svFetch"','id="gpSave"','id="svSaveQuick"','id="gpLogBox"','id="svLogBox"'];
    let last = -1;
    order.forEach(function (k) { const i = g.indexOf(k); assert.ok(i > last, "ترتيب " + k + " غلط"); last = i; });
    assert.ok(!g.includes("الأسعار بتتحفظ في القاعدة"), "مفيش سطور شرح تحت الأزرار");
    assert.ok(g.includes("اعتماد سعر الذهب") && g.includes("اعتماد سعر الفضة"), "أسماء أزرار الاعتماد");
    assert.ok(g.includes("linear-gradient(160deg,#9aa4ad"), "زرار الفضة فضي معدني");
  });
});

describe("مفيش سطور شرح على الشاشة", () => {
  it("رسالة التاجر قصيرة بدون شرح", () => {
    assert.ok(!html.includes("الكتابة لوحدها مش كفاية"), "سطر الشرح لازم يتشال");
    assert.ok(!html.includes("لازم تختار من الأسماء المسجلة"), "سطر الشرح في القايمة لازم يتشال");
    assert.ok(html.includes("اختار التاجر من القايمة."), "الرسالة القصيرة");
  });
});

describe("عمود العميل ثابت من فوق", () => {
  it("عمود الطرف يبدأ من أول الشاشة تحت العنوان (مش من صف 3)", () => {
    assert.ok(html.includes("#saleModal #saleSide{grid-column:2;grid-row:2/span 7;align-self:start;"), "العمود لازم يبدأ من فوق");
    assert.ok(!html.includes("#saleModal #saleSide{grid-column:2;grid-row:3/span 6"), "الصف القديم لازم يتشال");
  });
});

describe("البيع من تجار: كل خانات الصنف يدوي", () => {
  it("اسم/عيار/وزن/سعر/مصنعية بإيدك، والتاجر بس من القايمة", () => {
    assert.ok(html.includes('id="saleTrName"') && html.includes('id="saleTrKarat"') && html.includes('id="saleTrWeight"'), "خانات الصنف اليدوية ناقصة");
    assert.ok(html.includes('id="saleTrPrice"') && html.includes('id="saleTrMaking"'), "سعر الجرام والمصنعية لازم يتكتبوا بإيدك");
    const i = html.indexOf("function saleTraderAdd()");
    const block = html.slice(i, i + 1800);
    assert.ok(block.includes("pManual") && block.includes("mkManual"), "الحساب لازم ياخد السعر والمصنعية من الخانتين");
    assert.ok(html.includes('id="saleTraderPick"'), "التاجر بيتختار من القايمة");
    const pick = html.slice(html.indexOf('id="salePickCard"'), html.indexOf('id="saleInvTable"'));
    assert.ok(pick.includes('id="saleBarcode"') && pick.includes('id="saleTreeRoot"'), "البحث والباركود والقوايم جوه كارت المخزون اللي بيتخفي في وضع التاجر");
  });
});

describe("البيع من تاجر: السعر تلقائي وقابل للتعديل", () => {
  it("الوزن × سعر بيع العيار يملّي خانة السعر، والتعديل اليدوي بيلغي التلقائي", () => {
    assert.ok(html.includes("pI.dataset.manual"), "لازم نعرف إن المستخدم عدّل السعر بإيده");
    const i = html.indexOf("var auto = function () {");
    const block = html.slice(i, i + 700);
    assert.ok(block.includes("Math.round(wv * Number(pr.sell) * 100) / 100"), "الحساب = الوزن × سعر بيع العيار");
    assert.ok(block.includes("if (pI.dataset.manual === '1') return;"), "التعديل اليدوي يوقف الحساب التلقائي");
  });
});

describe("إضافة عيار من الإعدادات", () => {
  it("خانة وزرار إضافة وقايمة وحذف، والعيار يتحفظ على المحل", () => {
    assert.ok(html.includes('id="setKaratNew"') && html.includes('id="setKaratAdd"'), "خانة وزرار إضافة العيار ناقصين");
    assert.ok(html.includes('id="setKaratList"'), "قايمة العيارات المضافة ناقصة");
    assert.ok(html.includes("custom_karats"), "لازم يتحفظ على المحل");
    assert.ok(html.includes("function goldKaratsAll()"), "دالة العيارات الكلية ناقصة");
    assert.ok(html.includes("window.mzApplyCustomKarats"), "تركيب العيار في إدخال الصنف ناقص");
  });
  it("سعر العيار المضاف = سعر 21 × العيار ÷ 21", () => {
    const i = html.indexOf("function gpDerive(");
    const block = html.slice(i, i + 260);
    assert.ok(block.includes("derivePrice21") || block.includes("Number(k) / 21"), "الحساب لازم يكون نسبة من 21");
  });
});

describe("صفوف الأسعار: 24 و18 والعيارات المضافة", () => {
  it("صفوف الأسعار بتتعرض كلها ما عدا 21 (الأساس)", () => {
    const i = html.indexOf("goldKaratsAll().filter(function (k) { return k !== '21'; }).forEach(function (k) {\n      rows += '");
    assert.ok(i > -1, "لازم صفوف 24/18 + العيارات المضافة، و21 الأساس مرة واحدة");
  });
});

describe("شاشة ربط الموبايل بالكمبيوتر", () => {
  it("قسم في الإعدادات: توليد كود + قايمة أجهزة + سماح/منع + حذف", () => {
    assert.ok(html.includes('data-sec="7"'), "قسم الربط ناقص");
    assert.ok(html.includes('id="devList"') && html.includes('id="devCodeNew"'), "قايمة الأجهزة وزرار الكود ناقصين");
    assert.ok(html.includes("data-devtoggle") && html.includes("data-devdel"), "السماح/المنع والحذف ناقصين");
    assert.ok(html.includes("from('shop_devices')"), "جدول الأجهزة مش مربوط");
    assert.ok(!html.includes('data-go="7" disabled'), "عنصر القائمة لازم يبقى شغال");
  });
  it("ربط الموبايل بكود ٦ أرقام: توليد + إدخال الكود + منتظر السماح", () => {
    assert.ok(html.includes("rpc('device_code_new'"), "توليد الكود من الكمبيوتر ناقص");
    assert.ok(html.includes('id="lgDevCode"') && html.includes("rpc('device_claim'"), "إدخال الكود على الموبايل ناقص");
    assert.ok(html.includes("rpc('device_status'"), "متابعة حالة الجهاز ناقصة");
    assert.ok(html.includes("rpc('device_set_allowed'"), "السماح/المنع من الكمبيوتر ناقص");
    assert.ok(html.includes('منتظر السماح'), "حالة الانتظار ناقصة");
    assert.ok(html.includes('signInAnonymously'), "دخول الجهاز المجهول ناقص");
    assert.ok(html.includes("'goldshop_device_key_v1'"), "مفتاح الجهاز مش محفوظ");
  });
});
