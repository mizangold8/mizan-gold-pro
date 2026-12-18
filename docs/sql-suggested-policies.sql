-- ============================================================================
-- ميزان جولد برو — سياسات أمان مقترحة (RLS) لعزل المحلات
-- ملف مقترح فقط — لم يُطبَّق على قاعدة البيانات، ولا يُطبَّق إلا بموافقة عادل.
-- ============================================================================
-- الوضع الحالي (من 20261217000000_create_mg_tables.sql):
--   كل جدول mg_* عليه سياسة "mg_all_access" for all to anon, authenticated using (true).
--   أي شخص يملك المفتاح العام (وهو منشور في الصفحة) يقرأ ويكتب ويحذف بيانات كل المحلات.
--
-- المقترح: العزل بمحل المستخدم الداخل من mg_profiles.store_id، مع استثناء واحد
--   لحساب مالك البرنامج (role = 'program_owner') الذي يرى كل المحلات.
--
-- ملاحظات تنفيذية قبل التطبيق:
--   1) بعد التطبيق يصبح تسجيل الدخول إلزاميًا: بدون جلسة لا يقرأ التطبيق شيئًا.
--   2) بوابة إنشاء الحسابات (Edge Function create-account) تعمل بمفتاح الخدمة، فلا تتأثر.
--   3) أي جهاز قديم على نسخة لم تسجّل الدخول سيتوقف عن المزامنة حتى يسجّل الدخول.
--   4) يُنفَّذ في نافذة صيانة قصيرة، مع نسخة احتياطية كاملة قبل التنفيذ.
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1) دوال مساعدة: محل المستخدم الحالي، وهل هو مالك البرنامج
--    security definer حتى تقرأ mg_profiles بدون المرور على سياساتها (تجنب التكرار اللانهائي).
-- ---------------------------------------------------------------------------
create or replace function public.mg_current_store_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
    select p.store_id from public.mg_profiles p where p.id = auth.uid();
$$;

create or replace function public.mg_is_program_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
    select exists (
        select 1 from public.mg_profiles p
        where p.id = auth.uid() and p.role = 'program_owner'
    );
$$;

revoke all on function public.mg_current_store_id() from public;
revoke all on function public.mg_is_program_owner() from public;
grant execute on function public.mg_current_store_id() to authenticated;
grant execute on function public.mg_is_program_owner() to authenticated;

-- ---------------------------------------------------------------------------
-- 2) إسقاط السياسات المفتوحة الحالية
-- ---------------------------------------------------------------------------
drop policy if exists "mg_all_access" on public.mg_stores;
drop policy if exists "mg_all_access" on public.mg_accounts;
drop policy if exists "mg_all_access" on public.mg_inventory;
drop policy if exists "mg_all_access" on public.mg_transactions;
drop policy if exists "mg_all_access" on public.mg_invoice_items;
drop policy if exists "mg_all_access" on public.mg_trader_pieces;
drop policy if exists "mg_all_access" on public.mg_trader_settlements;
drop policy if exists "mg_all_access" on public.mg_trader_settlement_lines;
drop policy if exists "mg_all_access" on public.mg_gold_price_approvals;

-- منع anon تمامًا على جداول المحلات (لا قراءة ولا كتابة بدون حساب)
revoke all on public.mg_stores, public.mg_accounts, public.mg_inventory,
    public.mg_transactions, public.mg_invoice_items, public.mg_trader_pieces,
    public.mg_trader_settlements, public.mg_trader_settlement_lines,
    public.mg_gold_price_approvals, public.mg_profiles from anon;

-- ---------------------------------------------------------------------------
-- 3) mg_stores: قراءة محل المستخدم فقط (أو كل المحلات لمالك البرنامج)
--    لا حذف ولا إنشاء من الأجهزة؛ تحديث بيانات المحل من صاحب المحل فقط.
-- ---------------------------------------------------------------------------
create policy mg_stores_select on public.mg_stores
    for select to authenticated
    using (id = public.mg_current_store_id() or public.mg_is_program_owner());

create policy mg_stores_update on public.mg_stores
    for update to authenticated
    using (id = public.mg_current_store_id() or public.mg_is_program_owner())
    with check (id = public.mg_current_store_id() or public.mg_is_program_owner());

-- ---------------------------------------------------------------------------
-- 4) mg_profiles: المستخدم يقرأ بروفايله، وصاحب المحل يقرأ موظفي محله،
--    ومالك البرنامج يقرأ الجميع. الإنشاء والتعديل للسيرفر فقط (بوابة create-account).
-- ---------------------------------------------------------------------------
alter table public.mg_profiles enable row level security;

drop policy if exists mg_profiles_select on public.mg_profiles;
create policy mg_profiles_select on public.mg_profiles
    for select to authenticated
    using (
        id = auth.uid()
        or public.mg_is_program_owner()
        or (store_id = public.mg_current_store_id()
            and exists (select 1 from public.mg_profiles me
                        where me.id = auth.uid() and me.role = 'shop_owner'))
    );

-- ---------------------------------------------------------------------------
-- 5) جداول لها store_id مباشرة: نفس القاعدة الأربعة (select/insert/update/delete)
-- ---------------------------------------------------------------------------
do $$
declare
    t text;
begin
    foreach t in array array[
        'mg_accounts', 'mg_inventory', 'mg_transactions',
        'mg_invoice_items', 'mg_trader_pieces',
        'mg_trader_settlements', 'mg_gold_price_approvals'
    ]
    loop
        execute format('drop policy if exists %I on public.%I', t || '_store_select', t);
        execute format('drop policy if exists %I on public.%I', t || '_store_insert', t);
        execute format('drop policy if exists %I on public.%I', t || '_store_update', t);
        execute format('drop policy if exists %I on public.%I', t || '_store_delete', t);

        execute format(
            'create policy %I on public.%I for select to authenticated using (store_id = public.mg_current_store_id() or public.mg_is_program_owner())',
            t || '_store_select', t);
        execute format(
            'create policy %I on public.%I for insert to authenticated with check (store_id = public.mg_current_store_id() or public.mg_is_program_owner())',
            t || '_store_insert', t);
        execute format(
            'create policy %I on public.%I for update to authenticated using (store_id = public.mg_current_store_id() or public.mg_is_program_owner()) with check (store_id = public.mg_current_store_id() or public.mg_is_program_owner())',
            t || '_store_update', t);
        execute format(
            'create policy %I on public.%I for delete to authenticated using (store_id = public.mg_current_store_id() or public.mg_is_program_owner())',
            t || '_store_delete', t);
    end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 6) mg_trader_settlement_lines: بلا store_id — العزل عبر التسوية الأم
-- ---------------------------------------------------------------------------
drop policy if exists mg_trader_settlement_lines_store_select on public.mg_trader_settlement_lines;
drop policy if exists mg_trader_settlement_lines_store_insert on public.mg_trader_settlement_lines;
drop policy if exists mg_trader_settlement_lines_store_update on public.mg_trader_settlement_lines;
drop policy if exists mg_trader_settlement_lines_store_delete on public.mg_trader_settlement_lines;

create policy mg_trader_settlement_lines_store_select on public.mg_trader_settlement_lines
    for select to authenticated
    using (
        public.mg_is_program_owner()
        or exists (select 1 from public.mg_trader_settlements s
                   where s.id = mg_trader_settlement_lines.settlement_id
                     and s.store_id = public.mg_current_store_id())
    );

create policy mg_trader_settlement_lines_store_insert on public.mg_trader_settlement_lines
    for insert to authenticated
    with check (
        public.mg_is_program_owner()
        or exists (select 1 from public.mg_trader_settlements s
                   where s.id = mg_trader_settlement_lines.settlement_id
                     and s.store_id = public.mg_current_store_id())
    );

create policy mg_trader_settlement_lines_store_update on public.mg_trader_settlement_lines
    for update to authenticated
    using (
        public.mg_is_program_owner()
        or exists (select 1 from public.mg_trader_settlements s
                   where s.id = mg_trader_settlement_lines.settlement_id
                     and s.store_id = public.mg_current_store_id())
    )
    with check (
        public.mg_is_program_owner()
        or exists (select 1 from public.mg_trader_settlements s
                   where s.id = mg_trader_settlement_lines.settlement_id
                     and s.store_id = public.mg_current_store_id())
    );

create policy mg_trader_settlement_lines_store_delete on public.mg_trader_settlement_lines
    for delete to authenticated
    using (
        public.mg_is_program_owner()
        or exists (select 1 from public.mg_trader_settlements s
                   where s.id = mg_trader_settlement_lines.settlement_id
                     and s.store_id = public.mg_current_store_id())
    );

commit;

-- ============================================================================
-- 7) تحقق بعد التطبيق (يُنفَّذ يدويًا بحسابين من محلين مختلفين)
-- ============================================================================
-- أ) بحساب صاحب المحل أ: يجب أن يرى صفوف محله فقط
--    select store_id, count(*) from public.mg_transactions group by 1;
-- ب) بحساب صاحب المحل ب: نفس الاستعلام يجب ألا يُظهر صفوف المحل أ
-- ج) محاولة كتابة صف بمحل غير محل المستخدم يجب أن تُرفض:
--    insert into public.mg_accounts (store_id, name, type)
--    values ('11111111-1111-1111-1111-111111111111', 'اختبار عزل', 'عميل');  -- يجب أن يفشل
-- د) بدون تسجيل دخول (anon) يجب أن تُرجع القراءة صفر صفوف أو خطأ صلاحيات:
--    set role anon; select count(*) from public.mg_transactions;
