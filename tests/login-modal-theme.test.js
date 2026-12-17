// اختبارات إعادة تصميم نافذة تسجيل الدخول: كحبي غامق بحدود ذهبية، حقول مظللة بحدود ذهبية، أزرار "إلغاء" (slate) و"دخول" (ذهب #D4AF37)، زر "تثبيت النسخة على الجهاز"، وسطر تنويجي.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function modalSegment() {
    const start = html.indexOf('<div id="login-modal"');
    const end = html.indexOf('<!-- نافذة إضافة حساب -->');
    assert.notStrictEqual(start, -1, 'يجب وجود نافذة login-modal');
    assert.notStrictEqual(end, -1, 'يجب وجود نافذة إضافة الحساب بعدها');
    return html.slice(start, end);
}

test('نافذة الدخول container كحبي غامق بحدود ذهبية ونصوص ذهبية', () => {
    const modal = modalSegment();
    assert.match(modal, /gold-gradient/, 'يجب أن يستخدم تدرج كحبي غامق للعنصر');
    assert.match(modal, /border-\[#D4AF37\]/, 'يجب وجود حدود ذهبية على العنصر');
    assert.match(modal, /text-\[#D4AF37\]/, 'يجب أن تكون النصوص ذهبية');
});

test('النافذة لا تستخدم أي خلفية بيضاء', () => {
    const modal = modalSegment();
    assert.ok(!modal.includes('bg-white'), 'يجب ألا تستخدم bg-white في نافذة الدخول');
});

test('الحقول مظللة (bg-slate-800/60) مع حدود ذهبية', () => {
    const modal = modalSegment();
    assert.ok(modal.includes('bg-slate-800/60'), 'الحقول يجب أن تكون bg-slate-800/60');
    assert.ok(modal.includes('border-[#D4AF37]/60'), 'الحقول يجب أن تكون بحدود ذهبية');
});

test('أزرار الإلغاء (slate) والدخول (ذهب #D4AF37)', () => {
    const modal = modalSegment();
    assert.ok(modal.includes('bg-slate-700'), 'زر الإلغاء يجب أن يكون slate');
    assert.ok(modal.includes('btn-3d'), 'زر الدخول يجب أن يكون ثلاثي الأبعاد ذهبي بكتابة سوداء (btn-3d)');
    assert.ok(modal.includes('>إلغاء</button>'));
    assert.ok(modal.includes('>دخول</button>'));
});

test('مكان فقرة التعليمات يظهر لوجو البرنامج واسمه Mizan Gold Pro', () => {
    const modal = modalSegment();
    assert.ok(modal.includes('⚖️'), 'يجب وجود لوجو البرنامج فوق نموذج الدخول');
    assert.ok(modal.includes('>Mizan Gold Pro</div>'), 'يجب عرض اسم البرنامج Mizan Gold Pro مكان التعليمات');
    assert.ok(!modal.includes('الأجهزة لا تنشئ حسابات بنفسها إطلاقًا'), 'يجب حذف فقرة تعليمات إنشاء الحسابات من النافذة');
    assert.ok(!modal.includes('الحفظ السحابي يعمل حتى بدون دخول مع رفع تلقائي عند عودة الإنترنت'), 'يجب حذف فقرة تعليمات الحفظ السحابي من النافذة');
});

test('زر تثبيت النسخة على الجهاز وسطر التنويجي', () => {
    const modal = modalSegment();
    assert.ok(modal.includes('onclick="installApp()"'), 'يجب ربط زر تثبيت النسخة بـ installApp (نافذة التثبيت الفعلية مع احتياطي التنزيل)');
    assert.ok(modal.includes('>تثبيت النسخة على الجهاز</button>'));
    assert.ok(modal.includes('حقوق الملكية و النشر محفوظة Adel 01002655282'));
});

test('IDs الحقول والعناصر الأساسية محفوظة في نافذة الدخول', () => {
    const modal = modalSegment();
    for (const id of ['auth-username', 'auth-password', 'auth-logout-btn', 'create-account-section', 'create-account-hint', 'create-store-name', 'create-max-users', 'create-username', 'create-password', 'create-role']) {
        assert.ok(modal.includes('id="' + id + '"'), 'يجب وجود id="' + id + '"');
    }
});

test('دالة downloadVersion تنشئ Blob من محتوى index.html وتنزّل ملف mizan-gold-pro.html', () => {
    assert.match(html, /async function downloadVersion\(\)/, 'يجب وجود دالة downloadVersion');
    assert.match(html, /new Blob\(\[docHtml\]/, 'يجب إنشاء Blob من محتوى الصفحة');
    assert.match(html, /link\.download = 'mizan-gold-pro\.html'/, 'يجب تسمية الملف mizan-gold-pro.html');
    assert.match(html, /fetch\(window\.location\.href\)/, 'يجب جلب محتوى الصفحة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة');
});
