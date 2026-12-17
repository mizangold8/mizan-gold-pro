-- ============================================================
-- ميزان جولد برو — المصوغات بالمحل: سبائك فضة + باركود وصورة الصنف
-- تصنيف «سبائك فضة» جديد في المخزون (عياره 0 لأنه معدن مستقل عن عيارات الذهب)،
-- وحقلا barcode وphoto لحفظ باركود الصنف وصورته المعروضين في تبويبات المجموعات.
-- ============================================================

alter table public.mg_inventory add column if not exists barcode text;
alter table public.mg_inventory add column if not exists photo text;

alter table public.mg_inventory drop constraint if exists mg_inventory_category_check;
alter table public.mg_inventory add constraint mg_inventory_category_check
    check (category in ('السبائك', 'الجنيهات', 'المشغولات الذهبية', 'الذهب الكسر', 'سبائك فضة'));

alter table public.mg_inventory drop constraint if exists mg_inventory_karat_check;
alter table public.mg_inventory add constraint mg_inventory_karat_check
    check (karat in (0, 24, 21, 18, 14));

create index if not exists mg_inventory_barcode_idx on public.mg_inventory (store_id, barcode);
