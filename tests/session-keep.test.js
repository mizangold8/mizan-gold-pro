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

describe("الجلسة في الذاكرة بس: البرنامج ما بيدخلش لوحده بعد فتحه", () => {
  it("عميل Supabase ما بيحفظش الجلسة في التخزين أبدًا", () => {
    assert.ok(html.includes("persistSession:false"), "persistSession:false ناقصة");
    assert.ok(!html.includes("persistSession:true"), "الجلسة لسه بتتحفظ في التخزين");
  });
  it("boot بيمسح أي توكن قديم وبيبدأ من شاشة الدخول من غير دخول تلقائي", () => {
    const block = blockBetween("async function boot(){", "async function doLogin(){", "بلوك boot");
    assert.ok(block.includes("clearStoredAuthTokens()"), "مسح التوكنات القديمة ناقص في boot");
    assert.ok(!block.includes("hasStoredSession()"), "boot لسه بيعتمد على جلسة محفوظة");
    assert.ok(!block.includes("runSessionLoad()"), "boot لسه بيدخل تلقائيًا");
    assert.ok(block.includes("ov.style.display = 'flex'"), "boot لازم يفتح شاشة الدخول");
  });
  it("مفيش دالة بتدور على جلسة محفوظة عشان تدخل بيها", () => {
    assert.ok(!html.includes("function hasStoredSession("), "hasStoredSession لسه موجودة");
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
