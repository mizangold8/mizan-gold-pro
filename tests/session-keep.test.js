"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الجلسة ما تنتهيش عند فشل التحميل المؤقت (فيه جلسة = مفيش شاشة دخول)", () => {
  it("afterLogin بيرجع حالات واضحة بدل true/false", () => {
    assert.ok(html.includes("return 'ok'"), "حالة ok مش موجودة");
    assert.ok(html.includes("return 'transient'"), "حالة transient مش موجودة");
    assert.ok(html.includes("return 'fatal'"), "حالة fatal مش موجودة");
    assert.ok(html.includes("return 'nosession'"), "حالة nosession مش موجودة");
    assert.ok(html.includes("return 'expired'"), "حالة expired مش موجودة");
  });
  it("boot ما بيوقعش لشاشة الدخول طالما فيه جلسة محفوظة", () => {
    assert.ok(html.includes("hasStoredSession"), "فحص الجلسة المحفوظة مش موجود");
    assert.ok(html.includes("runSessionLoad"), "محمّل الجلسة مع إعادة المحاولة مش موجود");
    assert.ok(html.includes("loadCurtain"), "ستارة إعادة المحاولة مش موجودة");
    assert.ok(!html.includes("if(s&&s.data&&s.data.session){ var ok=await afterLogin(); if(ok) return; }"), "المنطق القديم (سقوط لشاشة الدخول) لسه موجود");
  });
  it("أخطاء قراءة الحساب المؤقتة بتتعامل كـ transient مش سقوط للجلسة", () => {
    assert.ok(html.includes("catch (ePR) { return 'transient'; }"), "التقاط استثناء قراءة الحساب ناقص");
    assert.ok(html.includes("catch (eGU) { return 'transient'; }"), "التقاط استثناء التحقق من المستخدم ناقص");
  });
});
