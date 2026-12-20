"use strict";
/* فحص آلي: أي دالة معرّفة جوه بلوك إدخال الصنف (IIFE) وبيتنادى عليها من بلوك السكريبت اللي بعده
   لازم تكون متعرّضة على window — وإلا الشاشة بترمي ReferenceError عند أول فتح وكل أزرارها بتفضل ميتة.
   (ده اللي حصل من v32 في شاشة المبيعات والمشتريات: fillTreeSelects / saleTreeCatOk / purchComposedName) */
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

function scriptBlocks(src) {
  const out = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(src))) out.push(m[1]);
  return out;
}

const blocks = scriptBlocks(html);
const entryIdx = blocks.findIndex((b) => b.includes('"use strict";') && b.includes("function fillTreeSelects("));
const entry = entryIdx >= 0 ? blocks[entryIdx] : "";
const later = blocks.slice(entryIdx + 1).join("\n");

function definedIn(block) {
  const names = new Set();
  const re = /^\s{0,4}(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
  let m;
  while ((m = re.exec(block))) names.add(m[1]);
  return names;
}

describe("بلوك إدخال الصنف: كل دالة بيتنادي عليها من بره متعرّضة على window", () => {
  it("لقينا بلوك إدخال الصنف والبلوك اللي بعده", () => {
    assert.ok(entryIdx > -1, "بلوك إدخال الصنف مش موجود");
    assert.ok(entry.length > 1000, "بلوك إدخال الصنف فاضي");
    assert.ok(later.length > 1000, "البلوك اللي بعد إدخال الصنف فاضي");
  });
  it("مفيش دالة محلية بيتنادي عليها من بلوك تاني من غير تصدير", () => {
    const exportsSet = new Set();
    const exRe = /window\.([A-Za-z_$][\w$]*)\s*=/g;
    let e;
    while ((e = exRe.exec(entry))) exportsSet.add(e[1]);
    const laterDefs = definedIn(later);
    const missing = [];
    definedIn(entry).forEach((name) => {
      if (exportsSet.has(name)) return;
      if (laterDefs.has(name)) return; /* معرّفة كمان في البلوك التالي — مش مشكلة */
      const called = new RegExp("(?<![\\w$.])" + name.replace(/\$/g, "\\$") + "\\s*\\(").test(later);
      if (called) missing.push(name);
    });
    assert.deepEqual(missing, [], "دوال محلية بيتنادي عليها من بلوك تاني ومش متعرّضة على window: " + missing.join(", "));
  });
  it("الدوال اللي شاشات الفاتورة بتستخدمها متعرّضة بالاسم", () => {
    ["fillTreeSelects", "saleTreeCatOk", "purchComposedName"].forEach((n) => {
      assert.ok(html.includes("window." + n + " = " + n + ";"), "window." + n + " مش معرّض");
    });
  });
  it("شاشات الفاتورة بتنادي fillTreeSelects من البلوك التاني (عشان التعريض يبقى هو الحل)", () => {
    const laterHas = /fillTreeSelects\(document\.getElementById\('saleTreeRoot'\)/.test(later);
    assert.ok(laterHas, "نداء fillTreeSelects في شاشة البيع مش موجود في البلوك التاني");
  });
});
