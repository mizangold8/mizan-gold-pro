-- ============================================================
-- ميزان جولد برو — نسب مصنعية المصوغات بالمحل
-- المصنعية تُحفظ الآن كنسبة مئوية من قيمة ذهب القطعة مع حد أدنى للنسبة:
-- عند البيع يمكن تخفيض النسبة أو زيادتها بشرط عدم النزول تحت الحد الأدنى،
-- والنزول عنه يتطلب موافقة صاحب المحل بكلمة مروره (تتحقق منها الواجهة عبر Supabase Auth).
-- الأصناف القديمة بمصنعية مبلغ لكل جرام تبقى بلا نسب (labor_percent فارغ) وتُقرأ كما كانت.
-- ============================================================

alter table public.mg_inventory add column if not exists labor_percent numeric(6, 2);
alter table public.mg_inventory add column if not exists labor_min_percent numeric(6, 2);

alter table public.mg_inventory drop constraint if exists mg_inventory_labor_percent_check;
alter table public.mg_inventory add constraint mg_inventory_labor_percent_check
    check (labor_percent is null or labor_percent >= 0);

alter table public.mg_inventory drop constraint if exists mg_inventory_labor_min_percent_check;
alter table public.mg_inventory add constraint mg_inventory_labor_min_percent_check
    check (labor_min_percent is null or labor_min_percent >= 0);
