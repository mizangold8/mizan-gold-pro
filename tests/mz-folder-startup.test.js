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

describe("الفحص الصامت عن فولدر الحفظ عند فتح البرنامج", () => {
  it("mzPermSilent بتسأل المتصفح عن الإذن بس — من غير ما تطلبه", () => {
    const block = blockBetween("async function mzPermSilent(", "async function mzEnsureDirs(", "بلوك mzPermSilent");
    assert.ok(block.includes("queryPermission"), "queryPermission ناقصة في الفحص الصامت");
    assert.ok(!block.includes("requestPermission"), "الفحص الصامت مينفعش يطلب إذن من المتصفح");
  });
  it("mzCheckFolderSilent بيدور على الفولدر المحفوظ من غير ما ينشئ حاجة ومن غير طلب إذن", () => {
    const block = blockBetween("async function mzCheckFolderSilent(", "async function mzPickFolder(", "بلوك mzCheckFolderSilent");
    assert.ok((block.match(/create: false/g) || []).length >= 2, "التحقق لازم يكون create:false (فحص بس، من غير إنشاء)");
    assert.ok(!block.includes("requestPermission"), "فحص بدء التشغيل مينفعش يطلب إذن");
    assert.ok(block.includes("mzLoadHandle()"), "الفحص لازم يبدأ بتحميل المقبض المحفوظ");
  });
  it("mzEnsureDirs بتقبل وضع صامت (silent) بيستخدم الفحص من غير طلب إذن", () => {
    const block = blockBetween("async function mzEnsureDirs(", "window.mzEnsureDirs = mzEnsureDirs;", "بلوك mzEnsureDirs");
    assert.ok(block.includes("opts && opts.silent"), "خيار silent ناقص في mzEnsureDirs");
    assert.ok(block.includes("mzPermSilent(root, true)"), "الوضع الصامت لازم يستخدم mzPermSilent");
  });
  it("قراءة صور المخزن بتتم بالفحص الصامت برضه (من غير أسئلة عند فتح تبويب المخزن)", () => {
    assert.ok(html.includes("mzEnsureDirs({ silent: true })"), "تحميل صور المخزن لازم يكون صامتًا");
  });
});

describe("حالة الفولدر محفوظة بشكل دائم على الجهاز", () => {
  it("فيه مفتاح حالة دائم (localStorage) ودوال قراءة/كتابة له", () => {
    assert.ok(html.includes("goldshop_mz_folder_state_v1"), "مفتاح حالة الفولدر الدائم ناقص");
    assert.ok(html.includes("function mzFolderStateGet("), "mzFolderStateGet مش موجودة");
    assert.ok(html.includes("function mzFolderStateSet("), "mzFolderStateSet مش موجودة");
  });
  it("أي استخدام ناجح للفولدر بيعلّم الحالة found", () => {
    const block = blockBetween("async function mzEnsureDirs(", "window.mzEnsureDirs = mzEnsureDirs;", "بلوك mzEnsureDirs");
    assert.ok(block.includes("status: 'found'"), "نجاح mzEnsureDirs لازم يحفظ status found");
  });
  it("اختيار فولدر جديد بالبيكر بيعلّم الحالة found", () => {
    const block = blockBetween("async function mzPickFolder(", "async function mzFixFolder(", "بلوك mzPickFolder");
    assert.ok(block.includes("status: 'found'"), "mzPickFolder لازم يحفظ status found بعد اختيار ناجح");
  });
});

describe("قرار بدء التشغيل: سؤال أول مرة بس أو عند فقد الفولدر", () => {
  it("فحص بدء التشغيل موجود ومربوط بحدث app:ready", () => {
    assert.ok(html.includes("async function mzStartupFolderCheck("), "mzStartupFolderCheck مش موجودة");
    assert.ok(/app:ready[\s\S]{0,120}mzStartupFolderCheck\(\)/.test(html), "app:ready لازم ينادي فحص بدء التشغيل");
  });
  it("لو الفولدر موجود بيحدّث الحالة found في صمت من غير أي مودال", () => {
    const block = blockBetween("async function mzStartupFolderCheck(", "document.addEventListener('click'", "بلوك mzStartupFolderCheck");
    const foundIdx = block.indexOf("if (chk.found)");
    const showIdx = block.indexOf("mzShowWarnModal(chk.reason)");
    assert.ok(foundIdx > -1 && showIdx > foundIdx, "ترتيب قرار الفحص غلط");
    const foundSegment = block.slice(foundIdx, showIdx);
    assert.ok(foundSegment.includes("status: 'found'"), "عند وجود الفولدر الحالة لازم تتحدث found");
    assert.ok(!foundSegment.includes("mzShowWarnModal"), "عند وجود الفولدر مينفعش يظهر أي تنبيه");
  });
  it("لو الفولدر مش موجود والحالة missing-asked من قبل: سكوت (مفيش إزعاج كل تشغيل)", () => {
    const block = blockBetween("async function mzStartupFolderCheck(", "document.addEventListener('click'", "بلوك mzStartupFolderCheck");
    assert.ok(block.includes("st.status === 'missing-asked'"), "شرط السكوت بعد سؤال الفقد ناقص");
  });
  it("لو الفولدر مش موجود وهو أول استخدام أو كان موجود وضاع: بيسأل مرة وبيحفظ missing-asked", () => {
    const block = blockBetween("async function mzStartupFolderCheck(", "document.addEventListener('click'", "بلوك mzStartupFolderCheck");
    const setIdx = block.indexOf("status: 'missing-asked'");
    const showIdx = block.indexOf("mzShowWarnModal(chk.reason)");
    assert.ok(setIdx > -1 && showIdx > -1 && setIdx < showIdx, "الحالة missing-asked لازم تتحفظ قبل عرض السؤال");
    assert.ok(!block.includes("requestPermission"), "فحص بدء التشغيل مينفعش يطلب إذن متصفح");
  });
  it("المتصفح اللي ما بيدعمش اختيار فولدر مش بيتسأل كل مرة برضه", () => {
    const block = blockBetween("async function mzStartupFolderCheck(", "document.addEventListener('click'", "بلوك mzStartupFolderCheck");
    assert.ok(block.includes("!window.showDirectoryPicker"), "حماية المتصفح غير الداعم ناقصة في فحص بدء التشغيل");
  });
});

describe("مودال التنبيه والإصلاح من غير إزعاج", () => {
  it("زرار لاحقًا بيحفظ missing-asked عشان التشغيل الجاي ما يسألش تاني", () => {
    const block = blockBetween("function mzShowWarnModal(", "async function mzWarnNoFolder(", "بلوك mzShowWarnModal");
    assert.ok(block.includes("mzFolderStateSet({ status: 'missing-asked'"), "لاحقًا لازم تحفظ missing-asked بشكل دائم");
  });
  it("زرار الاختيار بيجرب إصلاح المقبض المحفوظ الأول وبيرجع للاختيار اليدوي كاحتياطي", () => {
    const warnBlock = blockBetween("function mzShowWarnModal(", "async function mzWarnNoFolder(", "بلوك mzShowWarnModal");
    assert.ok(warnBlock.includes("mzFixFolder()"), "زرار الاختيار لازم ينادي mzFixFolder");
    const fixBlock = blockBetween("async function mzFixFolder(", "var __mzWarnLast", "بلوك mzFixFolder");
    assert.ok(fixBlock.includes("mzPerm(chk.handle, true)"), "الإصلاح لازم يحاول إذن المقبض المحفوظ الأول (بضغطة المستخدم)");
    assert.ok(fixBlock.includes("mzPickFolder()"), "الإصلاح لازم يرجع لاختيار فولدر يدويًا كاحتياطي");
  });
  it("تنبيه الحفظ الفعلي (عند حفظ صورة/مستند فعلًا) لسه موجود مرة واحدة في الجلسة", () => {
    const block = blockBetween("async function mzWarnNoFolder(", "window.mzWarnNoFolder = mzWarnNoFolder;", "بلوك mzWarnNoFolder");
    assert.ok(block.includes("__mzWarnLast"), "خنق الجلسة (throttle) ناقص في تنبيه الحفظ");
    assert.ok(block.includes("mzStartupFolderCheck()"), "مسار بدء التشغيل في التنبيه لازم يعدي على قرار الحالة الدائمة");
  });
});
