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

test('اسم البرنامج في الهيدر بالإنجليزية Mizan Gold Pro', () => {
    assert.ok(html.includes('Mizan Gold Pro'), 'يجب أن يكون الاسم Mizan Gold Pro');
    assert.ok(!html.includes('ميزان جولد PRO'), 'يجب إزالة الاسم العربي القديم من الهيدر');
});

test('الأزرار ثلاثية الأبعاد: ذهبية بكتابة سوداء وتنزل عند الضغط عليها', () => {
    assert.match(html, /\.btn-3d\s*\{[^}]*#D4AF37[^}]*color:\s*#000/, 'الزرار ثلاثي الأبعاد ذهبي وكتابته سوداء');
    assert.match(html, /\.btn-3d:active\s*\{[^}]*translateY\(4px\)/, 'الزرار ينزل لأسفل عند الضغط عليه');
    assert.match(html, /\.btn-3d:active\s*\{[^}]*0 1px 0/, 'ظل الزرار ينكمش عند الضغط لنحاكي النزول');
    assert.match(html, /\.btn-3d-secondary:active\s*\{[^}]*translateY\(4px\)/, 'الأزرار الثانوية أيضًا تنزل عند الضغط');
});

test('الأزرار في مجموعات بإطار ذهبي والتبويب النشط مضغوط ذهبي', () => {
    assert.match(html, /\.btn-group\s*\{[^}]*border:[^}]*212,175,55|border:\s*2px solid rgba\(212,175,55/, 'مجموعة الأزرار بإطار ذهبي');
    assert.match(html, /\.tab-btn\.tab-active\s*\{[^}]*#D4AF37[^}]*color:\s*#000/, 'التبويب النشط ذهبي بكتابة سوداء');
    assert.ok(html.includes('class="btn-group'), 'يجب وجود مجموعات أزرار فعلية في الواجهة');
    const switchFnStart = html.indexOf('function switchTab');
    const switchFn = html.slice(switchFnStart, html.indexOf('function changeStoreName', switchFnStart));
    assert.match(switchFn, /toggle\('tab-active'/, 'التبديل بين التبويبات يضبط كلاس النشط ثلاثي الأبعاد');
    assert.ok(!switchFn.includes('bg-blue-50'), 'يجب إزالة كلاسات النشط القديمة الفاتحة');
});

test('أزرار الإجراءات الأساسية تستخدم كلاس btn-3d', () => {
    const count = (html.match(/<button[^>]*class="[^"]*\bbtn-3d\b(?!-)/g) || []).length;
    assert.ok(count >= 10, 'يجب أن تكون أزرار الإجراءات الأساسية ثلاثية الأبعاد، وُجد: ' + count);
});
