-- v118: ربط الموبايل بالكمبيوتر بكود ٦ أرقام
-- الجهاز بيتسجل «منتظر السماح»، صاحب المحل بيسمح له من شاشة الأجهزة، وبعدها الجهاز بيقرا نفس المحل والترخيص.
alter table public.shop_devices add column if not exists status text not null default 'allowed';
alter table public.shop_devices add column if not exists code text;
alter table public.shop_devices add column if not exists code_expires_at timestamptz;
alter table public.shop_devices add column if not exists auth_uid uuid;
alter table public.shop_devices add column if not exists device_key text;
alter table public.shop_devices add column if not exists approved_at timestamptz;
create index if not exists shop_devices_code_idx on public.shop_devices(code);
create index if not exists shop_devices_key_idx on public.shop_devices(device_key);
create index if not exists shop_devices_uid_idx on public.shop_devices(auth_uid);
alter table public.shop_devices drop constraint if exists shop_devices_status_chk;
alter table public.shop_devices add constraint shop_devices_status_chk check (status in ('pending','allowed','blocked'));

-- ١) الكمبيوتر بيولّد كود قصير صالح ١٠ دقايق
create or replace function public.device_code_new() returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare v_shop uuid; v_code text; i int := 0; v_id uuid; v_exp timestamptz;
begin
  v_shop := current_shop_id();
  if v_shop is null then raise exception 'no_shop'; end if;
  delete from public.shop_devices where shop_id = v_shop and status = 'pending' and auth_uid is null and (code_expires_at is null or code_expires_at < now());
  loop
    i := i + 1;
    v_code := lpad((floor(random()*900000)+100000)::int::text, 6, '0');
    exit when not exists (select 1 from public.shop_devices where code = v_code and status = 'pending' and code_expires_at > now());
    if i > 25 then raise exception 'code_gen_failed'; end if;
  end loop;
  v_exp := now() + interval '10 minutes';
  insert into public.shop_devices(shop_id, name, kind, allowed, status, code, code_expires_at)
  values (v_shop, '', 'phone', false, 'pending', v_code, v_exp) returning id into v_id;
  return json_build_object('ok', true, 'code', v_code, 'id', v_id, 'expires_at', v_exp);
end $fn$;
grant execute on function public.device_code_new() to authenticated;

-- ٢) الموبايل بيدخل الكود بعد الدخول المجهول
create or replace function public.device_claim(p_code text, p_name text default '') returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare d public.shop_devices; v_key text; v_shop_name text;
begin
  if auth.uid() is null then raise exception 'no_session'; end if;
  select * into d from public.shop_devices
   where code = btrim(p_code) and status = 'pending' and auth_uid is null
     and code_expires_at is not null and code_expires_at > now()
   order by created_at desc limit 1;
  if d.id is null then return json_build_object('ok', false, 'error', 'code_invalid'); end if;
  v_key := replace(gen_random_uuid()::text, '-', '');
  update public.shop_devices set auth_uid = auth.uid(), device_key = v_key,
     name = coalesce(nullif(btrim(p_name), ''), name), last_seen = now() where id = d.id;
  select name into v_shop_name from public.shops where id = d.shop_id;
  return json_build_object('ok', true, 'device_key', v_key, 'device_id', d.id, 'shop_name', v_shop_name);
end $fn$;
grant execute on function public.device_claim(text, text) to anon, authenticated;

-- ٣) الموبايل بيسأل عن حالته (منتظر / مسموح / ممنوع) وعن الترخيص
create or replace function public.device_status(p_key text) returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare d public.shop_devices; s public.shops;
begin
  select * into d from public.shop_devices where device_key = p_key limit 1;
  if d.id is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  update public.shop_devices set last_seen = now() where id = d.id;
  select * into s from public.shops where id = d.shop_id;
  return json_build_object('ok', true,
    'status', case when d.allowed then 'allowed' when d.status = 'pending' then 'pending' else 'blocked' end,
    'shop_id', d.shop_id, 'shop_name', s.name,
    'subscription_end', s.subscription_end, 'device_name', d.name);
end $fn$;
grant execute on function public.device_status(text) to anon, authenticated;

-- ٤) صاحب المحل بيسمح أو بيمنع من شاشة الأجهزة
create or replace function public.device_set_allowed(p_id uuid, p_allowed boolean) returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare d public.shop_devices; v_shop uuid;
begin
  v_shop := current_shop_id();
  if v_shop is null then raise exception 'no_shop'; end if;
  select * into d from public.shop_devices where id = p_id and shop_id = v_shop;
  if d.id is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  if p_allowed and d.auth_uid is null then return json_build_object('ok', false, 'error', 'no_device'); end if;
  update public.shop_devices set allowed = p_allowed,
    status = case when p_allowed then 'allowed' else 'blocked' end,
    approved_at = case when p_allowed then now() else approved_at end
   where id = d.id;
  if d.auth_uid is not null then
    if p_allowed then
      insert into public.profiles(id, shop_id, full_name, role, is_active)
      values (d.auth_uid, d.shop_id, coalesce(nullif(d.name, ''), 'جهاز'), 'cashier', true)
      on conflict (id) do update set shop_id = excluded.shop_id, full_name = excluded.full_name, is_active = true;
    else
      update public.profiles set is_active = false where id = d.auth_uid;
    end if;
  end if;
  return json_build_object('ok', true, 'allowed', p_allowed);
end $fn$;
grant execute on function public.device_set_allowed(uuid, boolean) to authenticated;

-- الأجهزة القديمة اللي اتقفلت بالمنع القديم (allowed=false) تبقى blocked
update public.shop_devices set status = 'blocked' where allowed = false and status = 'allowed';
