-- هرمية حسابات الدخول في ميزان جولد برو:
-- مالك البرنامج (program_owner) ينشئ أصحاب المحلات (shop_owner) ويحدد عدد الموظفين المسموح لكل محل (mg_stores.max_users).
-- صاحب المحل ينشئ موظفين (employee) لمحله فقط وفي حدود الكوتا. الموظف لا ينشئ أي حساب.
-- الإنشاء الفعلي للحسابات يتم من بوابة السيرفر create-account (Edge Function) بمفتاح service_role، وليس من المتصفح.
alter table public.mg_stores add column if not exists max_users integer not null default 5 check (max_users >= 0);

create table if not exists public.mg_profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    email text not null unique,
    role text not null check (role in ('program_owner', 'shop_owner', 'employee')),
    store_id uuid references public.mg_stores(id) on delete set null,
    created_by uuid references auth.users(id) on delete set null,
    created_at timestamptz not null default now(),
    check ((role = 'program_owner' and store_id is null) or (role in ('shop_owner', 'employee') and store_id is not null))
);

create index if not exists mg_profiles_store_role_idx on public.mg_profiles (store_id, role);

alter table public.mg_profiles enable row level security;

create or replace function public.mg_my_profile()
returns table (role text, store_id uuid)
language sql
security definer
set search_path = public
as $$ select role, store_id from public.mg_profiles where id = auth.uid() $$;

revoke all on function public.mg_my_profile() from public;
grant execute on function public.mg_my_profile() to authenticated;

drop policy if exists mg_profiles_select_own on public.mg_profiles;
create policy mg_profiles_select_own on public.mg_profiles
for select to authenticated
using (auth.uid() = id);

drop policy if exists mg_profiles_select_program_owner on public.mg_profiles;
create policy mg_profiles_select_program_owner on public.mg_profiles
for select to authenticated
using (exists (select 1 from public.mg_my_profile() me where me.role = 'program_owner'));

drop policy if exists mg_profiles_select_store on public.mg_profiles;
create policy mg_profiles_select_store on public.mg_profiles
for select to authenticated
using (exists (select 1 from public.mg_my_profile() me where me.store_id is not null and me.store_id = mg_profiles.store_id));

grant select on public.mg_profiles to authenticated;
revoke insert, update, delete on public.mg_profiles from anon, authenticated;
