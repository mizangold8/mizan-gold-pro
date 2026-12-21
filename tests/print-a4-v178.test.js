"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("طباعة A4 — v178", () => {
  it("A4 بهوامش 9مم ومفيش padding على body", () => {
    assert.ok(html.includes("@page{size:A4 portrait;margin:9mm}"), "الهوامش مش مضبوطة");
    assert.ok(html.includes('padding:0">\' + parts.body'), "body لسه فيه padding");
  });
  it("الخلايا والأرقام في سطر واحد", () => {
    assert.ok(html.includes("td{white-space:nowrap}"), "الأرقام لسه بتتقسم");
    assert.ok(html.includes("font-variant-numeric:tabular-nums"), "مفيش أرقام ثابتة العرض");
  });
  it("الأرقام الطويلة بتتصغّر تلقائيًا والإجمالي في سطر", () => {
    assert.ok(html.includes("function fitNum(txt, base)"), "مفيش تصغير تلقائي");
    assert.ok(html.includes(".grand{margin-top:12px;background:#fde7f1"), "الإجمالي مش مضبوط");
  });
});
