// اختبارات واجهة سعر iSagha: موضعه بين اسم البرنامج واسم المحل، لونه الفسفوري، رابط المصدر، وربطه بنقطة النهاية type=21.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('عنصر سعر iSagha موجود بين اسم البرنامج واسم المحل في الهيدر', () => {
    const nameIdx = html.indexOf('Mizan Gold Pro');
    const priceIdx = html.indexOf('id="isagha-price"');
    const storeIdx = html.indexOf('id="current-store-display"');
    assert.ok(nameIdx !== -1 && priceIdx !== -1 && storeIdx !== -1, 'يجب وجود العناصر الثلاثة');
    assert.ok(nameIdx < priceIdx && priceIdx < storeIdx, 'ترتيب الهيدر يجب أن يكون: اسم البرنامج ← سعر iSagha ← اسم المحل');
});

test('السعر معروض باللون الأخضر الفسفوري (#00FF41)', () => {
    const priceIdx = html.indexOf('id="isagha-price"');
    const tag = html.slice(html.lastIndexOf('<a', priceIdx), html.indexOf('>', priceIdx));
    assert.match(tag, /#00FF41/i, 'يجب أن يحمل عنصر السعر اللون الفسفوري #00FF41');
});

test('عنصر السعر رابط لصفحة أسعار iSagha (المصدر)', () => {
    const priceIdx = html.indexOf('id="isagha-price"');
    const tag = html.slice(html.lastIndexOf('<a', priceIdx), html.indexOf('>', priceIdx));
    assert.match(tag, /href="https:\/\/market\.isagha\.com\/prices"/, 'يجب أن يفتح رابط iSagha صفحة الأسعار');
    assert.match(tag, /target="_blank"/, 'يجب فتح المصدر في تبويب جديد');
});

test('الكود يربط نقطة النهاية الرسمية لعيار 21 ويحدّث تلقائيًا', () => {
    assert.ok(html.includes('https://market.isagha.com/api/last-price?type=21'), 'يجب استخدام نقطة iSagha لعيار 21');
    assert.match(html, /setInterval\([^)]*ISAGHA_REFRESH_MS/, 'يجب وجود تحديث دوري للسعر');
    assert.match(html, /selling_price/, 'يجب قراءة selling_price من رد iSagha');
});

test('السعر بسعرين: شراء على اليمين وبيع على اليسار داخل الكبسولة', () => {
    const buyIdx = html.indexOf('id="isagha-buy-value"');
    const sellIdx = html.indexOf('id="isagha-sell-value"');
    assert.ok(buyIdx !== -1 && sellIdx !== -1, 'يجب وجود عنصري سعر شراء وسعر بيع');
    // في الاتجاه RTL العنصر الأول يظهر على اليمين: الشراء أولًا ثم البيع إلى يساره
    assert.ok(buyIdx < sellIdx, 'ترتيب DOM يجب أن يكون شراء (يمين) ثم بيع (يسار)');
    const pillStart = html.lastIndexOf('<a', buyIdx);
    const pillEnd = html.indexOf('</a>', buyIdx);
    const pillContent = html.slice(pillStart, pillEnd);
    assert.match(pillContent, /شراء/, 'يجب ظهور كلمة شراء بجانب سعر الشراء');
    assert.match(pillContent, /بيع/, 'يجب ظهور كلمة بيع بجانب سعر البيع');
    // كود العرض يجب أن يقرأ السعرين من رد iSagha
    assert.match(html, /buying_price/, 'يجب قراءة buying_price من رد iSagha');
    assert.match(html, /getElementById\('isagha-buy-value'\)/, 'يجب ربط قيمة الشراء بعنصرها');
    assert.match(html, /getElementById\('isagha-sell-value'\)/, 'يجب ربط قيمة البيع بعنصرها');
});

test('جلب السعر يعيد المحاولة تلقائيًا عند الفشل العابر', () => {
    assert.match(html, /ISAGHA_MAX_ATTEMPTS\s*=\s*3/, 'يجب ضبط ثلاث محاولات كحد أقصى');
    assert.match(html, /async function fetchIsaghaJsonWithRetry/, 'يجب وجود دالة جلب مع إعادة محاولة');
    assert.match(html, /attempt\s*<=\s*ISAGHA_MAX_ATTEMPTS/, 'يجب دوران حلقة المحاولات حتى الحد الأقصى');
});

test('الكتابة بدون توهّج أو ظلال لتكون واضحة (اللون الفسفوري فقط)', () => {
    const priceIdx = html.indexOf('id="isagha-price"');
    const tag = html.slice(html.lastIndexOf('<a', priceIdx), html.indexOf('>', priceIdx));
    assert.ok(!tag.includes('text-shadow'), 'يجب إزالة text-shadow من كبسولة السعر');
    assert.ok(!tag.includes('shadow-['), 'يجب إزالة توهّج الظل (box-shadow) من كبسولة السعر');
    assert.match(tag, /color:#00FF41/i, 'يبقى اللون الفسفوري نفسه للنص');
});
