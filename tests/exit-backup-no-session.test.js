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

describe("البرنامج ما بيحفظش كلمات مرور، والخروج الصريح بس هو اللي يمسح الجلسة", () => {
  it("عميل Supabase بيحفظ الجلسة على الجهاز (persistSession:true) فالتحديث ما بيخرّجش المستخدم", () => {
    assert.ok(html.includes("persistSession:true"), "persistSession:true ناقصة — الجلسة لازم تتحفظ على الجهاز");
    assert.ok(!html.includes("persistSession:false"), "persistSession:false لسه موجودة — التحديث هيخرّج المستخدم");
  });
  it("بدء التشغيل بيستعيد الجلسة المحفوظة، وشاشة الدخول بس من غير جلسة أو بعد خروج صريح", () => {
    const block = blockBetween("async function boot(){", "async function doLogin(){", "بلوك boot");
    assert.ok(block.includes("getSession()"), "boot لازم يقرأ الجلسة المحفوظة");
    assert.ok(block.includes("runSessionLoad(false)"), "boot لازم يكمل الدخول من الجلسة المستعادة");
    assert.ok(block.includes("ov.style.display = 'flex'"), "شاشة الدخول لازم تظهر عند غياب الجلسة");
    assert.ok(block.indexOf("clearStoredAuthTokens()") > block.indexOf("out="), "مسح التوكنات في boot لازم يكون مشروط بعلامة الخروج");
  });
  it("خانة كلمة المرور ما بتطلبش من المتصفح يحفظها (autocomplete=off) وبتتفرّغ بعد الدخول", () => {
    assert.ok(!html.includes('autocomplete="current-password"'), "لسه فيه خانة بتطلب حفظ كلمة المرور في المتصفح");
    const block = blockBetween("async function doLogin(){", "/* ---------- الخروج:", "بلوك doLogin");
    assert.ok(block.includes("passEl.value = ''"), "كلمة المرور لازم تتفرّغ من الخانة بعد نجاح الدخول");
  });
  it("مسح كلمات المرور بيفرّغ خانات الباسورد وتوكنات الجلسة ومتغيرات الحساب", () => {
    const block = blockBetween("function wipePasswordsAndSession() {", "async function doFinalExit() {", "بلوك wipePasswordsAndSession");
    assert.ok(block.includes("clearStoredAuthTokens()"), "المسح لازم يشيل توكنات الجلسة من التخزين");
    assert.ok(block.includes("input[type=\"password\"]"), "المسح لازم يفرّغ كل خانات كلمات المرور في الصفحة");
    assert.ok(block.includes("APP.profile = null"), "المسح لازم يصفّر بيانات الحساب في الذاكرة");
  });
});

describe("الخروج: رسالة النسخة الاحتياطية لصاحب المحل قبل الخروج", () => {
  it("مودال الخروج فيه سؤال النسخة الاحتياطية وأزرار نعم/لا/إلغاء", () => {
    assert.ok(html.includes("هل تريد أخذ نسخه احتياطيه الان"), "نص سؤال النسخة الاحتياطية ناقص");
    for (const id of ["exitBkYes", "exitBkNo", "exitBkCancel", "exitBkMsg"]) {
      assert.ok(html.includes('id="' + id + '"'), id + " مش موجود في مودال الخروج");
    }
    assert.ok(html.includes("exitBackupModal"), "مودال الخروج مش موجود");
  });
  it("السؤال بيظهر لصاحب المحل (ومالك البرنامج) بس — غيره بيخرج على طول مع المسح", () => {
    const block = blockBetween("function appExit() {", "window.appExit = appExit;", "بلوك appExit");
    assert.ok(block.includes("isExitPromptOwner()"), "appExit لازم يفرّق صاحب المحل عن غيره");
    const ownerBlock = blockBetween("function isExitPromptOwner() {", "function wipePasswordsAndSession() {", "بلوك isExitPromptOwner");
    assert.ok(ownerBlock.includes("'shop_owner'"), "دور صاحب المحل ناقص في فحص الخروج");
    assert.ok(ownerBlock.includes("showExitBackupModal()") === false, "فحص الصلاحية نفسه ما يعرضش حاجة");
    assert.ok(block.includes("showExitBackupModal()"), "صاحب المحل لازم يشوف سؤال النسخة");
    assert.ok(block.includes("doFinalExit()"), "غير صاحب المحل لازم يخرج على طول");
  });
  it("كل أزرار تسجيل الخروج في البرنامج بتعدي على appExit", () => {
    assert.ok((html.match(/appExit\(\)/g) || []).length >= 4, "نقاط الخروج لازم تكون مربوطة بـappExit (مودال + ستارة + انتهاء اشتراك + شريط التنقل)");
  });
  it("«لا» بتخرج وتمسح كلمات المرور والجلسة أثناء الخروج", () => {
    const block = blockBetween("async function doFinalExit() {", "function appExit() {", "بلوك doFinalExit");
    assert.ok(block.indexOf("wipePasswordsAndSession()") > -1 && block.indexOf("wipePasswordsAndSession()") < block.indexOf("location.replace"), "المسح لازم يحصل قبل النقل لشاشة الدخول");
    assert.ok(block.includes("signOut"), "الخروج لازم يسجّل خروج من Supabase");
    assert.ok(html.includes("exitBkNo"), "زرار «لا» ناقص");
  });
  it("«إلغاء» بيرجع للبرنامج من غير خروج", () => {
    const block = blockBetween("function showExitBackupModal() {", "async function exitBkYes() {", "بلوك showExitBackupModal");
    assert.ok(block.includes("__exitInProgress = false"), "إلغاء الخروج لازم يحرّر حالة الخروج");
    assert.ok(block.includes("style.display = 'none'"), "إلغاء الخروج لازم يقفل المودال");
  });
});

describe("النسخة الاحتياطية عند اختيار «نعم»: سؤال مكان الحفظ", () => {
  it("تجميع النسخة بيغطي جداول المحل الأساسية من غير كلمات مرور أو توكنات", () => {
    const block = blockBetween("var BK_SHOP_TABLES", "function bkFileName() {", "بلوك جداول وتجميع النسخة الاحتياطية");
    for (const t of ["inventory_items", "invoices", "invoice_lines", "payments", "customers", "treasuries", "journal_entries", "journal_lines"]) {
      assert.ok(block.includes("'" + t + "'"), t + " ناقصة من جداول النسخة الاحتياطية");
    }
    assert.ok(!block.includes("profiles"), "جدول الحسابات (فيه بيانات دخول) مينفعش يدخل النسخة");
    assert.ok(!/password|auth-token|refresh_token/.test(block), "النسخة مينفعش تحتوي كلمات مرور أو توكنات");
  });
  it("النسخة بتتسأل عن مكان حفظها (showSaveFilePicker) وبترجع للتنزيل كاحتياطي", () => {
    const block = blockBetween("async function bkSaveBackupFile(blob, name) {", "async function bkCollect() {", "بلوك bkSaveBackupFile");
    assert.ok(block.includes("showSaveFilePicker"), "سؤال مكان حفظ النسخة ناقص");
    assert.ok(block.includes("AbortError"), "إلغاء اختيار المكان لازم يتعرف كإلغاء");
    assert.ok(block.includes("return 'cancelled'"), "إلغاء مكان الحفظ لازم يرجّع cancelled");
    assert.ok(block.includes("a.download = name"), "احتياطي التنزيل ناقص لما المتصفح ما يدعمش الحفظ المباشر");
  });
  it("إلغاء مكان الحفظ أو فشل النسخة ما بيخرجش المستخدم (بيفضل جوه ويرجع له المودال)", () => {
    const block = blockBetween("async function exitBkYes() {", "var BK_SHOP_TABLES", "بلوك exitBkYes");
    assert.ok(block.includes("res === 'cancelled'"), "مسار إلغاء الحفظ ناقص في تأكيد النسخة");
    assert.ok(block.includes("لم يتم الخروج"), "رسالة بقاء المستخدم جوه البرنامج ناقصة");
    const cancelIdx = block.indexOf("res === 'cancelled'");
    const finalIdx = block.indexOf("doFinalExit()");
    assert.ok(finalIdx > cancelIdx, "الخروج النهائي لازم يحصل بعد التأكد من حفظ النسخة");
  });
  it("النسخة بتتجمع وتتحفظ قبل أي مسح للجلسة (وهي لسه شغالة)", () => {
    const block = blockBetween("async function exitBkYes() {", "var BK_SHOP_TABLES", "بلوك exitBkYes");
    const collectIdx = block.indexOf("bkCollect()");
    const saveIdx = block.indexOf("bkSaveBackupFile(blob, name)");
    const exitIdx = block.indexOf("doFinalExit()");
    assert.ok(collectIdx > -1 && saveIdx > collectIdx && exitIdx > saveIdx, "الترتيب لازم: تجميع ← حفظ في المكان ← خروج ومسح");
  });
});
