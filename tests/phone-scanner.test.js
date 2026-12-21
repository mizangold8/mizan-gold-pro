"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const bridge = fs.readFileSync(path.join(root, "bridge", "server.js"), "utf8");

describe("سكانر الموبايل: زرار مستقل «استخدام الموبايل كسكانر»", () => {
  it("الزرار مستقل بنصه المطلوب", () => {
    assert.ok(html.includes("استخدام الموبايل كسكانر"), "نص الزرار مش موجود");
    assert.ok(html.includes("id = 'scanNavBtn'") || html.includes("id='scanNavBtn'") || html.includes('id="scanNavBtn"'), "الزرار مالوش معرّف مستقل");
  });
  it("الزرار مش مربوط بزرار كاميرا الفاتورة", () => {
    const i = html.indexOf("scanNavBtn");
    const seg = html.slice(i - 400, i + 900);
    assert.ok(!/saleCameraBtn/.test(seg), "الزرار متلخبط مع كاميرا الفاتورة");
  });
  it("الموبايل بيبعت الباركود للجسر بالكود بتاع الجهاز", () => {
    assert.ok(/\/scan\?key=' \+ encodeURIComponent\(k\)/.test(html), "إرسال الباركود مش بالكود");
  });
  it("الكمبيوتر بيسحب الأكواد الجديدة والفاتورة مفتوحة بس", () => {
    assert.ok(html.includes("/scan?since="), "السحب من الجسر مش موجود");
    assert.ok(/function invoiceOpen\(\)\{ return !!document\.getElementById\('saleBarcode'\)/.test(html), "السحب مش مربوط بالفاتورة المفتوحة");
  });
  it("صلاحية السكانر بتتقرا من السيرفر (device_status) مش من الشاشة بس", () => {
    assert.ok(/device_status/.test(html), "قراءة الصلاحية من السيرفر مش موجودة");
    assert.ok(/permissions\.scanner === true/.test(html), "شرط صلاحية السكانر مش موجود");
  });
  it("قايمة الأجهزة المسموح لها بتتبعت للجسر بالصلاحية", () => {
    assert.ok(html.includes("fetch('/allow'"), "إرسال قايمة السماح للجسر مش موجود");
    assert.ok(/p\.scanner === true/.test(html), "القايمة مش مفلترة على صلاحية السكانر");
  });
  it("الجسر بيرفض الباركود من جهاز مش في القايمة", () => {
    assert.ok(/p === '\/scan' && req\.method === 'POST'/.test(bridge), "مسار /scan مش موجود");
    const i = bridge.indexOf("if (p === '/scan' && req.method === 'POST')");
    const seg = bridge.slice(i, i + 200);
    assert.ok(/isAllowed/.test(seg), "مسار /scan مش بيتأكد من صلاحية الجهاز");
  });
});
