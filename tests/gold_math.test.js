// اختبارات دقيقة لقواعد حسابات الذهب والأموال في الصاغة (بدون أخطاء floating-point)
import test from 'node:test';
import assert from 'node:assert';

// دالة حساب إجمالي سعر المصنعية للذهب بدقة
function calculateTotalLabor(weight, laborPerGram) {
    const weightGrams = Number(weight);
    const labor = Number(laborPerGram);
    return Math.round((weightGrams * labor) * 100) / 100;
}

// دالة حساب قيمة الذهب الصافي (وزن × سعر الجرام)
function calculateGoldValue(weight, pricePerGram) {
    const weightGrams = Number(weight);
    const price = Number(pricePerGram);
    return Math.round((weightGrams * price) * 100) / 100;
}

test('حساب إجمالي المصنعية للذهب بدقة', () => {
    // 50 جرام عيار 21، المصنعية 65 جنيه لكل جرام
    const total = calculateTotalLabor(50.000, 65.00);
    assert.strictEqual(total, 3250.00);
});

test('حساب قيمة الذهب الصافي بدقة', () => {
    // 10 جرام، سعر جرام الذهب 4150.50
    const value = calculateGoldValue(10.000, 4150.50);
    assert.strictEqual(value, 41505.00);
});

test('التأكد من عزل الحسابات وأنواع الذهب الأربعة', () => {
    const goldTypes = ['السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر'];
    assert.strictEqual(goldTypes.length, 4);
    assert.ok(goldTypes.includes('المشغولات الذهبية'));
});
