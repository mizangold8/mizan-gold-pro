"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("الإعدادات على الموبايل — v143", () => {
  it("سطر شرح خصم شراء الكسر اتشال", () => {
    assert.ok(!html.includes("بتتخصم من سعر شراء الكسر لما يكون من زبون"), "لسه فيه سطر الشرح");
  });
  it("سطر «مفيش عيارات مضافة» اتشال", () => {
    assert.ok(!html.includes("مفيش عيارات مضافة"), "لسه فيه سطر «مفيش عيارات مضافة»");
  });
  it("صف «إضافة عيار» مفيش فيه عمود ثابت 100px بيكسر الشاشة", () => {
    assert.ok(!html.includes("grid-template-columns:1fr 100px"), "لسه فيه عمود 100px");
    assert.ok(html.includes("grid-template-columns:minmax(0,1fr) 92px"), "صف العيار مش متظبط");
  });
  it("«الشكل» بيتحول لعمود واحد على الموبايل والخانات مش بتطلع بره الشاشة", () => {
    assert.ok(html.includes("#settingsModal #setLook{grid-template-columns:minmax(0,1fr)!important}"), "مفيش قاعدة #setLook للموبايل");
    assert.ok(html.includes("#settingsModal input,#settingsModal select{max-width:100%!important;box-sizing:border-box!important}"), "مفيش قاعدة عرض الخانات");
  });
});

describe("أسعار الذهب والفضة على الموبايل — v143", () => {
  it("الشبكة بقت عمود واحد على الموبايل", () => {
    assert.ok(html.includes('id="gpGrid"'), "مفيش gpGrid");
    assert.ok(html.includes("#gpModal #gpGrid{grid-template-columns:minmax(0,1fr)!important}"), "مفيش قاعدة gpGrid");
  });
  it("السجل بعرض كامل ومش بيكسر الحروف", () => {
    assert.ok(html.includes("#gpModal #gpLogBox,#gpModal #svLogBox{width:100%!important;min-width:0!important}"), "مفيش قاعدة السجل");
    assert.ok(html.includes("#gpModal #gpLogBox th,#gpModal #gpLogBox td"), "مفيش قاعدة منع كسر الحروف");
  });
});

describe("شراء وإضافة للمخزن على الموبايل — v143", () => {
  it("الصفوف بتتحول لعمود واحد على الموبايل", () => {
    assert.ok(html.includes("#purchModal #purchHead,#purchModal #purchLine,#purchModal #purchTreeGrid{grid-template-columns:minmax(0,1fr)!important}"), "مفيش قاعدة عمود واحد للشراء");
  });
  it("سطر شرح خانة التاجر اتشال", () => {
    assert.ok(!html.includes("purchPartyHint"), "لسه فيه purchPartyHint");
    assert.ok(!html.includes("اكتب الكود (زي AB)"), "لسه فيه سطر الشرح");
  });
});
