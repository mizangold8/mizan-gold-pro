"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const sw = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8");

describe("التحديث التلقائي — v150", () => {
  it("service worker بياخد المكان على الطول", () => {
    assert.ok(sw.includes("self.skipWaiting()"), "مفيش skipWaiting");
    assert.ok(sw.includes("self.clients.claim()"), "مفيش clients.claim");
    assert.ok(/goldshop-shell-v\d+/.test(sw), "اسم الكاش مفيهوش رقم النسخة");
  });
  it("index.html وversion.json بيجوا من الشبكة الأول", () => {
    assert.ok(sw.includes("cache: 'no-store'"), "مفيش network-first");
    assert.ok(sw.includes("url.pathname.endsWith('/version.json')"), "version.json مش في مسار الشبكة");
  });
  it("فحص النسخة مبيعملش reload تلقائي — زرار بس (قرار 2026-12-21 22:10)", () => {
    assert.ok(!html.includes("gsAutoReload"), "لسه فيه تحديث تلقائي بيخرج المستخدم من شغله");
    assert.ok(html.includes("فيه تحديث جديد للبرنامج"), "مفيش زرار تحديث");
  });
});
