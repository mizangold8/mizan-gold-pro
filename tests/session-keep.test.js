"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function blockBetween(startSig, endSig, label) {
  const start = html.indexOf(startSig);
  const end = start > -1 ? html.indexOf(endSig, start) : -1;
  assert.ok(start > -1 && end > start, label + " مش كامل");
  return html.slice(start, end);
}

describe("الجلسة محفوظة على الجهاز: التحديث وإعادة الفتح مش بيخرّجوا المستخدم لشاشة الدخول", () => {
  it("عميل Supabase بيحفظ الجلسة في التخزين (persistSession:true)", () => {
    assert.ok(html.includes("persistSession:true"), "persistSession:true ناقصة");
    assert.ok(!html.includes("persistSession:false"), "persistSession:false لسه موجودة — التحديث هيخرّج المستخدم");
  });
  it("boot بيستعيد الجلسة المحفوظة ويدخل بيها، وشاشة الدخول بس لما مفيش جلسة", () => {
    const block = blockBetween("async function boot(){", "async function doLogin(){", "بلوك boot");
    assert.ok(block.includes("getSession()"), "boot لازم يقرأ الجلسة المحفوظة بـ getSession");
    assert.ok(block.includes("runSessionLoad(false)"), "boot لازم يكمل الدخول من الجلسة المستعادة");
    assert.ok(block.includes("ov.style.display = 'flex'"), "boot لازم يفتح شاشة الدخول عند غياب الجلسة");
  });
  it("مسح توكنات الجلسة في boot مشروط بالخروج الصريح (out=) بس", () => {
    const block = blockBetween("async function boot(){", "async function doLogin(){", "بلوك boot");
    assert.ok(block.indexOf("clearStoredAuthTokens()") > block.indexOf("out="), "مسح التوكنات لازم ييجي بعد شرط علامة الخروج");
  });
});

describe("بعد تسجيل الدخول الفعلي: فشل تحميل مؤقت ما بيوقعش الجلسة", () => {
  it("afterLogin بيرجع حالات واضحة بدل true/false", () => {
    assert.ok(html.includes("return 'ok'"), "حالة ok مش موجودة");
    assert.ok(html.includes("return 'transient'"), "حالة transient مش موجودة");
    assert.ok(html.includes("return 'fatal'"), "حالة fatal مش موجودة");
    assert.ok(html.includes("return 'nosession'"), "حالة nosession مش موجودة");
    assert.ok(html.includes("return 'expired'"), "حالة expired مش موجودة");
  });
  it("ستارة إعادة المحاولة لسه شغالة بعد الدخول الفعلي بس", () => {
    assert.ok(html.includes("runSessionLoad"), "محمّل الجلسة مع إعادة المحاولة مش موجود");
    assert.ok(html.includes("showLoadCurtain"), "ستارة إعادة المحاولة مش موجودة");
    const block = blockBetween("async function runSessionLoad(fromLogin) {", "window.__runSessionLoad = runSessionLoad;", "بلوك runSessionLoad");
    assert.ok(block.includes("scheduleLoadRetry()"), "إعادة المحاولة التلقائية ناقصة بعد وصول تحميل مؤقت");
  });
  it("أخطاء قراءة الحساب المؤقتة بتتعامل كـ transient مش سقوط للجلسة", () => {
    assert.ok(html.includes("catch (ePR) { return 'transient'; }"), "التقاط استثناء قراءة الحساب ناقص");
    assert.ok(html.includes("catch (eGU) { return 'transient'; }"), "التقاط استثناء التحقق من المستخدم ناقص");
  });
});
