-- ============================================================
-- ميزان جولد برو — عُهد التجار وتسوياتهم + فضة بنقاواتها وكسرها
-- القطع المتحركة بين المحلات المجاورة عُهد باسم التاجر في صفحته،
-- لا تدخل مخزون المحل: جدول مستقل ببيان القطعة الأصلي الثابت،
-- وجدول تسويات بالمقاصة بين الاتجاهين وسداد جزئي وكلي، وبنود لكل قطعة.
-- الفضة: سبائك بنقاوة 999 (الخالصة التجارية) و958 و925 (إسترليني) و900 (عملات)،
-- وتصنيف «كسر فضة» في المخزون لأثر التسويات المخزوني (استلامًا وصرفًا).
-- ============================================================

alter table public.mg_inventory drop constraint if exists mg_inventory_category_check;
alter table public.mg_inventory add constraint mg_inventory_category_check
    check (category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر', 'سبائك فضة', 'كسر فضة'));

alter table public.mg_inventory drop constraint if exists mg_inventory_karat_check;
alter table public.mg_inventory add constraint mg_inventory_karat_check
    check (karat in (0, 24, 21, 18, 14, 900, 925, 958, 999));

alter table public.mg_transactions drop constraint if exists mg_transactions_gold_category_check;
alter table public.mg_transactions add constraint mg_transactions_gold_category_check
    check (gold_category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر', 'سبائك فضة', 'كسر فضة'));

-- 1) التسويات (رأس الجلسة الواحدة بالمقاصة بين الاتجاهين، ذهبًا وفضة)
create table if not exists public.mg_trader_settlements (
    id                  uuid primary key default gen_random_uuid(),
    store_id            uuid not null references public.mg_stores(id) on delete cascade,
    trader_account_id   uuid not null references public.mg_accounts(id) on delete restrict,
    settlement_date     date not null default current_date,
    gold_net_mg         numeric(20, 0) not null default 0,
    gold_wage_net       numeric(15, 2) not null default 0,
    gold_net_value      numeric(15, 2) not null default 0,
    gold_payer          text not null default 'none' check (gold_payer in ('trader', 'me', 'none')),
    gold_scrap21_mg     numeric(20, 0) not null default 0 check (gold_scrap21_mg >= 0),
    gold_scrap18_mg     numeric(20, 0) not null default 0 check (gold_scrap18_mg >= 0),
    gold_cash           numeric(15, 2) not null default 0 check (gold_cash >= 0),
    gold_payments_value numeric(15, 2) not null default 0 check (gold_payments_value >= 0),
    silver_net999_mg    numeric(20, 0) not null default 0,
    silver_wage_net     numeric(15, 2) not null default 0,
    silver_net_value    numeric(15, 2) not null default 0,
    silver_payer        text not null default 'none' check (silver_payer in ('trader', 'me', 'none')),
    silver_scrap_mg     numeric(20, 0) not null default 0 check (silver_scrap_mg >= 0),
    silver_scrap_purity integer not null default 925 check (silver_scrap_purity in (900, 925, 958, 999)),
    silver_cash         numeric(15, 2) not null default 0 check (silver_cash >= 0),
    silver_payments_value numeric(15, 2) not null default 0 check (silver_payments_value >= 0),
    created_at          timestamptz not null default now()
);

-- 2) عُهد القطع بين المحلات (البيان الأصلي ثابت، والمسدد تراكمي بالمليجرام والقروش)
create table if not exists public.mg_trader_pieces (
    id                        uuid primary key default gen_random_uuid(),
    store_id                  uuid not null references public.mg_stores(id) on delete cascade,
    trader_account_id         uuid not null references public.mg_accounts(id) on delete restrict,
    direction                 text not null check (direction in ('given', 'taken')),
    inventory_id              uuid references public.mg_inventory(id) on delete set null,
    name                      text not null,
    category                  text not null check (category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر', 'سبائك فضة', 'كسر فضة')),
    metal                     text not null default 'ذهب' check (metal in ('ذهب', 'فضة')),
    karat                     integer not null check (karat in (0, 14, 18, 21, 24, 900, 925, 958, 999)),
    weight                    numeric(12, 3) not null check (weight > 0),
    barcode                   text,
    wage_amount               numeric(15, 2) check (wage_amount is null or wage_amount >= 0),
    settled_gold_equiv21_mg   numeric(20, 0) not null default 0 check (settled_gold_equiv21_mg >= 0),
    settled_silver_equiv999_mg numeric(20, 0) not null default 0 check (settled_silver_equiv999_mg >= 0),
    settled_wage_amount       numeric(15, 2) not null default 0 check (settled_wage_amount >= 0),
    price21_buy               numeric(12, 2) check (price21_buy is null or price21_buy >= 0),
    silver_price999_buy       numeric(12, 2) check (silver_price999_buy is null or silver_price999_buy >= 0),
    price_date                date,
    source_invoice_id         uuid references public.mg_transactions(id) on delete set null,
    settlement_id             uuid references public.mg_trader_settlements(id) on delete restrict,
    last_settlement_id        uuid references public.mg_trader_settlements(id) on delete set null,
    created_at                timestamptz not null default now(),
    updated_at                timestamptz not null default now()
);

-- 3) بنود التسوية لكل قطعة مشاركة (الجزء المسدد في هذه الجلسة فقط)
create table if not exists public.mg_trader_settlement_lines (
    id                uuid primary key default gen_random_uuid(),
    settlement_id     uuid not null references public.mg_trader_settlements(id) on delete cascade,
    piece_id          uuid not null references public.mg_trader_pieces(id) on delete restrict,
    metal             text not null check (metal in ('ذهب', 'فضة')),
    settle_equiv_mg   numeric(20, 0) not null default 0 check (settle_equiv_mg >= 0),
    price_piastres    numeric(20, 0) not null default 0 check (price_piastres >= 0),
    grams_value       numeric(15, 2) not null default 0 check (grams_value >= 0),
    wage_total        numeric(15, 2) not null check (wage_total >= 0),
    wage_settled_now  numeric(15, 2) not null check (wage_settled_now >= 0),
    created_at        timestamptz not null default now()
);

create index if not exists mg_trader_settlements_store_idx on public.mg_trader_settlements (store_id, trader_account_id, settlement_date);
create index if not exists mg_trader_pieces_store_idx on public.mg_trader_pieces (store_id, trader_account_id, settlement_id);
create index if not exists mg_trader_lines_settlement_idx on public.mg_trader_settlement_lines (settlement_id);

alter table public.mg_trader_settlements enable row level security;
alter table public.mg_trader_pieces enable row level security;
alter table public.mg_trader_settlement_lines enable row level security;

drop policy if exists "mg_all_access" on public.mg_trader_settlements;
create policy "mg_all_access" on public.mg_trader_settlements for all to anon, authenticated using (true) with check (true);
drop policy if exists "mg_all_access" on public.mg_trader_pieces;
create policy "mg_all_access" on public.mg_trader_pieces for all to anon, authenticated using (true) with check (true);
drop policy if exists "mg_all_access" on public.mg_trader_settlement_lines;
create policy "mg_all_access" on public.mg_trader_settlement_lines for all to anon, authenticated using (true) with check (true);
