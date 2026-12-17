// اختبار هوية اللون: البرنامج كحلي غامق بالكامل — لا أثر للبرتقالي (amber) في أي عنصر.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('لا توجد أي كلاسات برتقالية (amber) في الصفحة', () => {
    assert.ok(!html.includes('amber-'), 'يجب ألا يتبقى أي لون amber في index.html');
    assert.ok(!html.includes('#d97706') && !html.includes('#b45309'), 'يجب إزالة برتقالي الهيدر القديم');
});

test('الهيدر الرئيسي بتدرج كحلي غامق', () => {
    assert.ok(html.includes('#12284B'), 'يجب وجود الكحلي الأساسي #12284B');
    assert.ok(html.includes('#0B1D3A'), 'يجب وجود الكحلي الداكن #0B1D3A');
    assert.match(html, /\.gold-gradient\s*\{[^}]*#12284B[^}]*#0B1D3A/, 'تدرج الهيدر يجب أن يكون كحليًا غامقًا');
});
