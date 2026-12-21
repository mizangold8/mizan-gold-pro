"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("نبضة شغال/قافل — v169", () => {
  it("البرنامج بيسجل آخر ظهور للمحل", () => {
    assert.ok(html.includes("window.SB.from('shops').update({ last_seen_at: now }).eq('id', id)"), "مفيش تسجيل نبضة");
    assert.ok(html.includes("var EVERY = 25 * 60 * 1000;"), "معدل النبضة مش 25 دقيقة");
    assert.ok(html.includes("var boot = setInterval"), "مفيش إعادة محاولة لحد ما الجلسة تحدد المحل");
    assert.ok(html.includes("window.addEventListener('pagehide'"), "مفيش نبضة عند القفل");
  });
  it("اللوحة بتعرض شغال/قافل وآخر ظهور", () => {
    assert.ok(html.includes("function admLive(ts)"), "مفيش دالة الحالة");
    assert.ok(html.includes("شغال دلوقتي"), "مفيش نص شغال");
    assert.ok(html.includes("آخر ظهور '"), "مفيش وقت آخر ظهور");
  });
});
