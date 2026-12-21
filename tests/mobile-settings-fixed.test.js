"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const css = (() => {
  const i = html.indexOf("function mizanSettingsShellCss");
  return html.slice(i, i + 6000);
})();

describe("إعدادات الموبايل: مفيش تحريك يمين وشمال", () => {
  it("قايمة الإعدادات على الموبايل شبكة ثابتة مش شريط بيتسحب", () => {
    assert.ok(/grid-template-columns:1fr 1fr!important/.test(css), "القايمة لازم تبقى شبكة عمودين");
    assert.ok(/\.mz-set-rail\{[^}]*overflow:hidden!important/.test(css), "مفيش سكرول أفقي في القايمة");
  });
  it("نافذة الإعدادات مش بتسكرول أفقي", () => {
    assert.ok(/#settingsModal\{overflow-y:auto!important;overflow-x:hidden!important\}/.test(css), "الأفقي لازم يتقفل");
  });
  it("الجداول الواسعة بتسكرول جوّه نفسها مش الصفحة", () => {
    assert.ok(/#settingsModal table\{[^}]*overflow-x:auto!important/.test(css), "الجدول يسكرول لوحده");
  });
  it("الخانات والصور مش بتعدي عرض الشاشة", () => {
    assert.ok(/#settingsModal input,#settingsModal select,#settingsModal textarea\{max-width:100%!important/.test(css), "الخانات محصورة");
    assert.ok(/#settingsModal img\{max-width:100%!important/.test(css), "الصور محصورة");
  });
});
