/* حسابات الذهب والفلوس بدقة تامة (BigInt) — بدون أي Floating Point.
 *
 * وحدات التخزين الداخلية:
 * - الوزن: بالمليجرام (جرام × 1000) كعدد BigInt صحيح.
 * - السعر/المصنعية لكل جرام: بالقرش (جنيه × 100) كعدد BigInt صحيح.
 * - قيمة الفلوس: بـ BigInt مقاسه 10^11 لكل قرش، بحيث:
 *     القيمة(مقياس) = الوزن(مليجرام) × السعر(قرش/جرام) × 10^8
 *   لأن: الوزن بالجرام = مليجرام/1000، والقيمة بالقروش = جرام × قرش/جرام،
 *   ثم نضرب في 10^11 للمقياس الموحد: (مليجرام × قرش / 1000) × 10^11
 *   = مليجرام × قرش × 10^8. الناتج صحيح تمامًا بدون أي تقريب وسيط.
 * - التدوير يحدث مرة واحدة فقط عند العرض النهائي (formatPounds) بنصف لأعلى.
 */
(function () {
    'use strict';

    var MONEY_SCALE = 100000000000n; // 10^11 وحدة مقياس لكل قرش واحد

    function parseScaledDecimal(value, digits, label) {
        var text;
        if (typeof value === 'number') {
            if (!Number.isFinite(value)) {
                throw new Error(label + ': الرقم غير محدود (' + value + ')');
            }
            text = String(value);
        } else if (typeof value === 'string') {
            text = value.trim();
        } else {
            throw new Error(label + ': يجب إدخال رقم كنص أو عدد، والوارد: ' + typeof value);
        }
        if (text === '') {
            throw new Error(label + ': القيمة فارغة');
        }
        if (/[eE]/.test(text)) {
            throw new Error(label + ': الصيغة الأسية غير مسموحة في الحسابات الدقيقة: ' + text);
        }
        var match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(text);
        if (!match) {
            throw new Error(label + ': صيغة غير صحيحة: ' + text);
        }
        var frac = match[3] || '';
        if (frac.length > digits) {
            throw new Error(label + ': أكثر من ' + digits + ' خانات عشرية غير مسموح: ' + text);
        }
        var factor = 10n ** BigInt(digits);
        var scaled = BigInt(match[2]) * factor + BigInt((frac + '0'.repeat(digits)).slice(0, digits) || '0');
        return match[1] === '-' ? -scaled : scaled;
    }

    function toMilligrams(weightGrams) {
        return parseScaledDecimal(weightGrams, 3, 'الوزن بالجرام');
    }

    function toPiastres(pounds) {
        return parseScaledDecimal(pounds, 2, 'المبلغ بالجنيه');
    }

    function multiplyWeightByPrice(weightMg, piastresPerGram) {
        if (typeof weightMg !== 'bigint' || typeof piastresPerGram !== 'bigint') {
            throw new Error('الحساب يتطلب أعدادًا صحيحة دقيقة (BigInt) للوزن والسعر');
        }
        if (weightMg < 0n) {
            throw new Error('الوزن لا يمكن أن يكون سالبًا');
        }
        if (piastresPerGram < 0n) {
            throw new Error('السعر لكل جرام لا يمكن أن يكون سالبًا');
        }
        return weightMg * piastresPerGram * 100000000n;
    }

    // سطر فاتورة: الوزن × سعر الذهب + الوزن × المصنعية لكل جرام — كلها أعداد صحيحة مقاسة.
    function invoiceRow(weightGrams, goldPricePerGram, laborPerGram) {
        var weightMg = toMilligrams(weightGrams);
        var goldScaled = multiplyWeightByPrice(weightMg, toPiastres(goldPricePerGram));
        var laborScaled = multiplyWeightByPrice(weightMg, toPiastres(laborPerGram));
        return {
            goldScaled: goldScaled,
            laborScaled: laborScaled,
            totalScaled: goldScaled + laborScaled
        };
    }

    function divRoundHalfUp(num, den) {
        if (typeof num !== 'bigint' || typeof den !== 'bigint') {
            throw new Error('القسمة الدقيقة تتطلب أعداد BigInt');
        }
        if (den <= 0n) {
            throw new Error('المقام يجب أن يكون أكبر من صفر');
        }
        if (num < 0n) {
            return -divRoundHalfUp(-num, den);
        }
        return (2n * num + den) / (2n * den);
    }

    function groupThousands(intPart) {
        return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    // التدوير النهائي الوحيد: لأقرب قرش بنصف لأعلى، ثم التنسيق للعرض فقط.
    function formatPounds(scaled) {
        if (typeof scaled !== 'bigint') {
            throw new Error('تنسيق الجنيهات يتطلب عددًا مقاسًا صحيحًا (BigInt)');
        }
        var piastres = divRoundHalfUp(scaled, MONEY_SCALE);
        var neg = piastres < 0n;
        var abs = neg ? -piastres : piastres;
        var pounds = abs / 100n;
        var rem = abs % 100n;
        return (neg ? '-' : '') + groupThousands(pounds.toString()) + '.' + rem.toString().padStart(2, '0');
    }

    function formatGrams(weightMg) {
        if (typeof weightMg !== 'bigint') {
            throw new Error('تنسيق الجرامات يتطلب عدد مليجرامات صحيحًا (BigInt)');
        }
        var neg = weightMg < 0n;
        var abs = neg ? -weightMg : weightMg;
        return (neg ? '-' : '') + (abs / 1000n).toString() + '.' + (abs % 1000n).toString().padStart(3, '0');
    }

    // نسبة المصنعية للعرض فقط: المصنعية ÷ قيمة الذهب × 100، بخانتين عشريتين.
    function formatPercent(laborScaled, goldScaled) {
        if (typeof laborScaled !== 'bigint' || typeof goldScaled !== 'bigint') {
            throw new Error('حساب النسبة يتطلب أعدادًا مقاسة صحيحة (BigInt)');
        }
        if (goldScaled === 0n) {
            return '0.00';
        }
        if (goldScaled < 0n) {
            throw new Error('قيمة الذهب لا يمكن أن تكون سالبة عند حساب النسبة');
        }
        var percentScaled = divRoundHalfUp(laborScaled * 10000n, goldScaled); // النسبة × 100
        var neg = percentScaled < 0n;
        var abs = neg ? -percentScaled : percentScaled;
        return (neg ? '-' : '') + (abs / 100n).toString() + '.' + (abs % 100n).toString().padStart(2, '0');
    }

    // تحويل سعر خارجي (مثل سعر iSagha الاسترشادي) من جنيه إلى قروش صحيحة.
    // المصدر قد يرسل أكثر من خانتين عشريتين؛ هنا — وهنا فقط عند تحويل السعر
    // الخارجي لأقرب قرش — يتم التدوير بنصف لأعلى بدقة نصية BigInt، بدون Float.
    // يرفض أي قيمة سالبة أو صفرية أو أسية أو غير رقمية بدل قبولها بصمت.
    function piastresFromExternalPrice(value) {
        var text;
        if (typeof value === 'number') {
            if (!Number.isFinite(value)) {
                throw new Error('السعر الخارجي: الرقم غير محدود (' + value + ')');
            }
            text = String(value);
        } else if (typeof value === 'string') {
            text = value.trim().replace(/,/g, '');
        } else {
            throw new Error('السعر الخارجي: يجب أن يكون رقمًا أو نصًا رقميًا، والوارد: ' + typeof value);
        }
        if (text === '') {
            throw new Error('السعر الخارجي: القيمة فارغة');
        }
        if (/[eE]/.test(text)) {
            throw new Error('السعر الخارجي: الصيغة الأسية غير مسموحة في الحسابات الدقيقة: ' + text);
        }
        var match = /^(\d+)(?:\.(\d+))?$/.exec(text);
        if (!match) {
            throw new Error('السعر الخارجي: صيغة غير صحيحة (موجبة فقط): ' + text);
        }
        var frac = match[2] || '';
        if (frac.length > 6) {
            throw new Error('السعر الخارجي: أكثر من 6 خانات عشرية غير متوقع: ' + text);
        }
        var piastres = BigInt(match[1]) * 100n + BigInt((frac + '00').slice(0, 2));
        if (frac.length > 2) {
            var rest = frac.slice(2);
            var restDivisor = 10n ** BigInt(rest.length);
            if (2n * BigInt(rest) >= restDivisor) {
                piastres += 1n;
            }
        }
        if (piastres <= 0n) {
            throw new Error('السعر الخارجي: السعر يجب أن يكون أكبر من صفر: ' + text);
        }
        return piastres;
    }

    // تحويل قروش صحيحة (BigInt) إلى نص جنيه بلا فواصل آلاف وبخانتين عشريتين، للربط بحقول الإدخال.
    function plainPiastres(piastres) {
        if (typeof piastres !== 'bigint') {
            throw new Error('تحويل القروش يتطلب عددًا صحيحًا دقيقًا (BigInt)');
        }
        var neg = piastres < 0n;
        var abs = neg ? -piastres : piastres;
        return (neg ? '-' : '') + (abs / 100n).toString() + '.' + (abs % 100n).toString().padStart(2, '0');
    }

    // سعر جرام عيار معين محسوبًا من سعر جرام عيار 21 (يدوي الأساس):
    // سعر العيار = سعر 21 × (العيار ÷ 21)، بدقة قروش صحيحة بتدوير نصف لأعلى مرة واحدة.
    // مثال: سعر بيع 21 = 5825.00 ← عيار 24: 6657.14، عيار 18: 4992.86، عيار 14: 3883.33.
    function priceForKaratFrom21(base21Piastres, karat) {
        if (typeof base21Piastres !== 'bigint') {
            throw new Error('سعر عيار 21 الأساسي يتطلب قروشًا صحيحة دقيقة (BigInt)');
        }
        if (base21Piastres <= 0n) {
            throw new Error('سعر عيار 21 الأساسي يجب أن يكون أكبر من صفر');
        }
        var karatValue;
        if (typeof karat === 'number' && Number.isInteger(karat)) {
            karatValue = BigInt(karat);
        } else if (typeof karat === 'bigint') {
            karatValue = karat;
        } else if (typeof karat === 'string' && /^\d+$/.test(karat.trim())) {
            karatValue = BigInt(karat.trim());
        } else {
            throw new Error('العيار يجب أن يكون عددًا صحيحًا: ' + karat);
        }
        if (karatValue <= 0n || karatValue > 24n) {
            throw new Error('العيار خارج النطاق المسموح (1 إلى 24): ' + karat);
        }
        return divRoundHalfUp(base21Piastres * karatValue, 21n);
    }

    // قيمة ذهب بالوزن × سعر الجرام بالقروش، كناتج قروش صحيحة (تدوير نصف لأعلى عند الناتج النهائي فقط).
    // تُستخدم لحساب مبلغ الشراء التلقائي من سعر شراء العيار المعتمد في لوحة الأسعار.
    // مصنعية الجرام بالقروش من نسبة مئوية من سعر جرام الذهب: سعر الجرام × النسبة ÷ 100، بنصف لأعلى لآخر قرش.
    // النسبة تُمرَّر بمقياس المئة (7.50% = 750) الناتج عن parseScaledDecimal(text, 2).
    function laborPerGramPiastres(piastresPerGram, percentHundredths) {
        if (typeof piastresPerGram !== 'bigint' || typeof percentHundredths !== 'bigint') {
            throw new Error('حساب مصنعية النسبة يتطلب قروشًا صحيحة دقيقة (BigInt)');
        }
        if (piastresPerGram < 0n) {
            throw new Error('سعر الجرام لا يمكن أن يكون سالبًا');
        }
        if (percentHundredths < 0n) {
            throw new Error('نسبة المصنعية لا يمكن أن تكون سالبة');
        }
        return divRoundHalfUp(piastresPerGram * percentHundredths, 10000n);
    }

    // النسبة المئوية (بمقياس المئة) المستنتجة من مبلغ مصنعية جرام قديم وسعر الجرام، للعرض والترحيل فقط.
    function percentHundredthsFromPerGram(laborPiastres, piastresPerGram) {
        if (typeof laborPiastres !== 'bigint' || typeof piastresPerGram !== 'bigint') {
            throw new Error('استنتاج نسبة المصنعية يتطلب قروشًا صحيحة دقيقة (BigInt)');
        }
        if (laborPiastres < 0n || piastresPerGram < 0n) {
            throw new Error('المصنعية وسعر الجرام لا يمكن أن يكونا سالبين');
        }
        if (piastresPerGram === 0n) {
            throw new Error('لا يمكن استنتاج نسبة المصنعية من سعر جرام صفري');
        }
        return divRoundHalfUp(laborPiastres * 10000n, piastresPerGram);
    }

    // سطر فاتورة بنسبة مصنعية: قيمة الذهب × الوزن بدقة، ومبلغ المصنعية = قيمة الذهب × النسبة ÷ 100 بمقياس BigInt واحد.
    function invoiceRowPercent(weightGrams, goldPricePerGram, laborPercent) {
        var weightMg = toMilligrams(weightGrams);
        var goldPricePiastres = toPiastres(goldPricePerGram);
        var percentHundredths = parseScaledDecimal(laborPercent, 2, 'نسبة المصنعية');
        if (percentHundredths < 0n) {
            throw new Error('نسبة المصنعية لا يمكن أن تكون سالبة');
        }
        var goldScaled = multiplyWeightByPrice(weightMg, goldPricePiastres);
        var laborScaled = divRoundHalfUp(goldScaled * percentHundredths, 10000n);
        return {
            goldScaled: goldScaled,
            laborScaled: laborScaled,
            totalScaled: goldScaled + laborScaled
        };
    }

    function valuePiastres(weightGrams, piastresPerGram) {
        if (typeof piastresPerGram !== 'bigint') {
            throw new Error('سعر الجرام يتطلب قروشًا صحيحة دقيقة (BigInt)');
        }
        if (piastresPerGram < 0n) {
            throw new Error('سعر الجرام لا يمكن أن يكون سالبًا');
        }
        var scaled = multiplyWeightByPrice(toMilligrams(weightGrams), piastresPerGram);
        return divRoundHalfUp(scaled, MONEY_SCALE);
    }

    function comparePiastres(a, b) {
        if (typeof a !== 'bigint' || typeof b !== 'bigint') {
            throw new Error('مقارنة الأسعار تتطلب قروشًا صحيحة (BigInt)');
        }
        if (a > b) return 1;
        if (a < b) return -1;
        return 0;
    }

    var api = {
        MONEY_SCALE: MONEY_SCALE,
        parseScaledDecimal: parseScaledDecimal,
        toMilligrams: toMilligrams,
        toPiastres: toPiastres,
        multiplyWeightByPrice: multiplyWeightByPrice,
        invoiceRow: invoiceRow,
        divRoundHalfUp: divRoundHalfUp,
        formatPounds: formatPounds,
        formatGrams: formatGrams,
        formatPercent: formatPercent,
        piastresFromExternalPrice: piastresFromExternalPrice,
        plainPiastres: plainPiastres,
        priceForKaratFrom21: priceForKaratFrom21,
        valuePiastres: valuePiastres,
        laborPerGramPiastres: laborPerGramPiastres,
        percentHundredthsFromPerGram: percentHundredthsFromPerGram,
        invoiceRowPercent: invoiceRowPercent,
        comparePiastres: comparePiastres
    };

    globalThis.GoldMath = api;
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})();
