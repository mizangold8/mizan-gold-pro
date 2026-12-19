"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const GM = require("../gold-math.js");

describe("derivePrice21 - سعر العيارات من سعر 21 بنسبة العيار على 21", () => {
  it("عيار 18 من 5810 = 4980 بالظبط", () => {
    assert.equal(GM.derivePrice21(5810, 18), 4980);
  });
  it("عيار 24 من 5810 = 6640 بالظبط (5810×24÷21)", () => {
    assert.equal(GM.derivePrice21(5810, 24), 6640);
  });
  it("عيار 22 من سعر شراء 5760 = 6034.29 (تقريب نصف لأعلى بالقروش)", () => {
    assert.equal(GM.derivePrice21(5760, 22), 6034.29);
  });
  it("عيار 21 نفسه لا يتغير", () => {
    assert.equal(GM.derivePrice21(5810.5, 21), 5810.5);
  });
  it("سعر صفر أو عيار صفر = صفر", () => {
    assert.equal(GM.derivePrice21(0, 18), 0);
    assert.equal(GM.derivePrice21(5810, 0), 0);
  });
});

describe("أوزان مكافئة لعيار 21 بالميلي جرام", () => {
  it("4800 ميلي عيار 18 = 4114 ميلي مكافئ 21 (4800×18÷21=4114.28)", () => {
    assert.equal(GM.weightTo21Mils(4800, 18), 4114);
  });
  it("4114 ميلي مكافئ 21 يرجع عيار 18 = 4800 ميلي (4114×21÷18=4799.66)", () => {
    assert.equal(GM.weightFrom21Mils(4114, 18), 4800);
  });
  it("عيار 21 لا يتغير", () => {
    assert.equal(GM.weightTo21Mils(2090, 21), 2090);
  });
});

describe("شراء كسر - خصم النسبة من الإعدادات", () => {
  it("2.090 جم عيار 18 بسعر شراء 4937.00 وخصم 2% = صافي 10111.96 جنيه", () => {
    const r = GM.scrapNetCents(2090, 493700, 200);
    assert.equal(r.grossCents, 1031833); // 10318.33 جنيه (4937 × 2.09)
    assert.equal(r.discountCents, 20637); // 206.37 جنيه
    assert.equal(r.netCents, 1011196); // 10111.96 جنيه
  });
  it("خصم صفر يعني الصافي = الإجمالي", () => {
    const r = GM.scrapNetCents(1000, 500000, 0);
    assert.equal(r.netCents, r.grossCents);
  });
  it("وزن أو سعر صفر = صفر", () => {
    assert.deepEqual(GM.scrapNetCents(0, 500000, 200), { grossCents: 0, discountCents: 0, netCents: 0 });
  });
});

describe("localToday - تاريخ محلي YYYY-MM-DD", () => {
  it("يرجع صيغة YYYY-MM-DD", () => {
    assert.match(GM.localToday(), /^\d{4}-\d{2}-\d{2}$/);
  });
  it("يساوي تاريخ الجهاز المحلي", () => {
    const d = new Date();
    const exp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    assert.equal(GM.localToday(), exp);
  });
});

describe("roundHalfUpDiv - تقريب نصف لأعلى بأعداد صحيحة", () => {
  it("5÷2 = 3 و 4÷2 = 2 و 3÷2 = 2", () => {
    assert.equal(GM.roundHalfUpDiv(5, 2), 3);
    assert.equal(GM.roundHalfUpDiv(4, 2), 2);
    assert.equal(GM.roundHalfUpDiv(3, 2), 2);
  });
});
