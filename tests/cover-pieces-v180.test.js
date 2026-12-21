"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("عدد القطع بعيد عن وزن الغلاف — v180", () => {
  it("عدد القطع مش بعد الغلاف", () => {
    const cover = html.indexOf('data-field="cover"');
    const pieces = html.indexOf('data-field="pieces"');
    const status = html.indexOf('data-field="status"');
    assert.ok(pieces > status, "عدد القطع لسه جنب الغلاف");
    assert.ok(cover < status, "ترتيب الغلاف اتغير");
  });
  it("خانة عدد القطع واحدة بس", () => {
    assert.equal((html.match(/id="pieces"/g) || []).length, 1, "فيه أكتر من خانة عدد قطع");
  });
  it("الحساب مش بيستخدم عدد القطع مع الغلاف", () => {
    assert.ok(html.includes("var totalW = round2(w + coverG);"), "الحساب اتغير");
  });
});
