-- سياسة حذف لأسعار الذهب/الفضة: زرار الحذف في سجل الأسعار بيحذف السطر فعلاً
drop policy if exists tenant_del on public.gold_prices;
create policy tenant_del on public.gold_prices for delete using (shop_id = current_shop_id());
