"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("إدخال الصنف على الموبايل — v148", () => {
  it("صف مكان الشراء والمصنّع وزرار إدارة بيلف جوه الشاشة", () => {
    assert.ok(html.includes('[data-field="place"]>div{flex-wrap:wrap!important}'), "مفيش قاعدة اللف");
    assert.ok(html.includes('[data-field="place"] select,[data-field="place"] #managePlaces{flex:1 1 100%!important'), "مفيش قاعدة العرض الكامل");
  });
});
