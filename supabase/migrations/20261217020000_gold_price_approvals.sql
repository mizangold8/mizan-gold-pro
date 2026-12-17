-- ============================================================
-- ميزان جولد برو — جدول اعتمادات لوحة أسعار الذهب
-- كل اعتماد = سطر واحد بلقطة كاملة لأسعار العيارات الأربعة (شراء/بيع/مصدر)
-- مع اسم الحساب الذي اعتمد السعر ووقت الاعتماد، لعرض سطر الاعتماد أسفل الجدول
-- وتوحيد السعر المعتمد بين كل الأجهزة (الفاتورة تستخدم سعر بيع العيار والشراء التلقائي سعر الشراء).
-- الفلوس كنصوص جنيه بخانتين عشريتين داخل JSONB بعد تطبيعها بقروش صحيحة في التطبيق.
-- ============================================================

create table if not exists public.mg_gold_price_approvals (
    id          uuid primary key default gen_random_uuid(),
    store_id    uuid not null references public.mg_stores(id) on delete cascade,
    prices      jsonb not null,
    approved_by text not null default 'غير مسجل',
    approved_at timestamptz not null default now(),
    created_at  timestamptz not null default now()
);

create index if not exists mg_gold_price_approvals_store_idx
    on public.mg_gold_price_approvals (store_id, approved_at desc);

alter table public.mg_gold_price_approvals enable row level security;

drop policy if exists "mg_all_access" on public.mg_gold_price_approvals;
create policy "mg_all_access" on public.mg_gold_price_approvals for all to anon, authenticated using (true) with check (true);
