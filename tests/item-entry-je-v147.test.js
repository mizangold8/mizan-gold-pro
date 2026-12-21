"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("قيد إدخال الصنف — v147", () => {
  it("إدخال صنف من غير طرف مابيتحملش على الموردين", () => {
    assert.ok(html.includes("var hasParty = !!(row.supplier_id || row.party_id || row.trader_id);"), "مفيش فحص الطرف");
    assert.ok(html.includes("var other = hasParty ? acct('ap') : (acct('opening_equity') || acct('ap'));"), "الطرف الدائن مش متظبط");
  });
  it("الوصف بيتغير حسب وجود الطرف", () => {
    assert.ok(html.includes("var otherMemo = hasParty ? 'موردون' : 'رصيد افتتاحي';"), "مفيش وصف ديناميكي");
    assert.ok(html.includes("jl(other, 0, cost, null, null, otherMemo)"), "السطر الدائن لسه بيقول موردون");
  });
});
