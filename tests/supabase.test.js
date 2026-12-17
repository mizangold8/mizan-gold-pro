// اختبارات ربط Supabase: ملف الإعدادات بالمشروع وعنوانه ومفتاحه العام ومعرف المحل الافتراضي،
// وترتيب تحميل المكتبة والإعدادات قبل سكربت التطبيق، واستخدام createClient مع معالجة أخطاء غير صامتة.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const config = fs.readFileSync(new URL('../supabase-config.js', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');

test('إعدادات Supabase بالمشروع تشير للمشروع الصحيح والمحل الافتراضي', () => {
    assert.match(config, /https:\/\/roouduzsszvorucngfut\.supabase\.co/, 'يجب أن يكون عنوان مشروع Supabase صحيحًا');
    assert.match(config, /sb_publishable_[A-Za-z0-9_\-]+/, 'يجب وجود المفتاح العام (publishable) داخل ملف الإعدادات');
    assert.match(config, /11111111-1111-1111-1111-111111111111/, 'يجب وجود معرف المحل الافتراضي المزروع في القاعدة');
    for (const t of ['mg_stores', 'mg_accounts', 'mg_inventory', 'mg_transactions', 'mg_invoice_items']) {
        assert.ok(config.includes(t), 'يجب تعريف جدول ' + t + ' في الإعدادات');
    }
});

test('الصفحة تحمّل مكتبة Supabase ثم الإعدادات ثم طبقة الاتصال قبل سكربت التطبيق', () => {
    const cdnIdx = html.indexOf('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js');
    const cfgIdx = html.indexOf('<script src="supabase-config.js?v=');
    const dbIdx = html.indexOf('<script src="supabase-db.js?v=');
    const inlineIdx = html.indexOf('<script>', html.indexOf('supabase-db.js'));
    assert.ok(cdnIdx !== -1, 'يجب تحميل مكتبة @supabase/supabase-js من CDN');
    assert.ok(cfgIdx !== -1 && dbIdx !== -1, 'يجب تحميل ملفي الإعدادات والاتصال بنسخة مرقمة');
    assert.ok(cdnIdx < cfgIdx && cfgIdx < dbIdx && dbIdx < inlineIdx, 'ترتيب التحميل يجب أن يكون: المكتبة ← الإعدادات ← الاتصال ← سكربت التطبيق');
});

test('طبقة الاتصال تنشئ العميل وتتحقق من المحل الافتراضي بدون catch فارغة', () => {
    assert.match(db, /createClient/, 'يجب إنشاء عميل Supabase عبر createClient');
    assert.match(db, /mg_stores|tables\.stores/, 'يجب الاستعلام عن جدول المحلات للتحقق من الاتصال');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
    assert.match(db, /console\.error/, 'يجب تسجيل أخطاء الاتصال بوضوح');
});
