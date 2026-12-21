"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("loadAll: فلتر المحل جوه الاستعلام (مش على البروميس)", () => {
  it("مفيش sq.eq على نتيجة loadAll", () => {
    const bad = /loadAll\(function[\s\S]{0,600}?\}\);\s*\r?\n\s*if \(window\.APP && APP\.shopId\) sq = sq\.eq\('shop_id'/;
    assert.ok(!bad.test(html), "لسه فيه loadAll متبوع بـ sq.eq — الشاشة هتفضل «جارٍ التحميل»");
  });
  it("الفلتر جوه استعلام المخزن", () => {
    const i = html.indexOf("async function stockLoadDefault");
    const seg = html.slice(i, i + 900);
    assert.ok(/if \(window\.APP && APP\.shopId\) q = q\.eq\('shop_id', APP\.shopId\);/.test(seg), "فلتر المحل مش جوه الاستعلام");
  });
});
