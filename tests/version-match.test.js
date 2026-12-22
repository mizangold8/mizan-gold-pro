"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const ver = JSON.parse(fs.readFileSync(path.join(root, "version.json"), "utf8"));
const serviceWorker = fs.readFileSync(path.join(root, "sw.js"), "utf8");

describe("تطابق رقم البناء - مفيش «تحديث جديد» وهمي", () => {
  it("الثابت BUILD داخل الصفحة يساوي build في version.json", () => {
    const m = html.match(/var BUILD = '([^']+)'/);
    assert.ok(m, "BUILD مش موجود في index.html");
    assert.equal(m[1], ver.build);
  });
  it("نص شارة البناء المرئية buildTag يساوي build في version.json", () => {
    const m = html.match(/id="buildTag"[^>]*>build ([^<]+)</);
    assert.ok(m, "buildTag مش موجود في index.html");
    assert.equal(m[1].trim(), ver.build);
  });
  it("رقم النسخة ظاهر على الشاشة جنب الختم (versionTag = v + version)", () => {
    const m = html.match(/id="versionTag"[^>]*>([^<]+)</);
    assert.ok(m, "versionTag مش موجود في index.html");
    assert.equal(m[1].trim(), 'v' + ver.version);
  });
  it("ذاكرة الخدمة تستخدم رقم الإصدار نفسه لإزالة الملفات القديمة", () => {
    const m = serviceWorker.match(/const CACHE = 'goldshop-shell-(v\d+)'/);
    assert.ok(m, "رقم ذاكرة الخدمة مش موجود في sw.js");
    assert.equal(m[1], 'v' + ver.version);
  });
});
