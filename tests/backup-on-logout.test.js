// اختبارات النسخة الاحتياطية عند تسجيل الخروج:
// - الضغط على «تسجيل خروج» يعرض أولًا اختيار أخذ نسخة احتياطية قبل الإغلاق.
// - الموافقة تفتح مختار مكان الحفظ على الجهاز، والملف يُسمى بالتاريخ والوقت، ويحتوي بيانات البرنامج كاملة.
// - إلغاء اختيار مكان الحفظ يلغي الخروج ويبقي المستخدم داخل البرنامج.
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

test('اسم ملف النسخة الاحتياطية بالتاريخ والوقت بصيغة ثابتة', () => {
    const fn = new Function(extractFn('backupFileName') + '\nreturn backupFileName;')();
    assert.strictEqual(fn(new Date(2026, 11, 17, 18, 5, 9)), 'mizan-gold-backup-2026-12-17_18-05-09.json');
    assert.strictEqual(fn(new Date(2027, 0, 3, 4, 6, 7)), 'mizan-gold-backup-2027-01-03_04-06-07.json');
    assert.throws(() => fn('ليس تاريخًا'), /تاريخ النسخة الاحتياطية غير صالح/);
});

test('الخروج يسأل عن النسخة الاحتياطية قبل إنهاء الجلسة', () => {
    const logout = fnBody('handleLogout');
    assert.match(logout, /confirm\(/, 'يظهر اختيار أخذ نسخة احتياطية قبل الخروج');
    assert.match(logout, /نسخة احتياطية من بيانات البرنامج قبل الخروج/, 'نص الاختيار يوضح النسخة الاحتياطية');
    assert.match(logout, /await saveBackupFile\(\)/, 'الموافقة تستدعي حفظ النسخة الاحتياطية');
    const confirmIdx = logout.indexOf('confirm(');
    const signOutIdx = logout.indexOf('signOut()');
    assert.ok(confirmIdx !== -1 && signOutIdx > confirmIdx, 'سؤال النسخة الاحتياطية يسبق إنهاء الجلسة دائمًا');
});

test('حفظ النسخة يفتح مختار مكان الحفظ على الجهاز مع تنزيل احتياطي', () => {
    const save = fnBody('saveBackupFile');
    assert.match(save, /showSaveFilePicker/, 'يُفتح مختار مكان الحفظ على جهاز المستخدم');
    assert.match(save, /suggestedName: fileName/, 'الاسم المقترح بالتاريخ والوقت');
    assert.match(save, /backupFileName\(new Date\(\)\)/, 'الاسم يُولَّد من وقت الحفظ الحالي');
    assert.match(save, /createWritable\(\)/, 'الكتابة تتم في الملف الذي اختاره المستخدم');
    assert.match(save, /'AbortError'/, 'إلغاء اختيار المكان يُعامل كإلغاء للحفظ لا خطأ صامت');
    assert.match(save, /link\.download = fileName/, 'التنزيل الاحتياطي بنفس الاسم بالتاريخ والوقت');
    assert.match(save, /data: store/, 'النسخة تحتوي بيانات البرنامج كاملة');
});

test('إلغاء حفظ النسخة يلغي الخروج ويبقي المستخدم داخل البرنامج', () => {
    const logout = fnBody('handleLogout');
    assert.match(logout, /const saved = await saveBackupFile\(\)/, 'نتيجة الحفظ تُفحص قبل الخروج');
    assert.match(logout, /if \(!saved\)/, 'فشل أو إلغاء الحفظ يوقف إكمال الخروج');
    assert.match(logout, /return;/, 'الخروج يُلغى بالرجوع الفوري عند عدم الحفظ');
});
