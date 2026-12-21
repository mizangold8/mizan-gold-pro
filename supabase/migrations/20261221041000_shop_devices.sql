-- أجهزة المحل لشاشة ربط الموبايل بالكمبيوتر
create table if not exists public.shop_devices (id uuid primary key default gen_random_uuid(), shop_id uuid not null, name text not null default '', kind text not null default 'pc', user_email text, allowed boolean not null default true, last_seen timestamptz default now(), created_at timestamptz default now());
alter table public.shop_devices enable row level security;
drop policy if exists tenant_sel on public.shop_devices;
create policy tenant_sel on public.shop_devices for select using (shop_id = current_shop_id());
drop policy if exists tenant_ins on public.shop_devices;
create policy tenant_ins on public.shop_devices for insert with check (shop_id = current_shop_id());
drop policy if exists tenant_upd on public.shop_devices;
create policy tenant_upd on public.shop_devices for update using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());
drop policy if exists tenant_del on public.shop_devices;
create policy tenant_del on public.shop_devices for delete using (shop_id = current_shop_id());
