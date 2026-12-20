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
    assert.ok(html.includes("window.THEME === 'dark' ? 'dark' : 'light'"), "منطق applyTheme لازم افتراضي فاتح");
  });
  it("applyLook والاختيارات في الإعدادات fallback بتاعها فاتح", () => {
    assert.ok(html.includes("(window.THEME || st.theme || 'light') === 'dark'"), "applyLook fallback لازم light");
    assert.ok(html.includes("((window.THEME || 'light') === v)"), "راديوهات الثيم fallback لازم light");
    assert.ok(html.includes("(window.THEME || 'light')"), "قيمة الحفظ الافتراضية لازم light");
  });
  it("نص توضيح الإعدادات بيقول إن الفاتح هو الأساسي", () => {
    assert.ok(html.includes("الوضع الفاتح هو الأساسي"), "النص لازم يوضّح إن الفاتح أساسي");
    assert.ok(!html.includes("الوضع الداكن هو الشكل الأساسي"), "النص القديم (الداكن أساسي) لازم يتشال");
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
  it("الوضع الغامق بتدرّج كحلي هادي مع لمسة ذهبية خفيفة وكروت أوضح", () => {
    assert.ok(html.includes("#182634"), "خلفية الغامق لازم تبدأ بتدرّج هادي #182634");
    assert.ok(html.includes("#0d1622"), "خلفية الغامق لازم تنتهي بـ #0d1622");
    assert.ok(html.includes("#1b2b3e"), "كروت الغامق لازم بتدرّج أوضح #1b2b3e");
    assert.ok(html.includes("#0f1d2c"), "خانات الغامق لازم داكنة مريحة #0f1d2c");
    assert.ok(html.includes("radial-gradient"), "لمسة توهج ذهبي خفيفة في خلفية الغامق");
  });
  it("الوضع الفاتح لسه موجود بخلفيته الفاتحة", () => {
    assert.ok(html.includes("body.mz-light{background:linear-gradient(180deg,#f7f8fa,#eef1f4)"), "خلفية الفاتح لازم تفضل زي ما هي");
  });
});

describe("رقم الفاتورة في تبويب «الفواتير» بيفتح الفاتورة كاملة زي «المباع»", () => {
  it("رقم الفاتورة زرار قابل للضغط (data-invbtn) بيفتح مودال الفاتورة الكاملة", () => {
    assert.ok(html.includes("data-invbtn"), "زرار رقم الفاتورة ناقص");
    assert.ok(/querySelectorAll\('\[data-invbtn\]'\)/.test(html), "معالج ضغط رقم الفاتورة ناقص");
    assert.ok(html.includes("crmInvView(btn"), "الفتح لازم يروح لمودال الفاتورة الكاملة crmInvView");
  });
  it("الضغط على الرقم ما بيفتحش عرض الصف المكرر (stopPropagation)", () => {
    assert.ok(html.includes("stopPropagation"), "لازم منع التكرار عند ضغط الرقم");
  });
});
