// إعدادات الاتصال بـ Supabase — المرحلة الأولى (المفتاح العام publishable مصمم للاستخدام من المتصفح مع RLS)
// سياسات RLS الحالية للمرحلة الأولى مفتوحة، وتُشدَّد لاحقًا عند تفعيل تسجيل الدخول (Auth)
window.MIZAN_SUPABASE = {
    url: 'https://roouduzsszvorucngfut.supabase.co',
    anonKey: 'sb_publishable_zZd9uS_6D1Je0h5w0JAYtA_za3rmHLm',
    // المحل الافتراضي: يُستخدم فقط عند غياب store_id في بروفايل المستخدم الداخل (mg_profiles)،
    // وليس محلًا ثابتًا لكل المستخدمين — التطبيق يقرأ محل المستخدم من بروفايله أولًا.
    defaultStoreId: '11111111-1111-1111-1111-111111111111',
    tables: {
        stores: 'mg_stores',
        accounts: 'mg_accounts',
        inventory: 'mg_inventory',
        transactions: 'mg_transactions',
        invoiceItems: 'mg_invoice_items',
        profiles: 'mg_profiles',
        goldPrices: 'mg_gold_price_approvals',
        traderPieces: 'mg_trader_pieces',
        traderSettlements: 'mg_trader_settlements',
        traderSettlementLines: 'mg_trader_settlement_lines'
    }
};
