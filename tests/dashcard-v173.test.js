"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("كارت التقارير معرّف — v173", () => {
  it("dashCard معرّفة قبل الاستخدام", () => {
    const def = html.indexOf("function dashCard(");
    const use = html.indexOf("dashCard('فواتير في المدة'");
    assert.ok(def > 0, "مفيش تعريف dashCard");
    assert.ok(use > 0, "مفيش استخدام");
    assert.ok(def < use, "التعريف بعد الاستخدام");
  });
});
