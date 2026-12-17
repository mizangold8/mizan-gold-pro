// اختبارات واجهة سعر iSagha: موضعه بين اسم البرنامج واسم المحل، لونه الفسفوري، رابط المصدر، وربطه بنقطة النهاية type=21.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('عنصر سعر iSagha موجود بين اسم البرنامج واسم المحل في الهيدر', () => {
    const nameIdx = html.indexOf('ميزان جولد PRO');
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
