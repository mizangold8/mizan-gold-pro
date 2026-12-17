// اختبارات مزامنة Supabase: معرفات UUID، حفظ/تحميل سحابي عند كل تعديل، بنود الفاتورة، ودخول المستخدم.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');

test('كل معرفات السجلات الجديدة UUID حقيقية بدل الطوابع الزمنية النصية', () => {
    assert.match(html, /function newUuid\(\)/, 'يجب وجود مولّد UUID واحد');
    assert.match(html, /crypto\.randomUUID/, 'يجب استخدام crypto.randomUUID');
    assert.ok(!html.includes("'acc_' +"), 'ممنوع معرفات acc_ + الوقت للحسابات');
    assert.ok(!html.includes("'inv_' +"), 'ممنوع معرفات inv_ + الوقت للمخزون والفواتير');
    assert.ok(!html.includes("'t_' +"), 'ممنوع معرفات t_ + الوقت للحركات');
});

test('البيانات المحلية القديمة تُهجَّر معرفاتها تلقائيًا إلى UUID عند التحميل', () => {
    assert.match(html, /normalizeIds/, 'يجب وجود تطبيع للمعرفات عند تحميل البيانات المحلية');
    assert.match(html, /parent_abony_id/, 'يجب إعادة ربط الأبونيه الرئيسي بالمعرف الجديد أو فصله بتحذير');
});

test('كل حفظ محلي يجدول مزامنة سحابية، والبداية تحمّل من السحابة أو ترفع المحلي', () => {
    assert.match(html, /function scheduleSupabaseSync\(\)/, 'يجب جدولة المزامنة السحابية بعد الحفظ');
    assert.match(html, /MizanDB\.syncAll/, 'يجب استدعاء مزامنة Supabase من التطبيق');
    assert.match(html, /loadAll\(\)/, 'يجب تحميل البيانات من Supabase عند البدء');
    assert.match(html, /applyRemoteData/, 'يجب تطبيق بيانات السحابة المحملة على الواجهة');
});

test('حفظ الفاتورة يزامن الحركة ثم بنودها في السحابة', () => {
    assert.match(html, /insertInvoiceItems\(/, 'يجب حفظ بنود الفاتورة في mg_invoice_items');
});

test('طبقة Supabase ترفع وتنزّل وتدخل المستخدم بدون catch فارغة', () => {
    assert.match(db, /\.upsert\(/, 'يجب رفع السجلات بـ upsert');
    assert.match(db, /async function loadAll/, 'يجب وجود تحميل سحابي كامل');
    assert.match(db, /async function syncAll/, 'يجب وجود مزامنة سحابية كاملة');
    assert.match(db, /async function insertInvoiceItems/, 'يجب حفظ بنود الفاتورة سحابيًا');
    assert.match(db, /signInWithPassword/, 'يجب وجود دخول بالبريد وكلمة المرور');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في supabase-db.js');
});

test('واجهة تسجيل الدخول موجودة في الهيدر مع نموذج بريد وكلمة مرور', () => {
    assert.match(html, /id="auth-username"/, 'يجب وجود حقل اسم المستخدم للدخول');
    assert.match(html, /id="auth-password"/, 'يجب وجود حقل كلمة المرور');
    assert.match(html, /فتح نموذج تسجيل الدخول|تسجيل الدخول/, 'يجب وجود زرار فتح نموذج الدخول');
});

test('الأجهزة لا تنشئ حسابات دخول بنفسها (الإنشاء مركزي من السحابة فقط)', () => {
    assert.ok(!html.includes('handleSignup'), 'يجب عدم وجود أي إنشاء حساب من الجهاز في الواجهة');
    assert.ok(!html.includes('إنشاء حساب جديد'), 'يجب عدم وجود زرار إنشاء حساب في نموذج الدخول');
    assert.ok(!db.includes('signUp'), 'يجب عدم وجود دالة signUp في طبقة الاتصال');
});

test('العمل بدون نت: قائمة انتظار رفع ومحاولة تلقائية عند عودة الاتصال', () => {
    assert.match(html, /mizan_supabase_pending_sync/, 'يجب وجود مفتاح علمية انتظار الرفع');
    assert.match(html, /addEventListener\('online'/, 'يجب الرفع التلقائي عند عودة الشبكة');
    assert.match(html, /addEventListener\('offline'/, 'يجب التعامل الصريح مع انقطاع الشبكة');
    assert.match(html, /scheduleSyncRetry/, 'يجب إعادة محاولة الرفع دوريًا عند الفشل');
    assert.match(html, /processPendingInvoiceItems/, 'يجب رفع بنود الفواتير المعلقة عند عودة الاتصال');
    assert.match(html, /id="sync-status"/, 'يجب عرض حالة المزامنة للمستخدم في الهيدر');
});
