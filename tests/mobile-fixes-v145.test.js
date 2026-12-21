"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("قايمة الأقسام جوه الشاشة — v145", () => {
  it("القايمة بتتزحلق جوه الشاشة لو هتطلع بره الشمال", () => {
    assert.ok(html.includes("if (window.innerWidth - pr - pw < 8) { p.style.right = '8px';"), "مفيش ضبط لحدود الشاشة");
    assert.ok(html.includes("if (p.getBoundingClientRect().left < 0) p.style.right = '8px';"), "مفيش فحص الحد الشمال");
  });
});
