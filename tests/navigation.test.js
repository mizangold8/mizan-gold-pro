// اختبارات انحدار: الأزرار كانت لا تستجيب لأن وسم </script> كان مفقودًا فدخل </body> داخل كود الجافاسكريبت.
// هذه الاختبارات تمنع تكرار هذه المشكلة: بناء الجملة، إغلاق السكربت، وربط كل زرار بلوحته عبر data-tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function inlineScript() {
    const start = html.indexOf('<script>');
    assert.notStrictEqual(start, -1, 'يجب وجود وسم <script> داخلي');
    const codeStart = start + '<script>'.length;
    const end = html.indexOf('</script>', codeStart);
    assert.notStrictEqual(end, -1, 'يجب وجود وسم إغلاق </script> للسكربت الداخلي');
    return html.slice(codeStart, end);
}

test('السكربت الداخلي مغلق وبناؤه سليم ولا يحتوي </body> بداخله', () => {
    const code = inlineScript();
    assert.ok(!code.includes('</body>'), 'لا يجب أن يحتوي السكربت على </body>');
    assert.doesNotThrow(() => new vm.Script(code), 'بناء الجملة للسكربت الداخلي يجب أن يكون سليمًا');
});

test('تشغيل الصفحة عند التحميل موجود (renderAll)', () => {
    const code = inlineScript();
    assert.match(code, /renderAll\(\);/, 'يجب استدعاء renderAll عند تحميل الصفحة');
});

test('كل زرار تنقّل مربوط بـ data-tab مطابق للوحة (tab-...) وبدون اعتماد على event العام', () => {
    const code = inlineScript();
    const switchFn = code.slice(code.indexOf('function switchTab'), code.indexOf('function changeStoreName'));
    assert.ok(!/\bevent\./.test(switchFn), 'switchTab لا يجب أن يستخدم متغير event العام');

    const buttons = [...html.matchAll(/<button[^>]*onclick="switchTab\('([^']+)'\)"[^>]*class="[^"]*tab-btn[^"]*"/g)];
    assert.ok(buttons.length >= 7, 'يجب وجود أزرار أقسام متعددة، وُجد: ' + buttons.length);
    buttons.forEach((m) => {
        const tag = m[0];
        const tab = m[1];
        assert.match(tag, new RegExp('data-tab="' + tab + '"'), 'الزرار ' + tab + ' يجب أن يحمل data-tab="' + tab + '"');
        assert.ok(html.includes('id="tab-' + tab + '"'), 'يجب وجود لوحة id="tab-' + tab + '"');
    });
});

test('لا توجد catch فارغة في السكربت الداخلي (الخطأ لا يمر بصمت)', () => {
    const code = inlineScript();
    const emptyCatch = /catch\s*(\([^)]*\)\s*)?\{\s*\}/;
    assert.ok(!emptyCatch.test(code), 'ممنوع catch فارغة');
    assert.ok(!/catch\s*\(\s*\)/.test(code), 'ممنوع catch بدون معامل');
});

test('الصفحة تحمّل gold-math.js قبل السكربت الداخلي', () => {
    const mathMatch = html.match(/<script src="gold-math\.js\?v=[^"]+"><\/script>/);
    assert.ok(mathMatch, 'يجب تحميل gold-math.js بنسخة مرقمة (?v=...) لمنع الكاش القديم');
    const mathIdx = html.indexOf(mathMatch[0]);
    const inlineIdx = html.indexOf('<script>');
    assert.ok(mathIdx !== -1 && inlineIdx !== -1 && mathIdx < inlineIdx, 'ترتيب تحميل السكربتات غير صحيح');
});
