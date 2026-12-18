// اختبار انحدار: بيع الفاتورة النقدية يجب أن يرحّل مبلغ الفاتورة إلى رصيد نقدي
// (حساب العميل المطابق أو خزينة المحل) حتى يتأثر إجمالي السيولة في الشاشة الرئيسية،
// مع ترحيل رجعي لمرة واحدة لفواتير المبيعات السابقة دون أي تكرار.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../supabase-db.js', import.meta.url), 'utf8');

test('حفظ الفاتورة يرحّل نقدية البيع للرصيد النقدي بدقة قروش صحيحة', () => {
    assert.match(html, /function postInvoiceCashToAccount\(/, 'يجب وجود دالة ترحيل نقدية الفاتورة للرصيد');
    assert.match(html, /GoldMath\.divRoundHalfUp\(grandScaled, GoldMath\.MONEY_SCALE\)/, 'يجب تحويل إجمالي الفاتورة المقاس لقروش صحيحة بدقة BigInt');
    assert.match(html, /GoldMath\.parseScaledDecimal\(rawCurrent[^)]*,\s*2/, 'يجب قراءة الرصيد الحالي بقروش صحيحة (خانتان عشريتان)');
    assert.match(html, /postPiastresToAccountField\(target, channel \? channel\.field : 'cash', part\.piastres\)/, 'يجب استدعاء الترحيل عند حفظ الفاتورة لقناة الدفع');
    assert.match(html, /invoiceTx\.cashPosted = true/, 'يجب تعليم الفاتورة بأن نقديتها رُحّلت لمنع التكرار');
    assert.ok(!html.includes('parseFloat(invoiceGrandScaled'), 'ممنوع تحويل إجمالي الفاتورة المقاس بـ parseFloat');
});

test('هدف الترحيل: حساب العميل المطابق بالاسم أو خزينة المحل', () => {
    assert.match(html, /function invoiceCashTargetAccount\(/, 'يجب وجود دالة اختيار حساب ترحيل النقدية');
    assert.match(html, /a\.name === customerName/, 'يجب مطابقة حساب العميل بالاسم أولًا');
    assert.match(html, /type: 'خزينة'/, 'يجب إنشاء حساب خزينة للعملاء النقديين غير المسجلين');
    assert.match(html, /TREASURY_ACCOUNT_NAME = 'خزينة المحل'/, 'يجب تسمية حساب الخزينة بوضوح');
});

test('ترحيل رجعي لمرة واحدة لفواتير المبيعات السابقة غير المرحّلة', () => {
    assert.match(html, /function migrateLegacyInvoiceCashPosting\(/, 'يجب وجود الترحيل الرجعي للفواتير القديمة');
    assert.match(html, /tx\.type !== 'فاتورة مبيعات' \|\| tx\.cashPosted/, 'يجب ترحيل فواتير المبيعات غير المرحّلة فقط (منع التكرار)');
    assert.match(html, /tx\.cashPosted = true/, 'يجب تعليم الفاتورة القديمة بعد ترحيلها');
    assert.match(html, /migrateLegacyInvoiceCashPosting\(\);/, 'يجب تشغيل الترحيل الرجعي عند بدء التشغيل وبعد تحميل بيانات السحابة');
    assert.match(html, /cashPosted: !!\(t\.notes/, 'يجب استعادة علامة الترحيل من ملاحظات السحابة عند التحميل');
});

test('علامة الترحيل تصل للسحابة في ملاحظات الحركة ولا تتسرب أي كاشات فارغة', () => {
    assert.match(db, /t\.cashPosted\) notesParts\.push\('تم ترحيل نقدية الفاتورة إلى الرصيد'\)/, 'يجب حفظ علامة الترحيل في ملاحظات الحركة السحابية');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(html), 'ممنوع catch فارغة في الصفحة');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(db), 'ممنوع catch فارغة في طبقة الاتصال');
});

test('إجمالي السيولة في الشاشة الرئيسية يجمع أرصدة كل الحسابات بما فيها الخزينة', () => {
    assert.match(html, /id="dash-cash"/, 'يجب وجود عنصر إجمالي السيولة في الشاشة الرئيسية');
    assert.match(html, /store\.accounts\.reduce\(\(s, a\) => s \+ \(a\.cash \|\| 0\) \+ \(a\.wallet \|\| 0\) \+ \(a\.bank \|\| 0\), 0\)/, 'يجب أن يجمع إجمالي السيولة أرصدة كل الحسابات (عملاء وتجار وخزنة)');
});
