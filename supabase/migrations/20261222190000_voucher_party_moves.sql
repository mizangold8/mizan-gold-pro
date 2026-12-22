-- حركات حساب جهة الأبونيه: سداد نقدي / أخذ نقدية / أخذ دهب (كسر) / رد دهب
-- الحساب بُعدين: جرام بالعيار (يتحول لمكافئ 21 عند التسوية) ونقدية بالقروش.
-- التحويل بين البُعدين بسعر يدوي من صاحب المحل وقت الحركة (price_cents_per_gram_21).
create table if not exists public.voucher_party_moves (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null,
  party_id uuid not null,
  party_code text not null default '',
  kind text not null check (kind in ('cash_out','cash_in','gold_take','gold_in')),
  karat integer,
  weight_mils integer,
  weight_21_mils integer,
  cash_cents integer,
  price_cents_per_gram_21 integer,
  conv_grams_21_mils integer not null default 0,
  conv_cash_cents integer not null default 0,
  note text not null default '',
  move_date date not null default current_date,
  voucher_id uuid,
  journal_entry_id uuid,
  created_at timestamptz default now()
);
create index if not exists voucher_party_moves_shop_party_idx on public.voucher_party_moves (shop_id, party_id, created_at);
alter table public.voucher_party_moves enable row level security;
drop policy if exists tenant_sel on public.voucher_party_moves;
create policy tenant_sel on public.voucher_party_moves for select using (shop_id = current_shop_id());
drop policy if exists tenant_ins on public.voucher_party_moves;
create policy tenant_ins on public.voucher_party_moves for insert with check (shop_id = current_shop_id());
drop policy if exists tenant_upd on public.voucher_party_moves;
create policy tenant_upd on public.voucher_party_moves for update using (shop_id = current_shop_id()) with check (shop_id = current_shop_id());
drop policy if exists tenant_del on public.voucher_party_moves;
create policy tenant_del on public.voucher_party_moves for delete using (shop_id = current_shop_id());
