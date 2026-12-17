-- ============================================================
-- ميزان جولد برو — إنشاء جداول قاعدة بيانات Supabase (المرحلة الأولى)
-- أسماء الجداول مسبوقة بـ mg_ لعدم التصادم مع جداول المشروع القديم
-- العزل بين المحلات يتم بحقل store_id في كل جدول
-- الفلوس والذهب بأنواع numeric الدقيقة (بدون أي Floating Point)
-- ============================================================

create extension if not exists pgcrypto;

-- 1) المحلات / الفروع (عزل المحلات)
create table if not exists public.mg_stores (
    id         uuid primary key default gen_random_uuid(),
    name       text not null,
    owner_name text,
    phone      text,
    address    text,
    created_at timestamptz not null default now()
);

-- 2) الحسابات: عملاء وتجار وأبونيهات وورش وخزائن
create table if not exists public.mg_accounts (
    id              uuid primary key default gen_random_uuid(),
    store_id        uuid not null references public.mg_stores(id) on delete cascade,
    name            text not null,
    type            text not null check (type in ('عميل', 'تاجر', 'أبونيه', 'ورشة', 'خزينة')),
    parent_abony_id uuid references public.mg_accounts(id) on delete set null,
    phone           text,
    balance_cash    numeric(15, 2) not null default 0,
    balance_wallet  numeric(15, 2) not null default 0,
    balance_bank    numeric(15, 2) not null default 0,
    gold_bullion    numeric(15, 3) not null default 0,
    gold_coin       numeric(15, 3) not null default 0,
    gold_jewelry    numeric(15, 3) not null default 0,
    gold_scrap      numeric(15, 3) not null default 0,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

-- 3) المخزون والأصناف (السبائك والجنيهات والمشغولات الذهبية والذهب الكسر)
create table if not exists public.mg_inventory (
    id              uuid primary key default gen_random_uuid(),
    store_id        uuid not null references public.mg_stores(id) on delete cascade,
    name            text not null,
    category        text not null check (category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر')),
    karat           integer not null default 21 check (karat in (24, 21, 18, 14)),
    weight          numeric(12, 3) not null check (weight >= 0),
    labor_per_gram  numeric(12, 2) not null default 0 check (labor_per_gram >= 0),
    status          text not null default 'متاح' check (status in ('متاح', 'مباع')),
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

-- 4) الحركات اليومية والفواتير
create table if not exists public.mg_transactions (
    id              uuid primary key default gen_random_uuid(),
    store_id        uuid not null references public.mg_stores(id) on delete cascade,
    account_id      uuid references public.mg_accounts(id) on delete set null,
    type            text not null check (type in ('بيع', 'شراء', 'فاتورة مبيعات', 'قبض نقدى', 'صرف نقدى', 'تسليم أبونيه', 'استلام أبونيه', 'تسليم ورشة', 'استلام ورشة')),
    payment_method  text check (payment_method in ('نقدى', 'محفظة إلكترونية', 'بنكى', 'ذهب')),
    cash_amount     numeric(15, 2) not null default 0,
    gold_category   text check (gold_category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر')),
    gold_weight     numeric(12, 3) not null default 0,
    karat           integer not null default 21 check (karat in (24, 21, 18, 14)),
    labor_per_gram  numeric(12, 2) not null default 0,
    labor_total     numeric(15, 2) not null default 0,
    total_amount    numeric(15, 2) not null default 0,
    notes           text,
    tx_date         date not null default current_date,
    created_at      timestamptz not null default now()
);

-- 5) بنود فواتير المبيعات
create table if not exists public.mg_invoice_items (
    id                  uuid primary key default gen_random_uuid(),
    transaction_id      uuid not null references public.mg_transactions(id) on delete cascade,
    store_id            uuid not null references public.mg_stores(id) on delete cascade,
    inventory_id        uuid references public.mg_inventory(id) on delete set null,
    item_name           text not null,
    category            text check (category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر')),
    karat               integer not null default 21 check (karat in (24, 21, 18, 14)),
    weight              numeric(12, 3) not null check (weight >= 0),
    gold_price_per_gram numeric(12, 2) not null check (gold_price_per_gram >= 0),
    gold_value          numeric(15, 2) not null default 0,
    labor_per_gram      numeric(12, 2) not null default 0,
    labor_total         numeric(15, 2) not null default 0,
    line_total          numeric(15, 2) not null default 0,
    created_at          timestamptz not null default now()
);

-- فهارس للاستعلام السريع بعزل المحلات
create index if not exists mg_accounts_store_idx on public.mg_accounts (store_id);
create index if not exists mg_accounts_parent_abony_idx on public.mg_accounts (parent_abony_id);
create index if not exists mg_inventory_store_status_idx on public.mg_inventory (store_id, status);
create index if not exists mg_transactions_store_date_idx on public.mg_transactions (store_id, tx_date);
create index if not exists mg_invoice_items_transaction_idx on public.mg_invoice_items (transaction_id);

-- تفعيل الأمان على مستوى الصفوف (RLS)
alter table public.mg_stores enable row level security;
alter table public.mg_accounts enable row level security;
alter table public.mg_inventory enable row level security;
alter table public.mg_transactions enable row level security;
alter table public.mg_invoice_items enable row level security;

-- سياسات المرحلة الأولى: وصول كامل للمفتاح العام حتى يتم تفعيل تسجيل الدخول (Auth) لاحقًا
drop policy if exists "mg_all_access" on public.mg_stores;
create policy "mg_all_access" on public.mg_stores for all to anon, authenticated using (true) with check (true);

drop policy if exists "mg_all_access" on public.mg_accounts;
create policy "mg_all_access" on public.mg_accounts for all to anon, authenticated using (true) with check (true);

drop policy if exists "mg_all_access" on public.mg_inventory;
create policy "mg_all_access" on public.mg_inventory for all to anon, authenticated using (true) with check (true);

drop policy if exists "mg_all_access" on public.mg_transactions;
create policy "mg_all_access" on public.mg_transactions for all to anon, authenticated using (true) with check (true);

drop policy if exists "mg_all_access" on public.mg_invoice_items;
create policy "mg_all_access" on public.mg_invoice_items for all to anon, authenticated using (true) with check (true);

-- المحل الافتراضي الأول (معرف ثابت يستخدمه التطبيق)
insert into public.mg_stores (id, name)
values ('11111111-1111-1111-1111-111111111111', 'المحل الرئيسي')
on conflict (id) do nothing;
