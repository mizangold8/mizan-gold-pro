"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("مفيش خروج من الشاشة مع كل نشر — v198", () => {
  it("مفيش تحديث تلقائي بيقطع الشغل", () => {
    assert.ok(!html.includes("gsAutoReload"), "لسه فيه reload تلقائي");
  });
  it("شاشة الدخول مش بتظهر قبل التأكد من الجلسة", () => {
    assert.ok(html.includes('id="bootSplash"'), "مفيش شاشة انتظار");
    const i = html.indexOf('id="loginOverlay"');
    const tag = html.slice(i - 40, i + 300);
    assert.ok(tag.includes("display:none"), "شاشة الدخول لسه ظاهرة افتراضيًا");
  });
  it("شاشة الانتظار بتتشال في الحالتين", () => {
    assert.ok(html.includes("if (bs) bs.style.display = 'none';"), "شاشة الانتظار مش بتتشال");
  });
});
