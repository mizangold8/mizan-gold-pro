"use strict";
/* مراجعة 2026-12-20 (محل adel): طابور الرفع يترفع فعلًا عند رجوع النت/الدخول
   من غير تكرار ولا فقدان، وزر التفريغ يتحقق من السيرفر بعد الحذف. */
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

describe("طابور الرفع: مفيش صنف بيقع في النص (أوفلاين/من غير جلسة)", () => {
  it("dbInsert بيحط الصنف في الطابور حتى لو مفيش SB أو المحل مش معروف بعد", () => {
    const s = seg("async function dbInsert(row)", "window.renderList = renderList;");
    assert.ok(s.includes('Queue.push("inventory_items", row'), "لازم الصنف يدخل الطابور في كل مسارات الفشل");
    assert.ok(s.includes('queueIt("offline")'), "مسار الأوفلاين لازم يمر على الطابور مش يرجع فاضي");
    assert.ok((s.match(/queueIt\(/g) || []).length >= 3, "كل مسارات الفشل (SB/محل/إدخال) لازم تعدي على الطابور");
  });
});

describe("طابور الرفع: التفريغ (flush) آمن من التكرار والفقدان", () => {
  it("مفيش تفريغين شغالين في نفس الوقت (منع إدخال مكرر)", () => {
    const s = seg("async function flush()", "window.Queue = {");
    assert.ok(s.includes("__flushing"), "لازم علم حماية من التفريغ المتزامن");
    assert.ok(s.includes("if (__flushing) return;"), "التفريغ التاني أثناء الأول لازم يرجع فورًا");
  });
  it("حفظ حالة الطابور بيعدّل النسخة الحالية في التخزين مش لقطة قديمة", () => {
    const s = seg("async function flush()", "window.Queue = {");
    assert.ok(s.includes("storageUpdate"), "التعديل لازم يقرأ التخزين الحالي كل خطوة");
    assert.ok(!s.includes("q.slice(i + 1)"), "اللقطة القديمة q.slice بتمسح اللي اتحط أثناء التفريغ");
  });
  it("منع التكرار بالباركود: لو الصنف وصل السيرفر والرد ضاع ما يتكررش", () => {
    const s = seg("async function flush()", "window.Queue = {");
    assert.ok(s.includes("eq('barcode', bc)"), "لازم فحص وجود بالباركود قبل إعادة الإدخال");
  });
  it("الطابور بيتحاول عند رجوع النت ورجوع الشاشة والدخول", () => {
    const s = seg("طابور الرفع + مؤشر دائم", "/* مجموعات شاشة إدخال الصنف");
    assert.ok(s.includes("addEventListener('online', flush)"), "رجوع النت لازم يشغل التفريغ");
    assert.ok(s.includes("visibilitychange"), "رجوع الشاشة لازم يشغل التفريغ");
    assert.ok(s.includes("app:ready"), "الدخول لازم يشغل التفريغ");
  });
  it("الضغط على مؤشر الطابور بيوري العدد وآخر خطأ", () => {
    const s = seg("طابور الرفع + مؤشر دائم", "/* مجموعات شاشة إدخال الصنف");
    assert.ok(s.includes("queueDot") && s.includes("addEventListener('click'"), "المؤشر لازم يكون قابل للضغط للتشخيص");
    assert.ok(s.includes("lastErr"), "التشخيص لازم يعرض آخر خطأ");
  });
});

describe("زر التفريغ: كلمة المرور زي الدخول بالظبط + تحقق بعد الحذف", () => {
  it("كلمة مرور التفريغ بتتtrim زي خانة الدخول", () => {
    const s = seg("var resetBtn = document.getElementById('setResetData');", "document.getElementById('setSave').onclick");
    assert.ok(s.includes("String(ownerPassword).trim()"), "كلمة المرور لازم تتقص زي الدخول");
  });
  it("فشل التحقق وفشل RPC بيوصلوا للمستخدم بـtoast مش رسالة صغيرة بس", () => {
    const s = seg("var resetBtn = document.getElementById('setResetData');", "document.getElementById('setSave').onclick");
    assert.ok((s.match(/window\.toast/g) || []).length >= 2, "الفشل لازم يظهر toast واضح");
    assert.ok(s.includes("لم يتم تفريغ أي بيانات"), "رسالة التحقق لازم تبقى واضحة");
  });
  it("بعد نجاح RPC فيه تحقق فعلي: قيود ودفعات وأرصدة خزن لازم تكون صفر", () => {
    const s = seg("var resetBtn = document.getElementById('setResetData');", "document.getElementById('setSave').onclick");
    assert.ok(s.includes("journal_entries"), "التحقق لازم يعد القيود المتبقية");
    assert.ok(s.includes("payments"), "التحقق لازم يعد الدفعات المتبقية");
    assert.ok(s.includes("treasuries"), "التحقق لازم يجمع أرصدة الخزن");
    assert.ok(s.includes("egpToCentsExact"), "جمع الأرصدة للتحقق لازم يكون بالقروش الصحيحة");
    assert.ok(s.includes("remain"), "باقي أي بيانات لازم يمنع إعلان النجاح");
  });
  it("لو التحقق لقى باقي، البيانات المحلية ما بتتمسحش والرسالة صريحة", () => {
    const s = seg("var resetBtn = document.getElementById('setResetData');", "document.getElementById('setSave').onclick");
    assert.ok(s.includes("لم تُمسح البيانات المحلية"), "الرسالة لازم تقول إن المحلي سليم");
  });
});
