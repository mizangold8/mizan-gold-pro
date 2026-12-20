create or replace function public.reset_shop_complete(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_shop uuid;
  v_treasury uuid;
  v_parent uuid;
  v_table text;
  v_deleted integer := 0;
  v_invoices uuid[];
  v_entries uuid[];
  v_openings uuid[];
begin
  if p_password is null or btrim(p_password) = '' then
    raise exception 'password_required';
  end if;

  if not public.verify_shop_owner_password(p_password) then
    raise exception 'wrong_password';
  end if;

  select p.shop_id into v_shop
  from public.profiles p
  where p.id = auth.uid();

  if v_shop is null then
    raise exception 'shop_not_found';
  end if;

  select coalesce(array_agg(id), array[]::uuid[])
  into v_invoices
  from public.invoices
  where shop_id = v_shop;

  select coalesce(array_agg(id), array[]::uuid[])
  into v_entries
  from public.journal_entries
  where shop_id = v_shop;

  select coalesce(array_agg(id), array[]::uuid[])
  into v_openings
  from public.opening_stock
  where shop_id = v_shop;

  if coalesce(cardinality(v_invoices), 0) > 0 then
    delete from public.invoice_lines where invoice_id = any(v_invoices);
  end if;
  if coalesce(cardinality(v_entries), 0) > 0 then
    delete from public.journal_lines where entry_id = any(v_entries);
  end if;
  if coalesce(cardinality(v_openings), 0) > 0 then
    delete from public.opening_stock_lines where opening_id = any(v_openings);
  end if;

  for v_table in
    select distinct c.table_name
    from information_schema.columns c
    where c.table_schema = 'public'
      and c.column_name = 'shop_id'
      and c.table_name not in ('shops', 'profiles')
    order by case c.table_name
      when 'accounts' then 1
      when 'treasuries' then 2
      else 3
    end, c.table_name
  loop
    execute format('delete from public.%I where shop_id = $1', v_table) using v_shop;
  end loop;

  update public.shops
  set scrap_discount = null,
      gold_gain_enabled = false,
      theme = 'light',
      activity = 'both'
  where id = v_shop;

  insert into public.treasuries(shop_id, name, kind, payment_method, balance, use_in_sales)
  values (v_shop, 'الخزينة الرئيسية', 'cash', 'cash', 0, true)
  returning id into v_treasury;

  begin
    perform public.seed_chart(v_shop);
  exception when undefined_function then
    null;
  end;

  select id into v_parent
  from public.accounts
  where shop_id = v_shop and code = '1010'
  limit 1;

  insert into public.accounts(
    shop_id, code, name, type, parent_id, is_postable, role, treasury_id
  )
  values (
    v_shop, '1010-1', 'الخزينة الرئيسية',
    'asset', v_parent, true, 'cash', v_treasury
  )
  on conflict do nothing;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.reset_shop_complete(text) from public;
grant execute on function public.reset_shop_complete(text) to authenticated;
