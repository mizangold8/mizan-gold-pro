// اختبارات بوابة الدخول عند فتح الرابط:
// - بدون جلسة تظهر شاشة الدخول كاملة تلقائيًا ولا يمكن إغلاقها بالإلغاء قبل الدخول.
// - زرار الهيدر: دخول عند غياب الجلسة، وتسجيل خروج عند وجودها.
// - بعد الخروج تعود شاشة الدخول للظهور فورًا.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function fnBody(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    const nextFn = html.indexOf('\n        function ', start + 1);
    const nextAsync = html.indexOf('\n        async function ', start + 1);
    const candidates = [nextFn, nextAsync].filter(v => v > start);
    const end = candidates.length ? Math.min(...candidates) : html.length;
    return html.slice(start, end);
}

test('بدون جلسة تُفتح شاشة تسجيل الدخول تلقائيًا عند تحديث حالة الدخول', () => {
    const update = fnBody('updateAuthUi');
    assert.match(update, /if \(!email\) openLoginModal\(\);/, 'غياب الجلسة يفتح بوابة الدخول فورًا');
    const init = fnBody('initCloudData');
    assert.match(init, /await updateAuthUi\(status\)/, 'بداية التشغيل تحدّث حالة الدخول وبالتالي تفتح البوابة عند غياب الجلسة');
});

test('زرار الهيدر يبدل مهمته: دخول بدون جلسة وخروج مع جلسة', () => {
    const update = fnBody('updateAuthUi');
    assert.match(update, /btn\.onclick = email \? handleLogout : openLoginModal;/, 'الزرار العلوي يربط بالخروج عند وجود جلسة وبالدخول عند غيابها');
    assert.match(update, /تسجيل الخروج من الحساب الحالي/, 'عنوان الزرار عند الدخول يوضح أنه للخروج');
});

test('لا يوجد زرار إلغاء/إكس يغلق شاشة الدخول — الدخول وحده يعبر البوابة', () => {
    const loginStart = html.indexOf('<div id="login-modal"');
    const loginEnd = html.indexOf('<!-- نافذة إضافة حساب -->');
    const modal = html.slice(loginStart, loginEnd);
    assert.ok(!modal.includes('onclick="handleLoginCancel()"'), 'لا يجب وجود زرار إلغاء في نافذة الدخول');
    assert.ok(!modal.includes('>إلغاء</button>'), 'لا يجب وجود زرار إلغاء مكتوب في شاشة الدخول');
    assert.ok(!html.includes('function handleLoginCancel'), 'يجب حذف دالة إغلاق البوابة بالإلغاء بالكامل');
    assert.match(modal, /onclick="installApp\(\)"/, 'يبقى زر تثبيت النسخة على الجهاز كما هو');
});

test('الخروج يعيد إظهار بوابة الدخول ولا يغلقها، والدخول الناجح يغلقها', () => {
    const logout = fnBody('handleLogout');
    assert.match(logout, /signOut\(\)/, 'الخروج ينهي جلسة Supabase');
    assert.match(logout, /updateAuthUi\(\{ user: null \}\)/, 'الخروج يحدّث الواجهة لحالة بلا جلسة فتظهر البوابة');
    assert.ok(!logout.includes("closeModal('login-modal')"), 'الخروج لا يغلق نافذة الدخول أبدًا');
    const login = fnBody('handleLogin');
    assert.match(login, /closeModal\('login-modal'\)/, 'الدخول الناجح يغلق البوابة ويدخل البرنامج');
});

test('بدون جلسة البرنامج نفسه مخفي تمامًا خلف شاشة الدخول', () => {
    assert.match(html, /body\.auth-locked header, body\.auth-locked nav, body\.auth-locked main\s*\{[^}]*display:\s*none/, 'الهيدر وصف الأزرار والمحتوى مخفيون عند القفل');
    assert.match(html, /<body class="auth-locked\b/, 'الصفحة تبدأ مقفلة فلا يومض البرنامج قبل اكتمال فحص الجلسة');
    assert.match(html, /body\.auth-locked #login-modal\s*\{[^}]*background:\s*transparent/, 'شاشة الدخول تظهر وحدها على خلفية كحلية بلا ظهور البرنامج خلفها');
    const update = fnBody('updateAuthUi');
    assert.match(update, /if \(!email\) document\.body\.classList\.add\('auth-locked'\)/, 'غياب الجلسة يفعّل قفل إخفاء البرنامج');
    assert.match(update, /document\.body\.classList\.remove\('auth-locked'\)/, 'وجود الجلسة يزيل القفل ويظهر البرنامج');
    assert.match(update, /closeModal\('login-modal'\)/, 'وجود الجلسة يغلق نافذة الدخول');
});

test('زرار الهيدر مكتوب عليه تسجيل خروج بعد الدخول وفي أقصى يسار الشاشة', () => {
    const update = fnBody('updateAuthUi');
    assert.match(update, /btn\.textContent = email \? '🚪 تسجيل خروج' : '👤 تسجيل الدخول';/, 'بعد الدخول الزرار العلوي مكتوب عليه تسجيل خروج لا اسم الحساب');
    const settingsIdx = html.indexOf('onclick="changeStoreName()"');
    const authIdx = html.indexOf('id="auth-button"');
    assert.ok(settingsIdx !== -1 && authIdx > settingsIdx, 'زرار الدخول/الخروج آخر عناصر الشريط العلوي أي في أقصى اليسار');
});
