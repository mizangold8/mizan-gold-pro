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

describe("الجلسة بتفضل بعد التحديث وإعادة فتح البرنامج (شكوى متكررة)", () => {
  it("عميل Supabase بيحفظ الجلسة في التخزين (persistSession:true)", () => {
    assert.ok(html.includes("persistSession:true"), "persistSession:true ناقصة — الجلسة لازم تتحفظ على الجهاز");
    assert.ok(!html.includes("persistSession:false"), "persistSession:false لسه موجودة — التحديث هيخرّج المستخدم");
  });
  it("boot بيستعيد الجلسة المحفوظة ويدخل بيها بدل شاشة الدخول", () => {
    const block = blockBetween("async function boot(){", "async function doLogin(){", "بلوك boot");
    assert.ok(block.includes("getSession()"), "boot لازم يقرأ الجلسة المحفوظة بـ getSession");
    assert.ok(block.includes("runSessionLoad(false)"), "boot لازم يكمل تحميل بيانات المحل من الجلسة المستعادة");
    assert.ok(block.includes("ov.style.display = 'flex'"), "شاشة الدخول لازم تظهر بس لما مفيش جلسة");
  });
  it("boot ما بيمسحش التوكنات عند كل فتح — المسح بس بعد خروج صريح (out=)", () => {
    const block = blockBetween("async function boot(){", "async function doLogin(){", "بلوك boot");
    const outIdx = block.indexOf("out=");
    const clrIdx = block.indexOf("clearStoredAuthTokens()");
    assert.ok(outIdx > -1 && clrIdx > outIdx, "مسح التوكنات في boot لازم يكون مشروط بعلامة الخروج out=");
  });
  it("الخروج الصريح لسه بيمسح الجلسة المحلية قبل النقل لشاشة الدخول", () => {
    const block = blockBetween("async function doFinalExit() {", "function appExit() {", "بلوك doFinalExit");
    const localIdx = block.indexOf("signOut({ scope: 'local' })");
    const replIdx = block.indexOf("location.replace");
    assert.ok(localIdx > -1 && replIdx > localIdx, "signOut المحلي لازم يحصل قبل النقل لشاشة الدخول");
    assert.ok(block.includes("wipePasswordsAndSession()"), "الخروج لازم يمسح كلمات المرور والجلسة");
  });
});

describe("أداء الدخول ولوحة التحكم: طلبات متوازية بدل متسلسلة", () => {
  it("afterLogin بيجيب بيانات المحل في طلب shops واحد (من غير طلبين زيادة)", () => {
    const block = blockBetween("async function afterLogin(){", "/* ---------- تحميل بيانات المحل", "بلوك afterLogin");
    assert.equal((block.match(/from\('shops'\)/g) || []).length, 1, "لازم طلب shops واحد بس في afterLogin");
    assert.ok(block.includes("gold_gain_enabled,scrap_discount"), "طلب shops لازم يجيب gold_gain_enabled وscrap_discount معاه");
    assert.ok(block.includes("s.data.gold_gain_enabled"), "تفعيل حساب الربح لازم ييجي من طلب المحل الواحد");
    assert.ok(block.includes("s.data.scrap_discount"), "خصم الكسر لازم ييجي من طلب المحل الواحد");
  });
  it("أسعار الذهب المعتمدة بتتحمل في الخلفية مش بتعطل باقي التهيئة", () => {
    const block = blockBetween("async function afterLogin(){", "/* ---------- تحميل بيانات المحل", "بلوك afterLogin");
    assert.ok(!block.includes("await sb.from('gold_prices')"), "جلب أسعار الذهب ما ينفعش يفضل await معطل");
    assert.ok(block.includes(".then(function (gp)"), "جلب أسعار الذهب لازم يكون .then في الخلفية");
  });
  it("لوحة التحكم بتطلب كل بياناتها بالتوازي (Promise.all) مش ورا بعض", () => {
    const block = blockBetween("async function dashOpen() {", "/* ---------- شاشات قيد التنفيذ", "بلوك dashOpen");
    assert.ok(block.includes("Promise.all"), "بيانات لوحة التحكم لازم تتطلب بالتوازي");
    assert.ok(!/await SB\.from\('treasuries'\)/.test(block), "الخزن ما ينفعش يفضل await متسلسل");
    assert.ok(!/await SB\.from\('inventory_items'\)/.test(block), "المخزن ما ينفعش يفضل await متسلسل");
    assert.ok(!/await SB\.from\('payments'\)/.test(block), "آخر حركات الخزنة ما ينفعش يفضل await متسلسل");
  });
  it("جلب سعر آي صاغة كل دقيقتين وبمهلة زمنية، ونبض الاتصال كل دقيقة", () => {
    assert.ok(html.includes("fetchIsaghaPrice(true); }, 120000)"), "تحديث سعر آي صاغة لازم كل ١٢٠ ثانية مش كل دقيقة");
    assert.ok(html.includes("setInterval(pingCloud, 60000)"), "نبض الاتصال لازم كل ٦٠ ثانية");
    const block = blockBetween("async function fetchIsaghaPrice(force) {", "window.fetchIsaghaPrice = fetchIsaghaPrice;", "بلوك fetchIsaghaPrice");
    assert.ok(block.includes("AbortController"), "جلب السعر لازم يكون له مهلة إلغاء");
  });
});
