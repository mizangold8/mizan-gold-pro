/* حسابات الذهب والفلوس بأعداد صحيحة (ميلي جرام وقروش) — تقريب نصف لأعلى عند الناتج النهائي فقط.
   قاعدة العيار من المالك: النسبة على 21 (18 = 21 × 18 ÷ 21) وليست النقاء. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) { module.exports = factory(); }
  else { root.GoldMath = factory(); }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  function roundHalfUpDiv(n, d) {
    // n, d أعداد صحيحة موجبة، d > 0 — نتيجة صحيحة مقربة نصف لأعلى
    var q = Math.floor(n / d);
    var r = n - q * d;
    return (r * 2 >= d) ? q + 1 : q;
  }
  function toCents(egp) { return Math.round(Number(egp || 0) * 100); }
  function fromCents(c) { return c / 100; }
  // سعر عيار مشتق من سعر عيار 21 بنسبته على 21
  function derivePrice21Cents(base21Cents, karat) {
    var b = Math.round(Number(base21Cents || 0));
    var k = Math.round(Number(karat || 0));
    if (!(b > 0) || !(k > 0)) return 0;
    return roundHalfUpDiv(b * k, 21);
  }
  function derivePrice21(base21Egp, karat) { return fromCents(derivePrice21Cents(toCents(base21Egp), karat)); }
  // وزن بالميلي جرام مكافئ لعيار 21: وزن × عيار ÷ 21
  function weightTo21Mils(weightMils, karat) {
    var w = Math.round(Number(weightMils || 0));
    var k = Math.round(Number(karat || 0));
    if (!(w > 0) || !(k > 0)) return 0;
    return roundHalfUpDiv(w * k, 21);
  }
  // عكسها: ميلي مكافئ 21 إلى عيار معين: وزن × 21 ÷ عيار
  function weightFrom21Mils(weight21Mils, karat) {
    var w = Math.round(Number(weight21Mils || 0));
    var k = Math.round(Number(karat || 0));
    if (!(w > 0) || !(k > 0)) return 0;
    return roundHalfUpDiv(w * 21, k);
  }
  // شراء كسر: القيمة قبل الخصم ناقص نسبة الخصم (بالنقاط الأساسية: 2% = 200)
  function scrapNetCents(weightMils, pricePerGramCents, discountBps) {
    var w = Math.round(Number(weightMils || 0));
    var p = Math.round(Number(pricePerGramCents || 0));
    var bps = Math.round(Number(discountBps || 0));
    if (!(w > 0) || !(p > 0)) return { grossCents: 0, discountCents: 0, netCents: 0 };
    var gross = roundHalfUpDiv(w * p, 1000);
    var disc = roundHalfUpDiv(gross * bps, 10000);
    return { grossCents: gross, discountCents: disc, netCents: gross - disc };
  }
  return {
    roundHalfUpDiv: roundHalfUpDiv,
    toCents: toCents,
    fromCents: fromCents,
    derivePrice21Cents: derivePrice21Cents,
    derivePrice21: derivePrice21,
    weightTo21Mils: weightTo21Mils,
    weightFrom21Mils: weightFrom21Mils,
    scrapNetCents: scrapNetCents
  };
});
