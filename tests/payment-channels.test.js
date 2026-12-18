// اختبارات قنوات الدفع في الشاشة الرئيسية (نقدي / محفظة إلكترونية / بنك):
// كروت منفصلة لكل قناة، وفاتورة المبيعات تختار قناة الدفع وتُرحّل لها،
// والحركات اليومية (بيع/شراء/قبض/صرف) تُرحّل إضافةً أو خصمًا على قناة الدفع.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function fnBody(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start >= 0, 'يجب وجود الدالة ' + name);
    const nextFn = html.indexOf('\n        function ', start + 1);
    return nextFn > start ? html.slice(start, nextFn) : html.slice(start);
}

test('الشاشة الرئيسية فيها كروت منفصلة للنقدية والمحافظ الإلكترونية والبنك', () => {
    assert.match(html, /id="dash-money-cash"/, 'يجب وجود كارت السيولة النقدية');
    assert.match(html, /id="dash-wallet"/, 'يجب وجود كارت المحافظ الإلكترونية');
    assert.match(html, /id="dash-bank"/, 'يجب وجود كارت البنك');
    assert.match(html, />المحافظ الإلكترونية</, 'يجب كتابة اسم حساب المحافظ الإلكترونية على الكارت');
    assert.match(html, />البنك</, 'يجب كتابة اسم البنك على الكارت');
    const dash = fnBody('updateDashboard');
    assert.match(dash, /a\.cash \|\| 0\)/, 'يجب جمع أرصدة النقدية في كارتها');
    assert.match(dash, /a\.wallet \|\| 0\)/, 'يجب جمع أرصدة المحافظ في كارتها');
    assert.match(dash, /a\.bank \|\| 0\)/, 'يجب جمع أرصدة البنك في كارتها');
    assert.match(dash, /dash-wallet/, 'يجب كتابة إجمالي المحافظ في عنصرها');
    assert.match(dash, /dash-bank/, 'يجب كتابة إجمالي البنك في عنصره');
});

test('قنوات الدفع مربوطة بحقول الأرصدة وحسابات خزينة مخصصة لكل قناة', () => {
    assert.match(html, /const PAYMENT_CHANNELS = \{/, 'يجب تعريف قنوات الدفع مركزيًا');
    assert.match(html, /'نقدى': \{ field: 'cash', label: 'السيولة النقدية', treasuryName: TREASURY_ACCOUNT_NAME \}/, 'قناة نقدى تربط حقل cash بخزينة المحل');
    assert.match(html, /'محفظة إلكترونية': \{ field: 'wallet', label: 'المحافظ الإلكترونية', treasuryName: WALLET_ACCOUNT_NAME \}/, 'قناة المحفظة تربط حقل wallet بحساب المحافظ الإلكترونية');
    assert.match(html, /'بنكى': \{ field: 'bank', label: 'البنك', treasuryName: BANK_ACCOUNT_NAME \}/, 'قناة البنك تربط حقل bank بحساب البنك');
    assert.match(html, /WALLET_ACCOUNT_NAME = 'حساب المحافظ الإلكترونية'/, 'يجب تسمية حساب خزينة المحافظ بوضوح');
    assert.match(html, /BANK_ACCOUNT_NAME = 'حساب البنك'/, 'يجب تسمية حساب خزينة البنك بوضوح');
    assert.match(html, /function normalizePaymentMethod\(/, 'يجب توحيد كتابة طرق الدفع قبل الترحيل');
});

test('فاتورة المبيعات تختار قناة الدفع وتُرحّل المبلغ لقناتها', () => {
    assert.match(html, /id="inv-payment-method"/, 'يجب وجود اختيار طريقة دفع في شاشة الفاتورة');
    assert.match(html, /value="محفظة إلكترونية"/, 'يجب وجود خيار المحفظة الإلكترونية في الفاتورة');
    assert.match(html, /value="بنكى"/, 'يجب وجود خيار البنك في الفاتورة');
    assert.match(html, /function currentInvoicePaymentMethod\(/, 'يجب قراءة قناة دفع الفاتورة المختارة');
    const save = fnBody('saveInvoice');
    assert.match(save, /payment: invoicePayment,/, 'يجب حفظ قناة الدفع المختارة على حركة الفاتورة');
    assert.match(save, /postPiastresToAccountField\(target, channel \? channel\.field : 'cash', part\.piastres\)/, 'يجب ترحيل إجمالي الفاتورة لقناة الدفع المختارة');
    const post = fnBody('postPiastresToAccountField');
    assert.match(post, /GoldMath\.parseScaledDecimal\(rawCurrent/, 'يجب قراءة رصيد القناة الحالي بقروش صحيحة');
    assert.match(post, /currentPiastres \+ deltaPiastres/, 'يجب جمع/خصم المبلغ_Piastres بدقة BigInt على رصيد القناة');
    assert.match(post, /account\[field\] = Number\(/, 'يجب كتابة الرصيد الجديد في حقل القناة الصحيح');
});

test('الحركات اليومية تُرحّل على قناة الدفع: بيع وقبض إضافة وشراء وصرف خصم وبدون parseFloat', () => {
    const modal = fnBody('openTransactionModal');
    assert.match(modal, /طريقة الدفع \(نقدى \/ محفظة إلكترونية \/ بنكى \/ ذهب\)/, 'يجب سؤال طريقة الدفع في الحركة اليومية');
    assert.match(modal, /normalizePaymentMethod\(paymentRaw\)/, 'يجب توحيد طريقة الدفع قبل الترحيل');
    assert.match(modal, /GoldMath\.toPiastres\(cleaned\)/, 'يجب تحويل مبلغ الحركة لقروش صحيحة بدقة');
    assert.match(modal, /creditTypes = \['بيع', 'قبض نقدى', 'فاتورة مبيعات'\]/, 'يجب تعريف حركات الإضافة (بيع وقبض)');
    assert.match(modal, /debitTypes = \['شراء', 'صرف نقدى'\]/, 'يجب تعريف حركات الخصم (شراء وصرف)');
    assert.match(modal, /postPiastresToAccountField\(target, channel\.field, amountPiastres\)/, 'يجب ترحيل الإضافة لقناة الدفع');
    assert.match(modal, /postPiastresToAccountField\(target, channel\.field, -amountPiastres\)/, 'يجب ترحيل الخصم من قناة الدفع');
    assert.match(modal, /invoiceCashTargetAccount\(tx\.account, payment\)/, 'يجب اختيار حساب الوجهة حسب الطرف وقناة الدفع');
    assert.ok(!modal.includes('parseFloat'), 'ممنوع parseFloat في مبلغ الحركة اليومية (دقة القروش أولًا)');
    assert.ok(!/catch\s*(\([^)]*\)\s*)?\{\s*\}/.test(modal), 'ممنوع catch فارغة في تسجيل الحركة');
});

test('الترحيل الرجعي لفواتير المبيعات يحترم قناة دفع كل فاتورة قديمة', () => {
    const migrate = fnBody('migrateLegacyInvoiceCashPosting');
    assert.match(migrate, /invoiceCashTargetAccount\(tx\.account \|\| 'عميل نقدي', tx\.payment \|\| 'نقدى'\)/, 'يجب ترحيل الفاتورة القديمة لقناة دفعها المسجلة');
    assert.match(migrate, /channelForPayment\(tx\.payment/, 'يجب تحديد حقل القناة من طريقة دفع الفاتورة القديمة');
});
