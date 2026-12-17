// اختبارات هرمية حسابات الدخول:
// مالك البرنامج (program_owner) ينشئ أصحاب محلات بكوتا موظفين (max_users)،
// وصاحب المحل (shop_owner) ينشئ موظفين (employee) لمحله فقط وفي حدود الكوتا،
// والموظف لا ينشئ أي حساب. الإنشاء يتم من بوابة السيرفر create-account فقط.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');
const edgeFn = fs.readFileSync(new URL('../supabase/functions/create-account/index.ts', import.meta.url), 'utf8');
const migration = fs.readFileSync(new URL('../supabase/migrations/20261217010000_account_hierarchy.sql', import.meta.url), 'utf8');

test('جدول mg_profiles بالأدوار الثلاثة وكوتا max_users على المحلات', () => {
    assert.match(migration, /create table if not exists public\.mg_profiles/, 'يجب وجود جدول البروفايلات');
    assert.match(migration, /program_owner/, 'يجب وجود دور مالك البرنامج');
    assert.match(migration, /shop_owner/, 'يجب وجود دور صاحب المحل');
    assert.match(migration, /employee/, 'يجب وجود دور الموظف');
    assert.match(migration, /alter table public\.mg_stores add column if not exists max_users/, 'يجب وجود كوتا الموظفين على جدول المحلات');
    assert.match(migration, /enable row level security/, 'يجب تفعيل RLS على البروفايلات');
    assert.match(migration, /security definer/, 'يجب وجود دالة البروفايل الآمنة mg_my_profile لتجنب التكرار اللانهائي في السياسات');
});

test('بوابة السيرفر تفرض الهرمية والكوتا ولا تعتمد على إيميلات مكتوبة في الكود', () => {
    assert.match(edgeFn, /SUPABASE_SERVICE_ROLE_KEY/, 'يجب استخدام مفتاح الخدمة داخل السيرفر فقط');
    assert.match(edgeFn, /admin\.auth\.admin\.createUser/, 'يجب إنشاء مستخدم الدخول من جهة السيرفر');
    assert.match(edgeFn, /program_owner/, 'يجب التعامل مع دور مالك البرنامج');
    assert.match(edgeFn, /shop_owner/, 'يجب التعامل مع دور صاحب المحل');
    assert.match(edgeFn, /employee/, 'يجب التعامل مع دور الموظف');
    assert.match(edgeFn, /max_users/, 'يجب التحقق من كوتا المحل');
    assert.match(edgeFn, /count.*employee|employee.*count/s, 'يجب عدّ موظفين المحل الحاليين قبل الإنشاء');
    assert.ok(!edgeFn.includes('@mizan.app'), 'ممنوع تثبيت إيميلات حسابات بعينها في كود البوابة — الصلاحية من جدول البروفايلات');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(edgeFn), 'ممنوع catch فارغة في بوابة إنشاء الحسابات');
});

test('طبقة الاتصال تقرأ صلاحية المستخدم الحالي وتنشئ الحسابات عبر البوابة فقط', () => {
    assert.match(db, /async function getMyAccountInfo/, 'يجب وجود قراءة بروفايل وصلاحية المستخدم الحالي');
    assert.match(db, /async function createAccount/, 'يجب وجود إنشاء حساب عبر البوابة');
    assert.match(db, /functions\.invoke\('create-account'/, 'يجب استدعاء دالة create-account السحابية');
    assert.match(db, /getMyAccountInfo: getMyAccountInfo/, 'يجب تصدير getMyAccountInfo في MizanDB');
    assert.match(db, /createAccount: createAccount/, 'يجب تصدير createAccount في MizanDB');
    assert.ok(!db.includes('signUp'), 'ممنوع أي تسجيل ذاتي (signUp) في طبقة الاتصال');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في supabase-db.js');
});

test('شاشة البرنامج تعرض قسم إنشاء الحسابات المشروط بالصلاحية فقط', () => {
    assert.match(html, /id="create-account-section"/, 'يجب وجود قسم إنشاء الحسابات في نافذة الدخول');
    assert.match(html, /id="create-account-hint"/, 'يجب وجود شرح صلاحية/كوتا المستخدم الحالي');
    assert.match(html, /id="create-username"/, 'يجب وجود حقل اسم مستخدم الحساب الجديد');
    assert.match(html, /id="create-password"/, 'يجب وجود حقل كلمة مرور الحساب الجديد');
    assert.match(html, /id="create-store-name"/, 'يجب وجود حقل اسم المحل لصاحب المحل الجديد');
    assert.match(html, /id="create-max-users"/, 'يجب وجود حقل عدد الموظفين المسموح يحدده مالك البرنامج');
    assert.match(html, /function handleCreateAccount/, 'يجب وجود معالج إنشاء الحساب من الشاشة');
    assert.match(html, /function toggleCreateAccountFields/, 'يجب إظهار/إخفاء حقول المحل حسب نوع الحساب');
    assert.match(html, /program_owner/, 'يجب تمييز صلاحية مالك البرنامج في الواجهة');
    assert.match(html, /shop_owner/, 'يجب تمييز صلاحية صاحب المحل في الواجهة');
    assert.ok(!html.includes('handleSignup'), 'ممنوع إنشاء حسابات من الجهاز بدون صلاحية (لا handleSignup)');
    assert.ok(!html.includes('signUp'), 'ممنوع أي signUp في الواجهة');
});
