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
  // قارئ صفحة الفضة في إصاغة: صفوف جدول الأسعار (العيار / بيع / شراء).
  // الترتيب في الجدول: بيع، فجوة البيع، شراء، فجوة الشراء... فبناخد الأول والتالت.
  // أي سعر فوق 1000 ج.م/جرام بيترفض — دي حماية من إن سعر الذهب يتقرا كفضة.
  function parseIsaghaSilver(html) {
    var out = {};
    if (!html) return out;
    var text = String(html);
    var parts = text.split('data-testid="prices-row"');
    for (var i = 1; i < parts.length; i++) {
      var seg = parts[i].slice(0, 4000);
      var km = seg.match(/عيار\s*([0-9]{3})/);
      if (!km) continue;
      var k = km[1];
      if (out[k]) continue;
      var figs = [];
      var fr = /data-testid="price-figure"[^>]*>\s*([0-9][0-9,]*(?:\.[0-9]+)?)/g;
      var fm;
      while ((fm = fr.exec(seg)) !== null && figs.length < 3) figs.push(Number(String(fm[1]).replace(/,/g, '')));
      if (figs.length < 3) continue;
      var sell = figs[0], buy = figs[2];
      if (!(sell > 0) || !(buy > 0) || !(buy < sell) || sell > 1000) continue;
      out[k] = { sellCents: Math.round(sell * 100), buyCents: Math.round(buy * 100) };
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
    var s = sides(shop);
    if (s && (s.buyCents > 0 || s.sellCents > 0)) {
      return { buyCents: s.buyCents, sellCents: s.sellCents, buy: fromCents(s.buyCents), sell: fromCents(s.sellCents), source: "shop" };
    }
    var l = sides(live);
    if (l && l.buyCents > 0 && l.sellCents > 0) {
      return { buyCents: l.buyCents, sellCents: l.sellCents, buy: fromCents(l.buyCents), sell: fromCents(l.sellCents), source: "live" };
    }
    return null;
  }
  // صفوف اعتماد سعر 21: صف 21 نفسه + صفوف العيارات التانية محسوبة منه بالقروش (نسبة على 21)
  function buildGoldRowsCents(buy21Cents, sell21Cents, karats) {
    var b = Math.round(Number(buy21Cents || 0));
    var s = Math.round(Number(sell21Cents || 0));
    var rows = [{ karat: 21, buyCents: b, sellCents: s }];
    (karats || [24, 18]).forEach(function (k) {
      var kk = Math.round(Number(k || 0));
      if (!(kk > 0) || kk === 21) return;
      rows.push({ karat: kk, buyCents: derivePrice21Cents(b, kk), sellCents: derivePrice21Cents(s, kk) });
    });
    return rows;
  }
  // تحويل مبلغ جنيه (Number أو نص) إلى قروش صحيحة بتحليل String(x):
  // String() بيرجع أقصر تمثيل عشري يطابق القيمة، فمثلًا 20.015 (float) بتتقرأ "20.015"
  // وتتقرب نصف لأعلى صح (2002) بدل خطأ Math.round(20.015*100) المعروف (2001).
  function egpToCentsExact(x) {
    if (x === null || x === undefined) return 0;
    var n = Number(x);
    if (!isFinite(n)) return 0;
    var neg = n < 0;
    var s = String(Math.abs(n));
    if (/[eE]/.test(s)) return (neg ? -1 : 1) * Math.round(Math.abs(n) * 100);
    var c = parsePriceToCents(s);
    return neg ? -c : c;
  }
  // معدل (سعر جرام أو مصنعية بالجنيه) إلى ميكرو-جنيه صحيح (6 خانات عشرية)
  function rateToMicroEgp(rate) {
    if (rate === null || rate === undefined) return 0;
    var n = Number(rate);
    if (!isFinite(n)) return 0;
    var neg = n < 0;
    var s = String(Math.abs(n));
    if (/[eE]/.test(s)) return (neg ? -1 : 1) * Math.round(Math.abs(n) * 1000000);
    s = s.replace(/,/g, "");
    if (!/^\d+(\.\d+)?$/.test(s)) return 0;
    var p = s.split(".");
    var frac = p[1] || "";
    var micro = parseInt(p[0], 10) * 1000000 + parseInt((frac + "000000").slice(0, 6), 10);
    if (frac.length > 6 && frac.charAt(6) >= "5") micro += 1;
    return neg ? -micro : micro;
  }
  // قيمة وزن × معدل بالقروش: ميلي جرام × ميكرو جنيه ÷ 10^7 — أعداد صحيحة، تقريب نصف لأعلى مرة واحدة
  function weightRateCents(weightMils, rateEgpPerGram) {
    var w = Math.round(Number(weightMils || 0));
    var m = rateToMicroEgp(rateEgpPerGram);
    if (!(w > 0) || m === 0) return 0;
    var prod = w * Math.abs(m);
    if (prod > 9007199254740991) return egpToCentsExact((w / 1000) * Number(rateEgpPerGram || 0));
    var c = roundHalfUpDiv(prod, 10000000);
    return m < 0 ? -c : c;
  }
  // مبالغ سطر بيع بالقروش — الإجمالي = مجموع المكونات المقربة، وده اللي بيضمن توازن قيد البيع دايمًا
  function saleLineCents(weightMils, pricePerGram, makingPerGram, diamondsEgp) {
    var goldCents = weightRateCents(weightMils, pricePerGram);
    var makingCents = weightRateCents(weightMils, makingPerGram);
    var diamondsCents = egpToCentsExact(diamondsEgp || 0);
    return { goldCents: goldCents, makingCents: makingCents, diamondsCents: diamondsCents, totalCents: goldCents + makingCents + diamondsCents };
  }
  // توصيل قيد بالقروش: فرق صغير (<= maxPlugCents) يتضاف لأكبر سطر في الجهة الأقصر؛ أكبر من كده null = القيد مرفوض
  function plugEntryCents(rows, maxPlugCents) {
    var out = (rows || []).map(function (r) { return { debitCents: Math.round(Number(r.debitCents || 0)), creditCents: Math.round(Number(r.creditCents || 0)) }; });
    var d = 0, c = 0;
    out.forEach(function (r) { d += r.debitCents; c += r.creditCents; });
    var diff = d - c;
    if (diff === 0) return { rows: out, plugCents: 0, side: null, index: -1 };
    var max = (maxPlugCents === undefined || maxPlugCents === null) ? 5 : maxPlugCents;
    if (Math.abs(diff) > max) return null;
    var needDebit = diff < 0;
    var best = -1, bestVal = -1;
    out.forEach(function (r, i) { var v = needDebit ? r.debitCents : r.creditCents; if (v > bestVal) { bestVal = v; best = i; } });
    if (best < 0) return null;
    if (needDebit) out[best].debitCents += Math.abs(diff); else out[best].creditCents += Math.abs(diff);
    return { rows: out, plugCents: Math.abs(diff), side: needDebit ? "debit" : "credit", index: best };
  }
  // تحويل وزن بالجرام (Number أو نص) لميلي جرام صحيح بتحليل String(x) — من غير أخطاء float
  // 2.96 جم → 2960 ميلي بالظبط، وأكتر من 3 خانات عشرية بتتقرب نصف لأعلى على الرابعة
  function gramsToMils(x) {
    if (x === null || x === undefined) return 0;
    var n = Number(x);
    if (!isFinite(n)) return 0;
    var neg = n < 0;
    var s = String(Math.abs(n));
    if (/[eE]/.test(s)) return (neg ? -1 : 1) * Math.round(Math.abs(n) * 1000);
    if (!/^\d+(\.\d+)?$/.test(s)) return 0;
    var p = s.split(".");
    var frac = p[1] || "";
    var mils = parseInt(p[0], 10) * 1000 + parseInt((frac + "000").slice(0, 3), 10);
    if (frac.length > 3 && frac.charAt(3) >= "5") mils += 1;
    return neg ? -mils : mils;
  }
  // مجموع مبالغ بالجنيه كقروش صحيحة: كل مبلغ بيتقرب لوحده الأول وبعدين بيتجمع صحيح (من غير float تراكمي)
  function sumCentsExact(values) {
    var t = 0;
    (values || []).forEach(function (v) { t += egpToCentsExact(v); });
    return t;
  }
  // اختيار حساب من دليل الحسابات: الحساب المطابق بالعيار الأول، وبعده العام (karat null).
  // بيعدّي الحسابات غير القابلة للترحيل (is_postable=false)، ولو اتبعت shopId بيعدّي حسابات محلات تانية.
  // للنقدية (cash) treasuryId إلزامي — من غيره بيرجع null بدل ما يختار خزينة غلط.
  function pickAccount(accounts, role, karat, treasuryId, shopId) {
    var list = (accounts || []).filter(function (a) {
      if (!a || a.role !== role) return false;
      if (a.is_postable === false) return false;
      if (shopId && a.shop_id && a.shop_id !== shopId) return false;
      return true;
    });
    if (role === "cash") {
      if (treasuryId === undefined || treasuryId === null || treasuryId === "") return null;
      for (var i = 0; i < list.length; i++) if (list[i].treasury_id === treasuryId) return list[i];
      return null;
    }
    var generic = null;
    for (var a2 = 0; a2 < list.length; a2++) {
      var acc = list[a2];
      if (karat !== undefined && karat !== null) {
        if (acc.karat !== null && acc.karat !== undefined) {
          if (Number(acc.karat) === Number(karat)) return acc;
        } else if (!generic) generic = acc;
      } else if ((acc.karat === null || acc.karat === undefined) && !generic) generic = acc;
    }
    return generic;
  }
  // سطر تسوية قيد بالقروش: الفرق بين إجمالي المدين والدائن في الجهة الأقصر (للقيد الافتتاحي وحده)
  function entryPlugLine(debitCents, creditCents) {
    var d = Math.round(Number(debitCents || 0)), c = Math.round(Number(creditCents || 0));
    var diff = d - c;
    if (diff === 0) return { debitCents: 0, creditCents: 0 };
    return diff > 0 ? { debitCents: 0, creditCents: diff } : { debitCents: -diff, creditCents: 0 };
  }
  // توزيع مبلغ تحصيل (قروش) على فواتير مفتوحة (قروش، بالترتيب من الأقدم): كل فاتورة تاخد لحد مستحقها بالظبط
  function distributeReceiptCents(amountCents, dueCentsList) {
    var amt = Math.max(0, Math.round(Number(amountCents || 0)));
    var out = [];
    var remaining = amt;
    (dueCentsList || []).forEach(function (due) {
      var d = Math.max(0, Math.round(Number(due || 0)));
      var take = Math.min(remaining, d);
      out.push(take);
      remaining -= take;
    });
    return { allocations: out, totalCents: amt - remaining, remainderCents: remaining };
  }
  // قيمة كمية كسر مأخوذة من مخزون الكسر بمتوسط التكلفة: تكلفة × (المأخوذ ÷ المتاح) بالقروش صحيحة.
  // لو بناخد الكل بناخد التكلفة كلها بالظبط (مفيش بقايا تقريب).
  function scrapAvgValueCents(costTotalCents, haveMils, takeMils) {
    var c = Math.round(Number(costTotalCents || 0));
    var have = Math.round(Number(haveMils || 0)), take = Math.round(Number(takeMils || 0));
    if (!(have > 0) || !(take > 0) || !(c > 0)) return 0;
    if (take >= have) return c;
    return roundHalfUpDiv(c * take, have);
  }
  // سعر الجرام بالقروش من إجمالي بالقروش ووزن بالميلي جرام (تقريب نصف لأعلى مرة واحدة)
  function perGramCentsFromTotal(totalCents, weightMils) {
    var t = Math.round(Number(totalCents || 0)), w = Math.round(Number(weightMils || 0));
    if (!(w > 0) || !(t > 0)) return 0;
    return roundHalfUpDiv(t * 1000, w);
  }
  // تاريخ اليوم بالتوقيت المحلي للجهاز (القاهرة) بصيغة YYYY-MM-DD — بديل toISOString (UTC)
  function localToday() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  // الحد الأدنى لمصنعية سطر بيع بالقروش: وزن (ميلي جرام) × أقل مصنعية/جرام — تقريب نصف لأعلى مرة واحدة
  function minMakingCents(weightMils, minMakingPerGramEgp) {
    return weightRateCents(weightMils, minMakingPerGramEgp || 0);
  }
  // هل مبلغ المصنعية الجديد (بالقروش) أقل من الحد الأدنى للسطر؟ مقارنة قروش صحيحة فقط.
  // أقل مصنعية = صفر يعني مفيش حد أدنى، فأي مبلغ >= صفر مقبول — لكن السالب مرفوض دايمًا.
  function isMakingBelowMinCents(weightMils, makingCents, minMakingPerGramEgp) {
    var c = Math.round(Number(makingCents || 0));
    if (c < 0) return true;
    var minC = minMakingCents(weightMils, minMakingPerGramEgp || 0);
    if (!(minC > 0)) return false;
    return c < minC;
  }
  // إجمالي سطر بالقروش بعد تعديل مبلغ المصنعية يدويًا: ذهب + مصنعية معدّلة + ألماس — جمع قروش صحيحة
  function lineTotalWithMakingCents(goldCents, makingCents, diamondsCents) {
    return Math.round(Number(goldCents || 0)) + Math.round(Number(makingCents || 0)) + Math.round(Number(diamondsCents || 0));
  }
  /* مصنعية ثابتة حسب عقدة الشجرة والعيار (من إعدادات المحل): القاعدة الأعمق في المسار بتكسب الأول،
     وعند نفس العمق العيار الدقيق بيكسب «أي عيار» (karat ''). بترجع القروش أو null لو مفيش قاعدة. */
  function findMakingRuleCents(rules, pathIds, karat) {
    if (!Array.isArray(rules) || !Array.isArray(pathIds) || !pathIds.length) return null;
    var k = String(karat == null ? '' : karat);
    for (var d = pathIds.length - 1; d >= 0; d--) {
      var nodeId = String(pathIds[d]);
      var anyK = null;
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (!r || String(r.nodeId) !== nodeId) continue;
        var cents = Math.round(Number(r.cents));
        if (!isFinite(cents) || cents < 0) continue;
        var rk = String(r.karat == null ? '' : r.karat);
        if (k !== '' && rk === k) return cents;
        if (rk === '') anyK = cents;
      }
      if (anyK !== null) return anyK;
    }
    return null;
  }
  /* الحد الأدنى للمصنعية لنفس عقدة الشجرة والعَيَار، بأولوية العمق نفسها. */
  function findMinMakingRuleCents(rules, pathIds, karat) {
    if (!Array.isArray(rules) || !Array.isArray(pathIds) || !pathIds.length) return null;
    var k = String(karat == null ? '' : karat);
    for (var d = pathIds.length - 1; d >= 0; d--) {
      var nodeId = String(pathIds[d]);
      var anyK = null;
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (!r || String(r.nodeId) !== nodeId) continue;
        var cents = r.minCents == null ? 0 : Math.round(Number(r.minCents));
        if (!isFinite(cents) || cents < 0) continue;
        var rk = String(r.karat == null ? '' : r.karat);
        if (k !== '' && rk === k) return cents;
        if (rk === '') anyK = cents;
      }
      if (anyK !== null) return anyK;
    }
    return null;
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
    parseIsaghaSilver: parseIsaghaSilver,
    stripDisplayPrice: stripDisplayPrice,
    buildGoldRowsCents: buildGoldRowsCents,
    egpToCentsExact: egpToCentsExact,
    rateToMicroEgp: rateToMicroEgp,
    weightRateCents: weightRateCents,
    saleLineCents: saleLineCents,
    plugEntryCents: plugEntryCents,
    gramsToMils: gramsToMils,
    sumCentsExact: sumCentsExact,
    pickAccount: pickAccount,
    entryPlugLine: entryPlugLine,
    distributeReceiptCents: distributeReceiptCents,
    scrapAvgValueCents: scrapAvgValueCents,
    perGramCentsFromTotal: perGramCentsFromTotal,
    minMakingCents: minMakingCents,
    isMakingBelowMinCents: isMakingBelowMinCents,
    lineTotalWithMakingCents: lineTotalWithMakingCents,
    findMakingRuleCents: findMakingRuleCents,
    findMinMakingRuleCents: findMinMakingRuleCents
  };
});
