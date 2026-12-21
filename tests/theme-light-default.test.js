"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الوضع الفاتح هو الأساسي والغامق احترافي مريح", () => {
  it("الافتراضي من غير اختيار محفوظ هو «فاتح» مش «غامق»", () => {
    assert.ok(
      html.includes("localStorage.getItem('goldshop_theme_v2') || 'light'"),
      "fallback الـ localStorage لازم يكون light"
    );
    assert.ok(html.includes("catch (e) { return 'light'; }"), "fallback الـ catch لازم يكون light");
  });
  it("applyTheme: أي قيمة مش «غامق» صراحةً بتتconsidered فاتح", () => {
    assert.ok(html.includes("(window.THEME === 'dark' || window.THEME === 'royal') ? window.THEME : 'light'"), "منطق applyTheme لازم افتراضي فاتح مع دعم الملكي");
  });
  it("الاختيار الثالث «ذهبي ملكي» موجود في لوحة الضبط (راديوهات وselect) وشكل الصورة مطبق", () => {
    assert.ok(html.includes("royal:ذهبي ملكي"), "الراديو الثالث لازم يكون موجود في الإعدادات");
    assert.ok(html.includes('<option value="royal"'), "الـ select لازم يكون فيه اختيار ذهبي ملكي");
    assert.ok(html.includes("body.mz-royal"), "ستايل الملكي (mz-royal) لازم يكون موجود");
    assert.ok(html.includes("#132c47"), "خلفية الملكي لازم كحلي الصورة #132c47");
    assert.ok(/body\.mz-royal #pageHost>div>div\{background:linear-gradient\(180deg,#1a3c5c,#122c46\)/.test(html), "كروت الملكي لازم بحدود ذهبية على كحلي");
    assert.ok(html.includes("body.mz-royal .nav-item.active"), "العنصر النشط في الملكي لازم حبة ذهبية زي الصورة");
    assert.ok(html.includes("body.mz-royal #pageHost button"), "أزرار الملكي لازم ذهبية زي الصورة");
  });
  it("الملكي بيتركب كطبقة فوق الغامق (mz-dark + mz-royal) فمش بيكسر أي تنسيق قائم", () => {
    assert.ok(html.includes("classList.toggle('mz-royal'"), "applyTheme/applyLook لازم يبدّلوا كلاس mz-royal");
  });
  it("applyLook والاختيارات في الإعدادات fallback بتاعها فاتح", () => {
    assert.ok(html.includes("var __th = window.THEME || 'light'"), "applyLook لازم يقرا من window.THEME وfallback فاتح");
    assert.ok(!html.includes("window.THEME || st.theme"), "st.theme القديم ممنوع يبقى مصدر للمظهر — بيقلب الثيم");
    assert.ok(html.includes("((window.THEME || 'light') === v)"), "راديوهات الثيم fallback لازم light");
    assert.ok(html.includes("(window.THEME || 'light')"), "قيمة الحفظ الافتراضية لازم light");
  });
  it("مفيش سطر شرح تحت اختيار الوضع (عادل رافض أي سطر شرح)", () => {
    assert.ok(!html.includes("لبنى فاتح جدًا) هو الأساسي"), "سطر الشرح لازم يتشال من شاشة الإعدادات");
  });
  it("حفظ الثيم على المحل بيتنفذ وبيظهر خطأ لو فشل (مش بيضيع في الهوا)", () => {
    assert.ok(
      /SB\.from\('shops'\)\.update\(\{ theme: thVal \}\)\.eq\('id', APP\.shopId\)\.then\(function \(rs\)/.test(html),
      "تحديث theme على المحل لازم يتشيك نتيجته"
    );
  });
  it("خانة اختيار الثيم (select) والراديوهات متزامنتين — تغيير واحدة بيغيّر التانية", () => {
    assert.ok(html.includes("themeSyncUI"), "لازم توجد دالة مزامنة لعنصري اختيار الثيم");
    assert.ok(html.includes("setThemeR"), "الراديوهات لازم تفضل موجودة");
    assert.ok(html.includes("getElementById('setTheme')"), "الـ select لازم يفضل موجود");
  });
  it("الوضع الغامق لبنى غامق مريح بتدرّج احترافي (مش قاتم)", () => {
    assert.ok(html.includes("#245f82"), "خلفية الغامق لازم لبنى غامق #245f82");
    assert.ok(html.includes("#1b4c69"), "منتصف تدرّج الغامق لازم #1b4c69");
    assert.ok(html.includes("#143a52"), "نهاية تدرّج الغامق لازم #143a52");
    assert.ok(html.includes("#2c6d92"), "كروت الغامق لازم لبنى أوضح #2c6d92");
    assert.ok(html.includes("#123c57"), "خانات الغامق لازم لبنى مريحة #123c57");
    assert.ok(html.includes("radial-gradient"), "لمسة توهج ذهبي خفيفة في خلفية الغامق");
    assert.ok(!html.includes("linear-gradient(180deg,#0e1a2b"), "التدرّج القاتم القديم لازم يتشال");
  });
  it("الوضع الفاتح لبنى فاتح جدًا", () => {
    assert.ok(html.includes("#c9dcf2"), "خلفية الفاتح لازم لبنى فاتح #c9dcf2");
    assert.ok(html.includes("#bdd3ea"), "تدرّج الفاتح لازم ينتهي بـ #bdd3ea");
    assert.ok(html.includes("#eef6ff"), "كروت الفاتح لازم لبنى فاتحة جدًا #eef6ff");
    assert.ok(!html.includes("body.mz-light{background:linear-gradient(180deg,#f7f8fa,#eef1f4)"), "الخلفية الرمادية القديمة لازم تتشال");
  });
  it("السايدبار متناسق مع الثيمين (لبنى غامق في الغامق، ولبنى عصري بزر ذهبي في الفاتح)", () => {
    assert.ok(/body\.mz-dark \.sidebar\{background:linear-gradient\(180deg,#1a4a66,#11334a\)/.test(html), "سايدبار الغامق لازم لبنى غامق");
    assert.ok(/body\.mz-light \.sidebar\{background:linear-gradient\(180deg,#2571a5,#18517c\)/.test(html), "سايدبار الفاتح لازم لبنى عصري");
    assert.ok(html.includes("body.mz-light .nav-item.active"), "العنصر النشط في الفاتح لازم يميز بلون ذهبي");
  });
  it("لوحة إدخال الصنف متناسقة مع الثيمين (مش كريمي خارج المنظومة)", () => {
    assert.ok(html.includes("body.mz-light #salePickCard"), "لوحة الصنف في الفاتح لازم تتبع اللبني الفاتح");
    assert.ok(html.includes("body.mz-dark #salePickCard"), "لوحة الصنف في الغامق لازم تتبع اللبنى الغامق");
    assert.ok(html.includes("body.mz-dark .sale-pick-lbl"), "عناوين خانات الصنف في الغامق لازم مقروءة");
    assert.ok(html.includes("body.mz-dark #saleItemResults"), "قائمة نتائج بحث الصنف في الغامق لازم داكنة متناسقة");
  });
});

describe("وضوح الكتابة والخط وتوسيط الأرقام", () => {
  it("خط عربي واضح (Cairo) محمّل ومطبق على الخانات كلها", () => {
    assert.ok(html.includes("family=Cairo"), "خط Cairo لازم يتحمّل من Google Fonts");
    assert.ok(/input,select,textarea,button\{font-family:inherit\}/.test(html), "الخانات لازم ترث خط البرنامج");
  });
  it("في الفاتح الكتابة سودا قوية والخانات بخط تقيل واضح", () => {
    assert.ok(html.includes("body.mz-light input,body.mz-light select,body.mz-light textarea{color:#000000"), "خانات الفاتح لازم سودا صريحة");
  });
  it("الأرقام في منتصف خاناتها (خلايا ومدخلات رقمية)", () => {
    assert.ok(html.includes('td[dir="ltr"]'), "خلايا الأرقام لازم تتوسط");
    assert.ok(html.includes('input[type="number"]'), "المدخلات الرقمية لازم تتوسط");
  });
  it("رؤوس جداول البرنامج كلها في المنتصف زي الأرقام", () => {
    assert.ok(html.includes("table th{text-align:center!important"), "رؤوس الجداول لازم تتوسط في كل الشاشات");
  });
  it("في الغامق والملكي الكتابة العامة أبيض ناصع مش ذهبي (الذهبي للعناوين والأزرار بس)", () => {
    /* طلب عادل: خانات الكتابة بيضا ونصها أسود غامق في كل الأوضاع (غامق/ذهبي/فاتح) */
    assert.ok(html.includes("body.mz-royal input,body.mz-royal select,body.mz-royal textarea,") && html.includes("background:#f7fbff!important;color:#2b1d05!important;border-color:rgba(184,134,11,.55)!important"), "خانات الملكي لازم خلفيتها لبني فاتح ونصها سمراء غامقة");
    assert.ok(!html.includes("color:#f2cf72!important"), "النصوص الذهبية العامة في الغامق لازم تتشال من الخريطة العامة");
  });
  it("لوجو الملكي ميزان ذهبي وعناوين صفحاته ذهبية", () => {
    assert.ok(html.includes('<span class="sb-logo">⚖</span>'), "لوجو البرنامج لازم ميزان");
    assert.ok(html.includes("body.mz-royal .page-head h1"), "عناوين صفحات الملكي لازم ذهبية");
  });
});

describe("تخطيط شاشة إدخال الصنف بلا خلايا فارغة وبلا وميض عند الدخول", () => {
  it("لو كارت الحساب مطفي الشاشة بتاخد العرض كله — مفيش عمود فاضي على الشمال", () => {
    assert.ok(html.includes("#itemForm.no-calc #sec-item"), "أقسام النموذج لازم تتمدد بعرض الصف عند إخفاء الكارت");
    assert.ok(html.includes("grid-column:1/-1"), "التمدد لازم يغطي العمودين");
  });
  it("كارت حساب البيع مخفي افتراضيًا وبيظهر فقط لما المحل يفعّله (مفيش شاشة تومض بعد الدخول)", () => {
    assert.ok(html.includes("#calcCard{display:none}"), "كارت الحساب لازم يبدأ مخفي");
    assert.ok(html.includes("cc.style.display = on ? 'block' : 'none'"), "إظهار الكارت لازم صريح block");
    assert.ok(html.includes("classList.toggle('no-calc', !on)"), "الشبكة لازم تتظبط عند اختفاء الكارت");
  });
});

describe("فاتورة البيع في الغامق: الإجمالي والكاش ظاهرين، والأرقام إنجليزية (123) مش عربية مشرقية", () => {
  it("الإجمالي البمبي في الغامق والملكي كتابته سودا قوية مش بيضا", () => {
    assert.ok(/body\.mz-dark \.inv-grand[^{]*\{[^}]*color:#20180a/.test(html), "نص الإجمالي في الغامق لازم داكن على البمبي");
    assert.ok(html.includes("body.mz-royal .inv-grand"), "الإجمالي في الملكي لازم نفس الإصلاح");
  });
  it("خانات شاشة البيع (كاش وسعر ومصنعية) في الغامق أسود على فاتح صريح", () => {
    assert.ok(/body\.mz-dark #saleModal input[^{]*\{[^}]*color:#000000/.test(html), "خانات البيع في الغامق لازم سودا على خلفية فاتحة");
  });
  it("خانات المبالغ في فاتورة البيع type=text لا number — فالمتصفح ما بيعرّبش أرقامها", () => {
    assert.ok(html.includes('id="salePaid" type="text" inputmode="decimal"'), "خانة الكاش لازم نص بأرقام إنجليزية");
    assert.ok(/class="making-input" data-linemaking="[^"]*" type="text" inputmode="decimal"/.test(html) || html.includes('type="text" inputmode="decimal" step="0.01" min="0" dir="ltr" value="'), "خانة المصنعية لازم نص بأرقام إنجليزية");
    assert.ok(html.includes('data-pm="amount" type="text" inputmode="decimal"'), "خانات الدفع الإضافية لازم نص بأرقام إنجليزية");
    assert.ok(!html.includes('data-linemaking="\' + i + \'" type="number"'), "المصنعية ما ترجعش number تاني");
  });
  it("الأرقام العربية المشرقية بتتحول لإنجليزية عند الإدخال", () => {
    assert.ok(html.includes("function enDigits("), "لازم توجد دالة تحويل الأرقام المشرقية");
    assert.ok(html.includes("\\u0660"), "لازم تغطي أرقام ٠-٩ المشرقية");
  });
  it("تاريخ الطباعة والداشبورد بأرقام إنجليزية (nu-latn) مع أسماء عربية", () => {
    assert.ok(html.includes("ar-EG-u-nu-latn"), "التواريخ لازم عربية الأسماء إنجليزية الأرقام");
    assert.ok(!html.includes("toLocaleString('ar-EG')"), "المشرقية القديمة في تاريخ الطباعة لازم تتشال");
  });
});

describe("تخطيط فاتورة البيع والشراء: الجدول والإدخال يمينًا، والطرف والإجمالي والسداد يسارًا", () => {
  it("شاشة البيع عمودان: الأيمن واسع للاختيار والجدول، والأيسر على قد البيانات", () => {
    assert.ok(html.includes("#saleModal>div,#purchModal>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,340px)"), "شبكة الفاتورة لازم عمود واسع + عمود ضيق");
    assert.ok(html.includes("#saleModal #salePickCard{grid-column:1;grid-row:3}"), "لوحة اختيار الصنف لازم يمين فوق");
    assert.ok(/#saleModal>div>\.tbl-scroll\{grid-column:1;grid-row:4/.test(html), "جدول الفاتورة لازم يمين تحت الاختيار");
  });
  it("العميل فوق الإجمالي البمبي على الشمال، وطرق السداد تحته", () => {
    assert.ok(html.includes("#saleModal #saleCustGrid{grid-column:2;grid-row:3"), "العميل لازم أعلى الجزء الأيسر");
    assert.ok(html.includes("#saleModal #saleTotals{grid-column:2;grid-row:4"), "الإجمالي البمبي لازم تحت العميل على الشمال");
    assert.ok(html.includes("#saleModal #salePayGrid{grid-column:2;grid-row:5"), "الكاش والخزنة لازم تحت الإجمالي على الشمال");
    assert.ok(html.includes("#saleModal #saleExtraPays{grid-column:2;grid-row:7"), "الدفعات الإضافية لازم على الشمال تحت الكاش");
  });
  it("فاتورة الشراء بنفس التخطيط وإجماليها في صندوق بمبي", () => {
    assert.ok(html.includes("#purchModal #purchLine{grid-column:1;grid-row:3}"), "إدخال بنود الشراء لازم يمين");
    assert.ok(html.includes("#purchModal #purchTotals{grid-column:2;grid-row:5"), "إجمالي الشراء لازم على الشمال");
    assert.ok(/purchTotals'\)\.innerHTML = '<span class="inv-grand">/.test(html), "إجمالي الشراء لازم يتعرض في صندوق بمبي");
  });
  it("على الشاشات الضيقة التخطيط بيتكدس عمود واحد", () => {
    assert.ok(html.includes("@media(max-width:900px){") && html.includes("#saleModal #salePickCard,#saleModal #saleCustGrid"), "لازم قاعدة موبايل تكدّس العمودين");
  });
});

describe("رقم الفاتورة في تبويب «الفواتير» بيفتح الفاتورة كاملة زي وضع «قطع مباعة»", () => {
  it("رقم الفاتورة زرار قابل للضغط (data-invbtn) بيفتح مودال الفاتورة الكاملة", () => {
    assert.ok(html.includes("data-invbtn"), "زرار رقم الفاتورة ناقص");
    assert.ok(/querySelectorAll\('\[data-invbtn\]'\)/.test(html), "معالج ضغط رقم الفاتورة ناقص");
    assert.ok(html.includes("crmInvView(btn"), "الفتح لازم يروح لمودال الفاتورة الكاملة crmInvView");
  });
  it("الضغط على الرقم ما بيفتحش عرض الصف المكرر (stopPropagation)", () => {
    assert.ok(html.includes("stopPropagation"), "لازم منع التكرار عند ضغط الرقم");
  });
});
