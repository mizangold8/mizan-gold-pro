-- ٢٨٦: علامة X على حركة في كشف حساب الأبونيه — حذف الحركة بقيدها بباسورد صاحب المحل + أثر في السجل
-- ----------------------------------------------------------------------------
-- ١) جدول audit_log: كل حذف بيتسجل بمين ومتى وليه، ونسخة كاملة من اللي اتحذف (حركة/قيد/سطور/دفعة).
-- ٢) ربط دفعة الخزينة بالحركة (payment_id) عشان الحذف يشيل الدفعة مع الحركة.
-- ٣) party_move_atomic بقت بتحفظ payment_id مع الحركة (نفس الحماية والمنطق، مفيش تغيير تاني).
-- ٤) delete_party_move_atomic: باسورد صاحب المحل إجباري، الحركة والقيد ودفعتها في معاملة واحدة،
--    والأثر بيتكتب في audit_log قبل الحذف.

begin;

create table if not exists public.audit_log (
  id         uuid primary key default gen_random_uuid(),
  shop_id    uuid not null,
  at         timestamptz not null default now(),
  actor      uuid,
  action     text not null,
  table_name text,
  row_id     uuid,
  reason     text,
  details    jsonb
);
create index if not exists audit_log_shop_at_idx on public.audit_log (shop_id, at desc);
alter table public.audit_log enable row level security;
drop policy if exists audit_log_read on public.audit_log;
create policy audit_log_read on public.audit_log for select
  using (shop_id = public.current_shop_id());
revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;

alter table public.voucher_party_moves add column if not exists payment_id uuid;

-- ربط دفعات الخزينة القديمة بحركاتها — بس لما المطابقة تكون وحيدة (نفس المحل والمبلغ وفي نفس الثانية)
update public.voucher_party_moves m
set payment_id = c.pid
from (
  select m2.id as mid, (array_agg(p.id))[1] as pid
  from public.voucher_party_moves m2
  join public.payments p
    on p.shop_id = m2.shop_id
   and p.amount = (case when m2.kind = 'cash_out' then -1 else 1 end) * coalesce(m2.cash_cents, 0) / 100.0
   and p.paid_at between m2.created_at - interval '3 seconds' and m2.created_at + interval '3 seconds'
  where m2.payment_id is null
    and m2.kind in ('cash_out', 'cash_in')
    and coalesce(m2.cash_cents, 0) > 0
  group by m2.id
  having count(*) = 1
) c
where m.id = c.mid;

CREATE OR REPLACE FUNCTION public.party_move_atomic(p_shop uuid, p_moves jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_shop uuid;
  v_m    jsonb;
  v_id   uuid;
  v_je   uuid;
  v_pay  uuid;
  v_ids  uuid[] := '{}';
  v_jes  uuid[] := '{}';
begin
  v_shop := public.current_shop_id();
  if p_shop is not null and p_shop <> v_shop then
    raise exception 'المحل المطلوب مش محل الجلسة الحالية.';
  end if;
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_moves is null or jsonb_array_length(p_moves) = 0 then raise exception 'مفيش حركات للحفظ.'; end if;

  for v_m in select * from jsonb_array_elements(p_moves) loop
    insert into public.voucher_party_moves (
      shop_id, party_id, party_code, kind, karat, weight_mils, weight_21_mils,
      cash_cents, price_cents_per_gram_21, conv_grams_21_mils, conv_cash_cents, note, move_date
    ) values (
      v_shop,
      (v_m->'row'->>'party_id')::uuid,
      nullif(v_m->'row'->>'party_code',''),
      v_m->'row'->>'kind',
      nullif(v_m->'row'->>'karat','')::int,
      nullif(v_m->'row'->>'weight_mils','')::numeric,
      nullif(v_m->'row'->>'weight_21_mils','')::numeric,
      nullif(v_m->'row'->>'cash_cents','')::numeric,
      nullif(v_m->'row'->>'price_cents_per_gram_21','')::numeric,
      coalesce((v_m->'row'->>'conv_grams_21_mils')::numeric, 0),
      coalesce((v_m->'row'->>'conv_cash_cents')::numeric, 0),
      nullif(v_m->'row'->>'note',''),
      coalesce(nullif(v_m->'row'->>'move_date','')::date, current_date)
    ) returning id into v_id;

    if v_m->'payment' is not null and (v_m->'payment'->>'treasury_id') is not null then
      insert into public.payments (shop_id, treasury_id, method, amount, note)
        values (v_shop, (v_m->'payment'->>'treasury_id')::uuid,
                coalesce(nullif(v_m->'payment'->>'method',''), 'cash'),
                (v_m->'payment'->>'amount')::numeric,
                nullif(v_m->'payment'->>'note',''))
        returning id into v_pay;
    end if;

    v_je := public.post_entry(
      coalesce(nullif(v_m->'je'->>'date','')::date, current_date),
      'party_move', v_id,
      coalesce(v_m->'je'->>'memo', 'حركة جهة'),
      v_m->'je'->'lines'
    );
    update public.voucher_party_moves set journal_entry_id = v_je, payment_id = v_pay where id = v_id;
    v_pay := null;

    v_ids := v_ids || v_id;
    v_jes := v_jes || v_je;
  end loop;

  return jsonb_build_object('move_ids', to_jsonb(v_ids), 'entry_ids', to_jsonb(v_jes), 'count', coalesce(array_length(v_ids,1),0));
end $function$;

create or replace function public.delete_party_move_atomic(
  p_move     uuid,
  p_password text,
  p_reason   text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop  uuid;
  v_mv    public.voucher_party_moves;
  v_entry jsonb;
  v_lines jsonb;
  v_pay   jsonb;
begin
  v_shop := public.current_shop_id();
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_password is null or p_password = '' then
    raise exception 'الحذف محتاج باسورد صاحب المحل.';
  end if;
  if not public.verify_shop_owner_password(p_password) then
    raise exception 'الباسورد ده مش باسورد صاحب المحل — ما اتحذفش حاجة.';
  end if;

  select * into v_mv from public.voucher_party_moves
   where id = p_move and shop_id = v_shop
   for update;
  if not found then
    raise exception 'الحركة دي مش موجودة في المحل ده.';
  end if;
  if v_mv.voucher_id is not null then
    raise exception 'الحركة دي جاية من سند أبونيه — تتلغي من السند نفسه، مش من الكشف.';
  end if;

  if v_mv.journal_entry_id is not null then
    select to_jsonb(e) into v_entry from public.journal_entries e where e.id = v_mv.journal_entry_id;
    select coalesce(jsonb_agg(to_jsonb(l)), '[]'::jsonb) into v_lines
      from public.journal_lines l where l.entry_id = v_mv.journal_entry_id;
  end if;
  if v_mv.payment_id is not null then
    select to_jsonb(p) into v_pay from public.payments p where p.id = v_mv.payment_id;
  end if;

  -- الأثر الأول، وبعدين الحذف — كله في معاملة واحدة
  insert into public.audit_log (shop_id, actor, action, table_name, row_id, reason, details)
  values (v_shop, auth.uid(), 'delete_party_move', 'voucher_party_moves', p_move,
          nullif(p_reason, ''),
          jsonb_build_object('move', to_jsonb(v_mv), 'entry', v_entry, 'lines', v_lines, 'payment', v_pay));

  if v_mv.payment_id is not null then
    delete from public.payments where id = v_mv.payment_id and shop_id = v_shop;
  end if;
  if v_mv.journal_entry_id is not null then
    delete from public.journal_lines where entry_id = v_mv.journal_entry_id;
    delete from public.journal_entries where id = v_mv.journal_entry_id and shop_id = v_shop;
  end if;
  delete from public.voucher_party_moves where id = p_move and shop_id = v_shop;

  return jsonb_build_object('ok', true, 'move', p_move,
                            'entry', v_mv.journal_entry_id, 'payment', v_mv.payment_id);
end $$;

comment on function public.delete_party_move_atomic(uuid, text, text) is
  'حذف حركة جهة أبونيه بقيدها ودفعتها في معاملة واحدة — بباسورد صاحب المحل، والأثر في audit_log.';

grant execute on function public.delete_party_move_atomic(uuid, text, text) to authenticated;

commit;
