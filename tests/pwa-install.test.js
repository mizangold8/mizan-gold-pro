// اختبارات تثبيت البرنامج كتطبيق (PWA) بأيقونة Mizan Gold Pro وشكل الميزان على سطح المكتب والموبايل:
// مانيفست بأيقونات حقيقية بالمقاسات المطلوبة، Service Worker للتثبيت والأوفلاين،
// وزر «تثبيت النسخة على الجهاز» يفتح نافذة التثبيت الفعلية مع احتياطي تنزيل الملف.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const manifest = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
const sw = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

function pngSize(fileName) {
    const buf = fs.readFileSync(new URL('../' + fileName, import.meta.url));
    assert.strictEqual(buf.slice(1, 4).toString('ascii'), 'PNG', 'الملف ' + fileName + ' يجب أن يكون PNG حقيقيًا');
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('مانيفست التثبيت باسم Mizan Gold Pro بأيقونة الميزان وعرض standalone', () => {
    assert.strictEqual(manifest.name, 'Mizan Gold Pro');
    assert.ok(manifest.short_name && manifest.short_name.length > 0, 'يجب وجود اسم قصير للأيقونة على الشاشة الرئيسية');
    assert.strictEqual(manifest.display, 'standalone', 'التثبيت يفتح كتطبيق مستقل بلا شريط متصفح');
    assert.ok(manifest.theme_color && manifest.background_color, 'يجب تحديد ألوان التطبيق');
    assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3, 'يجب وجود أيقونات متعددة المقاسات');
});

test('ملفات الأيقونات موجودة فعليًا وبالمقاسات المعلنة في المانيفست', () => {
    for (const icon of manifest.icons) {
        const size = pngSize(icon.src);
        assert.strictEqual(size.width + 'x' + size.height, icon.sizes, 'مقاس أيقونة ' + icon.src + ' يجب أن يطابق المعلن');
        assert.strictEqual(icon.type, 'image/png');
    }
    const sizes = manifest.icons.map(i => i.sizes);
    assert.ok(sizes.includes('192x192'), 'أيقونة 192 مطلوبة للتثبيت');
    assert.ok(sizes.includes('512x512'), 'أيقونة 512 مطلوبة للتثبيت');
    assert.ok(manifest.icons.some(i => i.sizes === '180x180'), 'أيقونة لمس آبل 180 مطلوبة للآيفون');
    assert.ok(manifest.icons.some(i => i.purpose === 'maskable'), 'أيقونة maskable مطلوبة لأندرويد');
});

test('الصفحة تربط المانيفست وأيقونة اللمس وألوان التثبيت في الهيدر', () => {
    assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/, 'يجب ربط المانيفست');
    assert.match(html, /<link rel="apple-touch-icon"[^>]*href="apple-touch-icon\.png">/, 'يجب ربط أيقونة لمس آبل لظهورها على شاشة الآيفون الرئيسية');
    assert.match(html, /<meta name="theme-color" content="#[0-9A-Fa-f]{6}">/, 'يجب تحديد لون شريط المتصفح عند التثبيت');
    assert.match(html, /apple-mobile-web-app-capable/, 'يجب تفعيل وضع تطبيق الشاشة الرئيسية على آيفون');
});

test('زر تثبيت النسخة يفتح نافذة التثبيت الفعلية مع احتياطي تنزيل', () => {
    assert.match(html, /onclick="installApp\(\)"/, 'الزر يربط بدالة التثبيت');
    assert.match(html, /addEventListener\('beforeinstallprompt'/, 'يجب التقاط حدث جاهزية التثبيت من المتصفح');
    assert.match(html, /async function installApp\(\)/, 'يجب وجود دالة التثبيت');
    assert.match(html, /deferredInstallPrompt\.prompt\(\)/, 'نافذة التثبيت الأصلية تُفتح عند توفرها');
    assert.match(html, /await downloadVersion\(\)/, 'عند غياب نافذة التثبيت يُنزَّل ملف النسخة كاحتياطي');
    assert.match(html, /addEventListener\('appinstalled'/, 'يجب التعامل مع اكتمال التثبيت');
});

test('Service Worker مسجل ويوفر التثبيت والعمل أوفلاين', () => {
    assert.match(html, /serviceWorker\.register\('sw\.js'\)/, 'يجب تسجيل Service Worker عند فتح الصفحة');
    assert.match(sw, /addEventListener\('install'/, 'يجب تجهيز الكاش عند تنصيب الـService Worker');
    assert.match(sw, /addEventListener\('fetch'/, 'يجب معالجة طلبات الشبكة للعمل أوفلاين');
    assert.match(sw, /index\.html/, 'يجب حفظ نسخة الصفحة للفتح أوفلاين');
    assert.match(sw, /icon-512\.png/, 'يجب حفظ الأيقونات في الكاش');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(sw), 'ممنوع catch فارغة في Service Worker');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الواجهة');
});
