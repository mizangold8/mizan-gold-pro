"use strict";
/* مزامنة شجرة الأصناف: بذرة السحابة من أول جهاز + تحقق فعلي من الرفع +
   نقطة الاتصال الصادقة (جلسة المستخدم وصف محله، مش مجرد رد السيرفر). */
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

describe("بذرة السحابة: أول جهاز عنده شجرة محلية والسحابة فاضية (NULL) يرفعها للمحل", () => {
  it("المزامنة بتفرق بين «السحابة عمرها ما اتبذرتش» (null) و«النسخة المحلية فاضية»", () => {
    const s = seg("window.syncShopItemTree = async function()", "window.pushShopItemTree = function()");
    assert.ok(s.includes("item_tree === null"), "لازم شرط البذر على item_tree === null");
    assert.ok(s.includes("making_rules === null"), "لازم شرط البذر على making_rules === null");
  });
  it("عند البذر بينادي pushShopItemTree وبيرجّع seeded", () => {
    const s = seg("window.syncShopItemTree = async function()", "window.pushShopItemTree = function()");
    assert.ok(s.includes("pushShopItemTree()"), "البذر لازم يرفع النسخة المحلية للسحابة");
    assert.ok(s.includes("'seeded'"), "نتيجة البذر لازم تكون واضحة في الرجوع");
  });
  it("السحب من السحابة لسه بيحصل الأول لو السحابة فيها بيانات", () => {
    const s = seg("window.syncShopItemTree = async function()", "window.pushShopItemTree = function()");
    assert.ok(s.includes("r.data.item_tree.length"), "السحب الحالي من السحابة لازم يفضل شغال");
  });
});

describe("التحقق الفعلي من الرفع: مفيش نجاح صامت من غير صف راجع", () => {
  it("الرفع بيطلب الصف الراجع بـ select بعد update", () => {
    const s = seg("window.pushShopItemTree = function()", "</script>");
    assert.ok(s.includes(".select('id,item_tree,making_rules')"), "لازم الصف الراجع ييجي مع التحديث");
    assert.ok(s.includes("maybeSingle()"), "لازم نتحقق من صف واحد راجع");
  });
  it("لو السيرفر مرجّعش صف (0 rows) بيظهر تحذير بدل نجاح كاذب", () => {
    const s = seg("window.pushShopItemTree = function()", "</script>");
    assert.ok(s.includes("!r.data"), "غياب الصف الراجع لازم يتعامل كفشل");
    assert.ok(s.includes("مش على المحل"), "الفشل لازم يظهر للمستخدم");
  });
});

describe("نقطة الاتصال صادقة: أخضر يعني صف المحل بتاعك وصل بجلسة المستخدم", () => {
  it("نقطة الاتصال بتبدأ رمادي (بيتحقق) مش أخضر جاهز", () => {
    assert.ok(html.includes('id="connDot" title="بيتحقق من الاتصال…"'), "البداية لازم تكون تحقق مش متصل");
    assert.ok(!html.includes('id="connDot" title="متصل بقاعدة البيانات"'), "الأخضر الجاهز في الـHTML لازم يتشال");
  });
  it("الـping بيستخدم جلسة المستخدم وبيسأل عن صف محله/حسابه", () => {
    const s = seg("async function pingCloud()", "function updateConnDot()");
    assert.ok(s.includes("getSession()"), "الـping لازم يستخدم جلسة المستخدم");
    assert.ok(/shops\?select=id&id=eq\./.test(s) || /profiles\?select=id&id=eq\./.test(s), "الـping لازم يطلب صف المحل/الحساب نفسه");
  });
  it("الأخضر مشروط بوصول صف فعلي (مش مجرد حالة HTTP)", () => {
    const s = seg("async function pingCloud()", "function updateConnDot()");
    assert.ok(s.includes("rows.length"), "لازم الشرط يبقى على وجود صف راجع");
  });
});
