"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

describe("حماية shopId في شاشة الأسعار — v155", () => {
  it("استعلامات الأسعار بتتخطى لو مفيش shopId", () => {
    const fns = ["async function gpSilverLoad()", "async function gpSilverLog()", "async function gpLoad()", "async function gpLogRender()"];
    fns.forEach(function (f) {
      const i = html.indexOf(f);
      assert.ok(i > 0, "مفيش " + f);
      const seg = html.slice(i, i + 900);
      /* v194: gpLoad بيستنى معرف المحل بدل ما يرجع على طول، وبعدها بيوقف برسالة */
      const okGuard = seg.includes("if (!(window.APP && APP.shopId)) return;")
        || (seg.includes("waited < 12000") && seg.includes("if (!(window.APP && APP.shopId)) {"));
      assert.ok(okGuard, "مفيش حماية في " + f);
    });
  });
});
