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
  // تحويل نص سعر (مثل "6,628.5") إلى قروش صحيحة بتحليل نصي — من غير أي float.
  // لو فيه أكتر من خانتين عشريتين: تقريب نصف لأعلى على تالت رقم عشري.
  function parsePriceToCents(str) {
    if (str === null || str === undefined) return 0;
    var s = String(str).replace(/,/g, "").replace(/\s+/g, "");
    if (!/^\d+(\.\d+)?$/.test(s)) return 0;
    var parts = s.split(".");
    var intPart = parseInt(parts[0], 10);
    var frac = parts[1] || "";
    var cents = intPart * 100 + parseInt((frac + "00").slice(0, 2), 10);
    if (frac.length > 2 && frac.charAt(2) >= "5") cents += 1;
    return cents;
  }
  // عرض القروش كنص جنيه: 575000 -> "5750" ، 662850 -> "6628.50"
  function centsToEgpString(c) {
    var n = Math.round(Number(c || 0));
    var neg = n < 0;
    n = Math.abs(n);
    var w = Math.floor(n / 100);
    var r = n - w * 100;
    var s = String(w);
    if (r > 0) s += "." + (r < 10 ? "0" : "") + r;
    return (neg ? "-" : "") + s;
  }
  // قراءة بلاطات الأسعار من HTML صفحة iSagha: كل بلاطة data-testid="prices-tile"
  // فيها سعر شراء (buy) الأول وسعر بيع (sell) التاني. النتيجة بالقروش:
  // { "21": { buyCents, sellCents }, ... } — البلاطات بس، مش ticker ولا chips ولا الجدول.
  function parseIsaghaTiles(html) {
    var out = {};
    if (!html) return out;
    var text = String(html);
    var tileRe = /data-unit="([^"]+)"[\s\S]{0,80}?data-testid="prices-tile"/g;
    var m;
    while ((m = tileRe.exec(text)) !== null) {
      var unit = m[1];
      if (out[unit]) continue;
      var start = tileRe.lastIndex;
      var nextUnit = text.indexOf('data-unit="', start);
      var end = nextUnit > -1 ? nextUnit : start + 3000;
      if (end > start + 3000) end = start + 3000;
      var seg = text.slice(start, end);
      function capCents(cls) {
        var r = new RegExp("prices-strip__price--" + cls + "[\\s\\S]*?data-testid=\"price-figure\"[^>]*>\\s*([0-9][0-9,]*(?:\\.[0-9]+)?)");
        var mm = seg.match(r);
        return mm ? parsePriceToCents(mm[1]) : 0;
      }
      var buy = capCents("buy");
      var sell = capCents("sell");
      if (!(buy > 0) || !(sell > 0)) {
        var figs = [];
        var fr = /data-testid="price-figure"[^>]*>\s*([0-9][0-9,]*(?:\.[0-9]+)?)/g;
        var fm;
        while ((fm = fr.exec(seg)) !== null && figs.length < 2) figs.push(parsePriceToCents(fm[1]));
        if (figs.length >= 2) { buy = figs[0]; sell = figs[1]; }
      }
      if (buy > 0 && sell > 0) out[unit] = { buyCents: buy, sellCents: sell };
    }
    return out;
  }
  // مصدر سعر الشريط الفسفوري: سعر iSagha الحي أولًا دايمًا، وسعر المحل المعتمد احتياطي بس.
  // القانون: مفيش سعر يدوي يظهر في الشريط طول ما فيه سعر حي صالح (شراء وبيع > صفر).
  function stripDisplayPrice(live, shop) {
    function sides(o) {
      if (!o) return null;
      var bc = (Number(o.buyCents) > 0) ? Math.round(Number(o.buyCents)) : (Number(o.buy) > 0 ? toCents(o.buy) : 0);
      var sc = (Number(o.sellCents) > 0) ? Math.round(Number(o.sellCents)) : (Number(o.sell) > 0 ? toCents(o.sell) : 0);
      return { buyCents: bc, sellCents: sc };
    }
    var l = sides(live);
    if (l && l.buyCents > 0 && l.sellCents > 0) {
      return { buyCents: l.buyCents, sellCents: l.sellCents, buy: fromCents(l.buyCents), sell: fromCents(l.sellCents), source: "live" };
    }
    var s = sides(shop);
    if (s && (s.buyCents > 0 || s.sellCents > 0)) {
      return { buyCents: s.buyCents, sellCents: s.sellCents, buy: fromCents(s.buyCents), sell: fromCents(s.sellCents), source: "shop" };
    }
    return null;
  }
  // صفوف اعتماد سعر 21: صف 21 نفسه + صفوف العيارات التانية محسوبة منه بالقروش (نسبة على 21)
  function buildGoldRowsCents(buy21Cents, sell21Cents, karats) {
    var b = Math.round(Number(buy21Cents || 0));
    var s = Math.round(Number(sell21Cents || 0));
    var rows = [{ karat: 21, buyCents: b, sellCents: s }];
    (karats || [24, 22, 18]).forEach(function (k) {
      var kk = Math.round(Number(k || 0));
      if (!(kk > 0) || kk === 21) return;
      rows.push({ karat: kk, buyCents: derivePrice21Cents(b, kk), sellCents: derivePrice21Cents(s, kk) });
    });
    return rows;
  }
  // تاريخ اليوم بالتوقيت المحلي للجهاز (القاهرة) بصيغة YYYY-MM-DD — بديل toISOString (UTC)
  function localToday() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  return {
    localToday: localToday,
    roundHalfUpDiv: roundHalfUpDiv,
    toCents: toCents,
    fromCents: fromCents,
    derivePrice21Cents: derivePrice21Cents,
    derivePrice21: derivePrice21,
    weightTo21Mils: weightTo21Mils,
    weightFrom21Mils: weightFrom21Mils,
    scrapNetCents: scrapNetCents,
    parsePriceToCents: parsePriceToCents,
    centsToEgpString: centsToEgpString,
    parseIsaghaTiles: parseIsaghaTiles,
    stripDisplayPrice: stripDisplayPrice,
    buildGoldRowsCents: buildGoldRowsCents
  };
});
