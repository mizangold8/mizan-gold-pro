// اختبارات الدخول باسم مستخدم وكلمة مرور بدل البريد الإلكتروني:
// - اسم المستخدم وحده يُحوَّل داخليًا إلى بريد @mizan.app (حسابات المالكين الحالية adel/samir تظل تعمل بنفس كلمة المرور).
// - البريد الكامل القديم يُقبل كما هو للتوافق الخلفي.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function extractFn(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    let i = html.indexOf('{', start);
    let depth = 0;
    let j = i;
    for (; j < html.length; j++) {
        if (html[j] === '{') depth++;
        else if (html[j] === '}') { depth--; if (depth === 0) break; }
    }
    return html.slice(start, j + 1).replace(/\r/g, '');
}

function fnBody(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    const nextFn = html.indexOf('\n        function ', start + 1);
    const nextAsync = html.indexOf('\n        async function ', start + 1);
    const candidates = [nextFn, nextAsync].filter(v => v > start);
    const end = candidates.length ? Math.min(...candidates) : html.length;
    return html.slice(start, end);
}

const code = "var USERNAME_SYNTHETIC_DOMAIN = 'mizan.app';\n" + extractFn('resolveLoginEmail') + '\n' + extractFn('usernameFromEmail');
const resolveLoginEmail = new Function(code + '\nreturn resolveLoginEmail;')();
const usernameFromEmail = new Function(code + '\nreturn usernameFromEmail;')();

test('اسم المستخدم يُحوَّل إلى بريد داخلي @mizan.app بحساسية حالة ملغاة', () => {
    assert.strictEqual(resolveLoginEmail('adel'), 'adel@mizan.app');
    assert.strictEqual(resolveLoginEmail('  Samir  '), 'samir@mizan.app');
    assert.strictEqual(resolveLoginEmail('Mohamed.Ali_9'), 'mohamed.ali_9@mizan.app');
    assert.strictEqual(resolveLoginEmail('ahmed-shop'), 'ahmed-shop@mizan.app');
});

test('البريد الكامل القديم يمر كما هو للتوافق مع الحسابات السابقة', () => {
    assert.strictEqual(resolveLoginEmail('Owner@Gmail.com'), 'owner@gmail.com');
    assert.strictEqual(resolveLoginEmail('adel@mizan.app'), 'adel@mizan.app');
    assert.throws(() => resolveLoginEmail('adel@'), /صيغة البريد غير صحيحة/);
    assert.throws(() => resolveLoginEmail('adel@mizan'), /صيغة البريد غير صحيحة/);
});

test('أسماء مستخدم غير صالحة تُرفض برسائل واضحة بدل محاولة دخول صامتة', () => {
    assert.throws(() => resolveLoginEmail(''), /اكتب اسم المستخدم/);
    assert.throws(() => resolveLoginEmail('ab'), /بين 3 و30 حرفًا/);
    assert.throws(() => resolveLoginEmail('a'.repeat(31)), /بين 3 و30 حرفًا/);
    assert.throws(() => resolveLoginEmail('أحمد'), /بحروف إنجليزية وأرقام/);
    assert.throws(() => resolveLoginEmail('ahmed shop'), /بحروف إنجليزية وأرقام/);
    assert.throws(() => resolveLoginEmail('.adel'), /نقطتين متتاليتين|ينتهي بنقطة/);
    assert.throws(() => resolveLoginEmail('adel.'), /نقطتين متتاليتين|ينتهي بنقطة/);
    assert.throws(() => resolveLoginEmail('ad..el'), /نقطتين متتاليتين|ينتهي بنقطة/);
});

test('اسم المستخدم المعروض في الهيدر يُستخرج من بريد الحساب', () => {
    assert.strictEqual(usernameFromEmail('adel@mizan.app'), 'adel');
    assert.strictEqual(usernameFromEmail('shop_owner@gmail.com'), 'shop_owner');
    assert.strictEqual(usernameFromEmail(''), '');
});

test('نموذجا الدخول وإنشاء الحساب بلا حقول بريد — أسماء مستخدم فقط', () => {
    const loginStart = html.indexOf('<div id="login-modal"');
    const loginEnd = html.indexOf('<!-- نافذة إضافة حساب -->');
    const modal = html.slice(loginStart, loginEnd);
    assert.ok(!modal.includes('البريد الإلكتروني'), 'لا يجب وجود كلمة البريد الإلكتروني في نافذة الدخول');
    assert.ok(!modal.includes('type="email"'), 'لا يجب وجود حقول بريد إلكتروني في النافذة');
    assert.match(modal, /<label[^>]*>اسم المستخدم<\/label>/, 'حقل الدخول بعنوان اسم المستخدم');
    assert.match(modal, /id="auth-username"[^>]*autocomplete="username"|autocomplete="username"[^>]*id="auth-username"/, 'حقل اسم المستخدم بملء تلقائي مناسب');
    assert.match(modal, /اسم المستخدم للحساب الجديد/, 'حقل إنشاء حساب باسم مستخدم جديد');
    const login = fnBody('handleLogin');
    assert.match(login, /resolveLoginEmail\(document\.getElementById\('auth-username'\)/, 'الدخول يحوّل اسم المستخدم قبل المصادقة');
    const create = fnBody('handleCreateAccount');
    assert.match(create, /resolveLoginEmail\(document\.getElementById\('create-username'\)/, 'الإنشاء يحوّل اسم المستخدم الجديد لبريد داخلي');
});
