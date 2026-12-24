-- ============================================================================
-- حماية مزامنة التصنيفات (شجرة الأصناف) — عمود نسخة + منع السباق
-- ----------------------------------------------------------------------------
-- المشكلة: شجرة الأصناف محفوظة في shops.item_tree، والجهاز كان بيكتب النسخة
-- الكاملة عنده (last-write-wins). جهازين بيعدّلوا في نفس الوقت = تعديل جهاز
-- بيتمسح بصمت. الحل: عمود نسخة بيتزود تلقائيًا مع أي تغيير، ودالة حفظ بتقارن
-- النسخة اللي الجهاز قراها بالنسخة الحالية — لو اتغيرت بترفض وتقول للجهاز يحدّث.
-- ============================================================================
begin;

alter table public.shops
  add column if not exists item_tree_version bigint not null default 1;

create or replace function public.shops_tree_version_bump()
returns trigger language plpgsql as $$
begin
  if (new.item_tree is distinct from old.item_tree) or (new.making_rules is distinct from old.making_rules) then
    new.item_tree_version := coalesce(old.item_tree_version, 1) + 1;
  end if;
  return new;
end $$;

drop trigger if exists trg_shops_tree_version on public.shops;
create trigger trg_shops_tree_version
  before update on public.shops
  for each row execute function public.shops_tree_version_bump();

create or replace function public.save_item_tree(
  p_shop     uuid,
  p_tree     jsonb,
  p_rules    jsonb,
  p_expected bigint
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_cur  bigint;
  v_new  bigint;
  v_tree jsonb;
begin
  /* المحل بيتحدد من الجلسة، وأي محاولة تكتب على محل تاني بترفض — نفس قاعدة post_entry */
  v_shop := public.current_shop_id();
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_shop is not null and p_shop <> v_shop then
    raise exception 'المحل المطلوب مش محل الجلسة الحالية.';
  end if;

  select item_tree_version into v_cur from public.shops where id = v_shop for update;
  if v_cur is null then raise exception 'المحل مش موجود.'; end if;

  if p_expected is not null and p_expected <> v_cur then
    raise exception 'التصنيفات اتعدّلت من جهاز تاني (النسخة عندك % والنسخة الحالية %) — حدّث الشجرة الأول وبعدين احفظ.',
      p_expected, v_cur using errcode = 'P0001';
  end if;

  update public.shops
     set item_tree = coalesce(p_tree, item_tree),
         making_rules = coalesce(p_rules, making_rules)
   where id = v_shop
   returning item_tree_version, item_tree into v_new, v_tree;

  return jsonb_build_object('version', v_new, 'tree_len', coalesce(jsonb_array_length(v_tree),0));
end $$;

commit;
