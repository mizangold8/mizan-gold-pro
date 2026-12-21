"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("شاشة الشراء: المصنعية والحد الأدنى من الشجرة", () => {
  it("فيها خانة حد أدنى للمصنعية", () => {
    assert.ok(html.includes('id="plMinMaking"'), "خانة الحد الأدنى مش موجودة");
  });
  it("التعبئة بتشتغل على تغيير التصنيف والعيار", () => {
    assert.ok(html.includes("function purchTreeDefaults()"), "دالة الافتراضي مش موجودة");
    const i = html.indexOf("function purchTreeDefaults()");
    const seg = html.slice(i, i + 1200);
    assert.ok(/treeMakingByKarat\(karat\)/.test(seg), "لازم تقرا من الشجرة");
    assert.ok(/plMaking/.test(seg) && /plMinMaking/.test(seg), "لازم تعبّي المصنعية والحد الأدنى");
    assert.ok(/purchComposedName\(\)/.test(seg), "لازم تعبّي الاسم الناتج من التصنيفات");
  });
  it("سطر الشراء بياخد الحد الأدنى ويحفظه على الصنف", () => {
    assert.ok(/minMaking: minMaking/.test(html), "السطر مش شايل الحد الأدنى");
    assert.ok(/min_making_per_g: mnRow/.test(html), "الحفظ مش بياخد الحد الأدنى");
  });
});
