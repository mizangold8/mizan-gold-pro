-- v120: صلاحيات الموظفين + مواعيد الحساب + صلاحيات الجهاز
alter table public.profiles add column if not exists access_mode text not null default 'always';
alter table public.profiles add column if not exists access_from time;
alter table public.profiles add column if not exists access_to time;
alter table public.profiles drop constraint if exists profiles_access_mode_chk;
alter table public.profiles add constraint profiles_access_mode_chk check (access_mode in ('always','window'));

-- هل الحساب مفتوح دلوقتي؟ (بتوقيت القاهرة)
create or replace function public.__access_open(p_mode text, p_from time, p_to time) returns boolean
language sql stable as $fn$
  select case
    when p_mode is distinct from 'window' then true
    when p_from is null or p_to is null then true
    when p_from <= p_to then ((now() at time zone 'Africa/Cairo')::time >= p_from and (now() at time zone 'Africa/Cairo')::time <= p_to)
    else ((now() at time zone 'Africa/Cairo')::time >= p_from or (now() at time zone 'Africa/Cairo')::time <= p_to)
  end
$fn$;

-- كل قواعد القراءة والكتابة بتمر من هنا: حساب موقوف أو خارج موعاده = مفيش محل = مفيش بيانات
create or replace function public.current_shop_id() returns uuid
language sql stable security definer set search_path to 'public' as $fn$
  select coalesce(
    (select p.shop_id from public.profiles p
      where p.id = auth.uid() and p.is_active is not false
        and public.__access_open(p.access_mode, p.access_from, p.access_to)),
    (select p.shop_id from public.profiles p
      where p.username = (select u.raw_user_meta_data->>'username' from auth.users u where u.id = auth.uid())
        and p.is_active is not false
        and public.__access_open(p.access_mode, p.access_from, p.access_to)),
    (select mm.shop_id from public.shop_members mm
      join public.profiles p2 on p2.id = mm.user_id and p2.is_active is not false
        and public.__access_open(p2.access_mode, p2.access_from, p2.access_to)
      where mm.user_id = auth.uid() limit 1))
$fn$;

-- صاحب المحل بيحدد موعد حساب الموظف
create or replace function public.owner_set_access(p_user uuid, p_mode text, p_from text, p_to text) returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare v_shop uuid;
begin
  v_shop := current_shop_id();
  if v_shop is null then raise exception 'no_shop'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and role in ('shop_owner','system_admin')) then
    raise exception 'not_owner';
  end if;
  update public.profiles set
    access_mode = case when p_mode = 'window' then 'window' else 'always' end,
    access_from = case when p_mode = 'window' then nullif(p_from, '')::time else null end,
    access_to = case when p_mode = 'window' then nullif(p_to, '')::time else null end
  where id = p_user and shop_id = v_shop;
  return json_build_object('ok', true);
end $fn$;
grant execute on function public.owner_set_access(uuid, text, text, text) to authenticated;

-- صلاحيات الجهاز: بتتقص على صلاحيات الموظف نفسه (الجهاز يقلل مش يزود)
alter table public.shop_devices add column if not exists permissions jsonb;
create or replace function public.device_set_permissions(p_id uuid, p_perms jsonb) returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare d public.shop_devices; v_shop uuid; v_emp jsonb; v_out jsonb := '{}'::jsonb; k text;
begin
  v_shop := current_shop_id();
  if v_shop is null then raise exception 'no_shop'; end if;
  select * into d from public.shop_devices where id = p_id and shop_id = v_shop;
  if d.id is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  select coalesce(permissions, '{}'::jsonb) into v_emp from public.profiles where id = d.auth_uid;
  for k in select jsonb_object_keys(coalesce(p_perms, '{}'::jsonb)) loop
    if coalesce(v_emp->>k, 'false') = 'true' then
      v_out := v_out || jsonb_build_object(k, (p_perms->>k)::boolean);
    end if;
  end loop;
  update public.shop_devices set permissions = v_out where id = d.id;
  return json_build_object('ok', true, 'permissions', v_out);
end $fn$;
grant execute on function public.device_set_permissions(uuid, jsonb) to authenticated;

-- حالة الجهاز بترجّع كمان صلاحياته وحالة موعد الحساب
create or replace function public.device_status(p_key text) returns json
language plpgsql security definer set search_path to 'public' as $fn$
declare d public.shop_devices; s public.shops; pr public.profiles; v_open boolean;
begin
  select * into d from public.shop_devices where device_key = p_key limit 1;
  if d.id is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  update public.shop_devices set last_seen = now() where id = d.id;
  select * into s from public.shops where id = d.shop_id;
  select * into pr from public.profiles where id = d.auth_uid;
  v_open := coalesce(public.__access_open(pr.access_mode, pr.access_from, pr.access_to), true);
  return json_build_object('ok', true,
    'status', case when d.allowed then 'allowed' when d.status = 'pending' then 'pending' else 'blocked' end,
    'shop_id', d.shop_id, 'shop_name', s.name, 'subscription_end', s.subscription_end,
    'device_name', d.name, 'employee', pr.full_name, 'access_open', v_open,
    'permissions', coalesce(d.permissions, '{}'::jsonb));
end $fn$;
