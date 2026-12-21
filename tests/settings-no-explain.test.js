"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function settingsSeg() {
  const i = html.indexOf("mizanSettingsShell(");
  const j = html.indexOf("document.body.appendChild(m);", i);
  return html.slice(i, j);
}

describe("شاشة الإعدادات: مفيش أي سطر شرح", () => {
  it("مفيش سطور الشرح الصغيرة (font-size 11/12 + لون رمادي) في شاشة الإعدادات", () => {
    const seg = settingsSeg();
    const m = seg.match(/<div style="[^"]*font-size:1[12](?:\.5)?px[^"]*color:#6b7780[^"]*">[^<]{40,}<\/div>/g) || [];
    assert.equal(m.length, 0, "لسه فيه سطور شرح: " + m.map((x) => x.slice(0, 60)).join(" | "));
  });
  it("سطر شرح الوضع اتشال", () => {
    assert.ok(!html.includes("لبنى فاتح جدًا) هو الأساسي"), "سطر شرح الوضع لسه موجود");
  });
});
