// طبقة الاتصال بـ Supabase — المرحلة الأولى: إنشاء العميل والتحقق من الاتصال بقراءة المحل الافتراضي.
// أي فشل يُسجَّل بوضوح في الكونسول ويُحفظ في window.MIZAN_SUPABASE_STATUS (لا أخطاء صامتة)،
// والتطبيق يظل يعمل محليًا (LocalStorage) حتى اكتمال نقل البيانات للسحابة في الخطوات التالية.
(function () {
    'use strict';

    let client = null;

    async function init() {
        try {
            if (!window.MIZAN_SUPABASE) {
                throw new Error('إعدادات Supabase غير موجودة (ملف supabase-config.js غير محمّل)');
            }
            if (!window.supabase || typeof window.supabase.createClient !== 'function') {
                throw new Error('مكتبة Supabase JS غير محمّلة من CDN');
            }
            if (!client) {
                client = window.supabase.createClient(window.MIZAN_SUPABASE.url, window.MIZAN_SUPABASE.anonKey);
            }
            const { data, error } = await client
                .from(window.MIZAN_SUPABASE.tables.stores)
                .select('id,name')
                .eq('id', window.MIZAN_SUPABASE.defaultStoreId)
                .maybeSingle();
            if (error) throw error;
            if (!data) {
                throw new Error('المحل الافتراضي غير موجود في جدول mg_stores بالمعرف: ' + window.MIZAN_SUPABASE.defaultStoreId);
            }
            window.MIZAN_SUPABASE_STATUS = { ok: true, store: data, checkedAt: new Date().toISOString() };
            console.info('تم الاتصال بـ Supabase بنجاح — المحل الافتراضي:', data.name);
            return window.MIZAN_SUPABASE_STATUS;
        } catch (error) {
            console.error('فشل الاتصال بـ Supabase:', error);
            window.MIZAN_SUPABASE_STATUS = {
                ok: false,
                error: String(error && error.message ? error.message : error),
                checkedAt: new Date().toISOString()
            };
            return window.MIZAN_SUPABASE_STATUS;
        }
    }

    window.MizanDB = {
        init: init,
        getClient: function () { return client; }
    };
})();
