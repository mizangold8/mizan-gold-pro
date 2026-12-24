-- ٢٨٢: مسارات الكتابة المالية بقت معاملة واحدة على السيرفر
-- الشراء / رد المرتجع / التحصيل / البيع + حارس المخزون v2

-- ============================================================================
-- ٢٨١ — قفل المشتريات: الأصناف + قيد الشراء + حركة التاجر في معاملة واحدة
-- ----------------------------------------------------------------------------
-- قبل كده: purchSave كانت بتضيف الأصناف، بعدها ترحّل القيد، ولو القيد فشل بتحذف
-- الأصناف (تعويض). أي قطع للشبكة أو قفل للمتصفح بين الخطوتين كان بيسيب أصناف
-- في المخزن من غير قيد — وده بالظبط سبب فرق عيار ١٨ في محل عادل (١٠ جم).
-- الدالة دي بتعمل كل حاجة في معاملة واحدة: يا كله يا مفيش.
-- آمنة للتشغيل أكتر من مرة (create or replace).
-- ============================================================================
begin;

create or replace function public.purchase_atomic(
  p_purchase jsonb,
  p_items    jsonb,
  p_je_lines jsonb,
  p_trader   jsonb default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_ids  uuid[] := '{}';
  v_id   uuid;
  v_je   uuid;
  v_item jsonb;
begin
  v_shop := coalesce(nullif(p_purchase->>'shop_id','')::uuid, public.current_shop_id());
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'مفيش أصناف في الشراء.'; end if;
  if p_je_lines is null or jsonb_array_length(p_je_lines) = 0 then raise exception 'قيد الشراء فاضي — مفيش سعر شراء معتمد للعيار.'; end if;

  -- الحارس مسموح له جوه المعاملة دي بس
  perform set_config('app.item_guard_ok', '1', true);

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.inventory_items (
      shop_id, name, karat, metal, weight_g, pieces, status, making_per_g, min_making_per_g,
      wage_per_g, wages_paid, diamonds_value, barcode, entry_date, note, buy_price_at_entry
    ) values (
      v_shop,
      coalesce(nullif(v_item->>'name',''), 'قطعة'),
      nullif(v_item->>'karat','')::int,
      coalesce(nullif(v_item->>'metal',''), 'gold'),
      (v_item->>'weight_g')::numeric,
      coalesce((v_item->>'pieces')::int, 1),
      coalesce(nullif(v_item->>'status',''), 'available'),
      coalesce((v_item->>'making_per_g')::numeric, 0),
      coalesce((v_item->>'min_making_per_g')::numeric, 0),
      coalesce((v_item->>'wage_per_g')::numeric, 0),
      coalesce((v_item->>'wages_paid')::numeric, 0),
      coalesce((v_item->>'diamonds_value')::numeric, 0),
      nullif(v_item->>'barcode',''),
      coalesce(nullif(v_item->>'entry_date','')::date, current_date),
      nullif(v_item->>'note',''),
      nullif(v_item->>'buy_price_at_entry','')::numeric
    ) returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;

  v_je := public.post_entry(
    coalesce(nullif(p_purchase->>'date','')::date, current_date),
    'purchase',
    nullif(p_purchase->>'purch_id','')::uuid,
    coalesce(p_purchase->>'memo', 'شراء'),
    p_je_lines
  );
  update public.inventory_items set journal_entry_id = v_je where id = any(v_ids);

  if p_trader is not null and nullif(p_trader->>'trader_id','') is not null then
    update public.traders
       set cash = coalesce(cash, 0) + coalesce((p_trader->>'cash_delta')::numeric, 0)
     where id = (p_trader->>'trader_id')::uuid and shop_id = v_shop;
    insert into public.trader_movements (shop_id, trader_id, kind, cash, note)
      values (v_shop, (p_trader->>'trader_id')::uuid, 'cash',
              coalesce((p_trader->>'cash_delta')::numeric, 0),
              coalesce(p_trader->>'note', 'شراء أصناف'));
  end if;

  return jsonb_build_object('ids', to_jsonb(v_ids), 'entry_id', v_je, 'count', coalesce(array_length(v_ids, 1), 0));
end $$;

comment on function public.purchase_atomic(jsonb, jsonb, jsonb, jsonb) is
  'شراء: الأصناف + قيد الشراء + حركة التاجر في معاملة واحدة. أي فشل = مفيش أي كتابة.';

grant execute on function public.purchase_atomic(jsonb, jsonb, jsonb, jsonb) to authenticated;

commit;

-- ============================================================================
-- ٢٨١ — رد المرتجع (استرداد نقدي) في معاملة واحدة
-- ----------------------------------------------------------------------------
-- قبل كده (index.html:11156): الدفعة السالبة كانت بتتسجل الأول، وبعدها قيد
-- الرد بيرحّل، ونتيجة القيد مكانتش بتتفحص خالص. لو القيد فشل، الدفعة بتفضل
-- مسجلة والخزينة بتنقص، والقيود ناقصة — يعني رصيد الخزينة في الدفاتر يخالف
-- الرصيد الحقيقي. الدالة دي بتعمل الدفعة + تحديث الفاتورة + القيد في معاملة
-- واحدة: يا كله يا مفيش.
-- ============================================================================
begin;

create or replace function public.refund_atomic(
  p_shop     uuid,
  p_invoice  uuid,
  p_treasury uuid,
  p_amount   numeric,
  p_note     text,
  p_je_date  date,
  p_memo     text,
  p_lines    jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_pay  uuid;
  v_je   uuid;
begin
  v_shop := coalesce(p_shop, public.current_shop_id());
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_invoice is null then raise exception 'الفاتورة مش محددة.'; end if;
  if p_treasury is null then raise exception 'مفيش خزينة محددة لرد المبلغ.'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'مبلغ الرد لازم يكون أكبر من صفر.'; end if;
  if p_lines is null or jsonb_array_length(p_lines) = 0 then raise exception 'قيد الرد فاضي.'; end if;

  insert into public.payments (shop_id, invoice_id, treasury_id, method, amount, note)
    values (v_shop, p_invoice, p_treasury, 'cash', -p_amount, coalesce(p_note, 'رد مرتجع'))
    returning id into v_pay;

  update public.invoices set refunded = true where id = p_invoice and shop_id = v_shop;

  v_je := public.post_entry(
    coalesce(p_je_date, current_date),
    'refund',
    p_invoice,
    coalesce(p_memo, 'رد مرتجع'),
    p_lines
  );

  return jsonb_build_object('payment_id', v_pay, 'entry_id', v_je, 'amount', p_amount);
end $$;

commit;

-- ============================================================================
-- ٢٨١ — التحصيل من العميل في معاملة واحدة
-- ----------------------------------------------------------------------------
-- قبل كده (index.html crmPay): لكل فاتورة update ثم insert دفعة، وبعدهم قيد
-- واحد؛ ولو أي خطوة فشلت بيرجع يعمل rollback من العميل. أي قطع للشبكة في النص
-- كان بيسيب فواتير محدَّثة من غير قيد أو دفعات بدون قيد.
-- الدالة دي بتعمل تحديث الفواتير + الدفعات + القيد في معاملة واحدة.
-- ============================================================================
begin;

create or replace function public.receipt_atomic(
  p_shop     uuid,
  p_treasury uuid,
  p_alloc    jsonb,
  p_note     text,
  p_je_date  date,
  p_memo     text,
  p_lines    jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_je   uuid;
  v_ids  uuid[] := '{}';
  v_id   uuid;
  v_row  jsonb;
  v_n    int := 0;
begin
  v_shop := coalesce(p_shop, public.current_shop_id());
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_treasury is null then raise exception 'مفيش خزينة محددة.'; end if;
  if p_alloc is null or jsonb_array_length(p_alloc) = 0 then raise exception 'مفيش فواتير في التحصيل.'; end if;
  if p_lines is null or jsonb_array_length(p_lines) = 0 then raise exception 'قيد التحصيل فاضي.'; end if;

  for v_row in select * from jsonb_array_elements(p_alloc) loop
    if coalesce((v_row->>'amount')::numeric, 0) <= 0 then continue; end if;
    update public.invoices
       set paid = (v_row->>'paid')::numeric,
           due  = (v_row->>'due')::numeric,
           status = coalesce(nullif(v_row->>'status',''), 'open')
     where id = (v_row->>'invoice_id')::uuid and shop_id = v_shop;
    if not found then raise exception 'فاتورة مش موجودة في المحل: %', v_row->>'invoice_id'; end if;

    insert into public.payments (shop_id, invoice_id, treasury_id, method, amount, note)
      values (v_shop, (v_row->>'invoice_id')::uuid, p_treasury, 'cash', (v_row->>'amount')::numeric, p_note)
      returning id into v_id;
    v_ids := v_ids || v_id;
    v_n := v_n + 1;
  end loop;

  if v_n = 0 then raise exception 'مفيش مبالغ في التحصيل.'; end if;

  v_je := public.post_entry(
    coalesce(p_je_date, current_date), 'receipt', null, coalesce(p_memo, 'تحصيل'), p_lines
  );

  return jsonb_build_object('payment_ids', to_jsonb(v_ids), 'entry_id', v_je, 'count', v_n);
end $$;

commit;

-- ============================================================================
-- ٢٨١ — حفظ فاتورة البيع في معاملة واحدة
-- ----------------------------------------------------------------------------
-- قبل كده (index.html saleSave): قطع التاجر، ثم العميل، ثم الفاتورة، ثم السطور،
-- ثم تعليم القطع «مباع»، ثم الدفعات، ثم القيد — ست خطوات منفصلة مع rollback
-- تعويضي من العميل. أي قطع للشبكة في النص كان بيسيب فاتورة بدون قيد أو قطع
-- معلّمة مباع بدون فاتورة.
-- الدالة دي بتعمل كل حاجة في معاملة واحدة: يا كله يا مفيش.
-- ============================================================================
begin;

create or replace function public.sale_atomic(
  p_shop        uuid,
  p_invoice     jsonb,
  p_customer    jsonb,
  p_lines       jsonb,
  p_items       jsonb,
  p_payments    jsonb,
  p_je          jsonb,
  p_trader_items jsonb default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_cust uuid;
  v_inv  uuid;
  v_je   uuid;
  v_row  jsonb;
  v_line jsonb;
  v_id   uuid;
  v_tids uuid[] := '{}';
  v_n    int;
  v_ok   int := 0;
  v_expected int := 0;
  v_tot  numeric;
  v_paid numeric := 0;
begin
  v_shop := coalesce(p_shop, public.current_shop_id());
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_lines is null or jsonb_array_length(p_lines) = 0 then raise exception 'الفاتورة مفيهاش سطور.'; end if;
  if p_je is null or p_je->'lines' is null or jsonb_array_length(p_je->'lines') = 0 then raise exception 'قيد الفاتورة فاضي.'; end if;

  -- قطع التاجر (لو فيه) بتتدخل الأول وبند الفاتورة بياخد معرّفها
  if p_trader_items is not null then
    for v_row in select * from jsonb_array_elements(p_trader_items) loop
      insert into public.inventory_items (
        shop_id, name, karat, metal, weight_g, pieces, status, making_per_g, min_making_per_g,
        wage_per_g, wages_paid, diamonds_value, entry_date, note
      ) values (
        v_shop,
        coalesce(nullif(v_row->>'name',''), 'قطعة'),
        nullif(v_row->>'karat','')::int,
        coalesce(nullif(v_row->>'metal',''), 'gold'),
        (v_row->>'weight_g')::numeric,
        coalesce((v_row->>'pieces')::int, 1),
        'sold',
        coalesce((v_row->>'making_per_g')::numeric, 0),
        coalesce((v_row->>'min_making_per_g')::numeric, 0),
        coalesce((v_row->>'wage_per_g')::numeric, 0),
        coalesce((v_row->>'wages_paid')::numeric, 0),
        coalesce((v_row->>'diamonds_value')::numeric, 0),
        coalesce(nullif(v_row->>'entry_date','')::date, current_date),
        nullif(v_row->>'note','')
      ) returning id into v_id;
      v_tids := v_tids || v_id;
    end loop;
  end if;

  -- العميل
  v_cust := nullif(p_customer->>'id','')::uuid;
  if v_cust is null and nullif(p_customer->>'phone','') is not null then
    select id into v_cust from public.customers
     where shop_id = v_shop and phone = (p_customer->>'phone') limit 1;
  end if;
  if v_cust is null then
    insert into public.customers (shop_id, name, phone)
      values (v_shop, coalesce(nullif(p_customer->>'name',''), 'عميل'), p_customer->>'phone')
      returning id into v_cust;
  end if;

  v_tot := (p_invoice->>'total')::numeric;
  if v_tot is null or v_tot <= 0 then raise exception 'إجمالي الفاتورة لازم يكون أكبر من صفر.'; end if;

  insert into public.invoices (shop_id, number, customer_id, invoice_date, total, paid, due, status)
    values (v_shop, p_invoice->>'number', v_cust,
            coalesce(nullif(p_invoice->>'date','')::date, current_date),
            v_tot, 0, v_tot, 'open')
    returning id into v_inv;

  -- السطور
  for v_line in select * from jsonb_array_elements(p_lines) loop
    insert into public.invoice_lines (
      shop_id, invoice_id, item_id, karat, weight_g, price_per_g, making_per_g,
      making_value, diamonds_value, gold_value, line_total, wage_per_g, wage_value
    ) values (
      v_shop, v_inv,
      case when nullif(v_line->>'item_id','') is not null then (v_line->>'item_id')::uuid
           when nullif(v_line->>'trader_idx','') is not null then v_tids[(v_line->>'trader_idx')::int + 1]
           else null end,
      nullif(v_line->>'karat','')::int,
      coalesce((v_line->>'weight_g')::numeric, 0),
      coalesce((v_line->>'price_per_g')::numeric, 0),
      coalesce((v_line->>'making_per_g')::numeric, 0),
      coalesce((v_line->>'making_value')::numeric, 0),
      coalesce((v_line->>'diamonds_value')::numeric, 0),
      coalesce((v_line->>'gold_value')::numeric, 0),
      coalesce((v_line->>'line_total')::numeric, 0),
      coalesce((v_line->>'wage_per_g')::numeric, 0),
      coalesce((v_line->>'wage_value')::numeric, 0)
    );
  end loop;

  -- تعليم القطع «مباع» — كل قطعة لازم تتعلّم، وإلا الفاتورة كلها بترجع
  if p_items is not null then
    for v_row in select * from jsonb_array_elements(p_items) loop
      v_expected := v_expected + 1;
      update public.inventory_items
         set status = 'sold'
       where id = (v_row->>'id')::uuid
         and shop_id = v_shop
         and status = coalesce(nullif(v_row->>'expect',''), 'available');
      get diagnostics v_n = row_count;
      v_ok := v_ok + v_n;
    end loop;
    if v_ok <> v_expected then
      raise exception 'في قطعة اتباعت أو اتحجزت من جهاز تاني — الفاتورة ما اتحفظتش.';
    end if;
  end if;

  -- الدفعات
  if p_payments is not null then
    for v_row in select * from jsonb_array_elements(p_payments) loop
      if coalesce((v_row->>'amount')::numeric, 0) <= 0 then continue; end if;
      insert into public.payments (shop_id, invoice_id, treasury_id, method, amount)
        values (v_shop, v_inv, (v_row->>'treasury_id')::uuid,
                coalesce(nullif(v_row->>'method',''), 'cash'), (v_row->>'amount')::numeric);
      v_paid := v_paid + (v_row->>'amount')::numeric;
    end loop;
    if v_paid > 0 then
      update public.invoices set paid = v_paid, due = greatest(0, v_tot - v_paid) where id = v_inv;
    end if;
  end if;

  v_je := public.post_entry(
    coalesce(nullif(p_je->>'date','')::date, current_date),
    'sale', v_inv,
    coalesce(p_je->>'memo', 'فاتورة'),
    p_je->'lines'
  );

  return jsonb_build_object('invoice_id', v_inv, 'customer_id', v_cust,
                            'entry_id', v_je, 'trader_item_ids', to_jsonb(v_tids),
                            'paid', v_paid);
end $$;

commit;

-- إضافة: حركة جهة الأبونيه + حركة الخزينة/التحويل (٢٨١)

-- ============================================================================
-- ٢٨١ — حركة جهة الأبونيه في معاملة واحدة
-- ----------------------------------------------------------------------------
-- قبل كده (index.html vpPgSaveMove): الحركة بتتحفظ، بعدها دفعة الخزينة (للنقدي)،
-- بعدها القيد، وبعدها ربط الحركة بالقيد — وأي فشل بيتعوّض بحذف من العميل.
-- الدالة دي بتعمل الحركة + دفعة الخزينة + القيد + الربط في معاملة واحدة،
-- والدفعة كلها (كل العيارات + النقدية) يا تكتب يا مفيش.
-- ============================================================================
begin;

create or replace function public.party_move_atomic(
  p_shop  uuid,
  p_moves jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_m    jsonb;
  v_id   uuid;
  v_je   uuid;
  v_ids  uuid[] := '{}';
  v_jes  uuid[] := '{}';
begin
  v_shop := coalesce(p_shop, public.current_shop_id());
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
                nullif(v_m->'payment'->>'note',''));
    end if;

    v_je := public.post_entry(
      coalesce(nullif(v_m->'je'->>'date','')::date, current_date),
      'party_move', v_id,
      coalesce(v_m->'je'->>'memo', 'حركة جهة'),
      v_m->'je'->'lines'
    );
    update public.voucher_party_moves set journal_entry_id = v_je where id = v_id;

    v_ids := v_ids || v_id;
    v_jes := v_jes || v_je;
  end loop;

  return jsonb_build_object('move_ids', to_jsonb(v_ids), 'entry_ids', to_jsonb(v_jes), 'count', coalesce(array_length(v_ids,1),0));
end $$;

commit;

-- ============================================================================
-- ٢٨١ — حركة خزينة (مصروف/إيراد) وتحويل بين الخزائن في معاملة واحدة
-- ----------------------------------------------------------------------------
-- قبل كده: الدفعة (أو الدفعتين في التحويل) بتتسجل، وبعدها القيد، ولو القيد فشل
-- بيتحذفوا من العميل. أي قطع للشبكة بينهم كان بيسيب خزنة اتحركت من غير قيد.
-- الدالة دي بتسجل الدفعات وترحّل القيد في معاملة واحدة.
-- ============================================================================
begin;

create or replace function public.payment_atomic(
  p_shop     uuid,
  p_payments jsonb,
  p_ref_type text,
  p_memo     text,
  p_date     date,
  p_lines    jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid;
  v_row  jsonb;
  v_ids  uuid[] := '{}';
  v_id   uuid;
  v_je   uuid;
begin
  v_shop := coalesce(p_shop, public.current_shop_id());
  if v_shop is null then raise exception 'مفيش محل محدد.'; end if;
  if p_payments is null or jsonb_array_length(p_payments) = 0 then raise exception 'مفيش دفعات.'; end if;
  if p_lines is null or jsonb_array_length(p_lines) = 0 then raise exception 'قيد الحركة فاضي.'; end if;

  for v_row in select * from jsonb_array_elements(p_payments) loop
    if (v_row->>'treasury_id') is null then raise exception 'مفيش خزينة محددة.'; end if;
    if coalesce((v_row->>'amount')::numeric, 0) = 0 then raise exception 'مبلغ الحركة صفر.'; end if;
    insert into public.payments (shop_id, treasury_id, invoice_id, method, amount, note)
      values (v_shop, (v_row->>'treasury_id')::uuid,
              nullif(v_row->>'invoice_id','')::uuid,
              coalesce(nullif(v_row->>'method',''), 'cash'),
              (v_row->>'amount')::numeric,
              nullif(v_row->>'note',''))
      returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;

  v_je := public.post_entry(
    coalesce(p_date, current_date),
    coalesce(nullif(p_ref_type,''), 'expense'),
    null, coalesce(p_memo, 'حركة خزينة'), p_lines
  );

  return jsonb_build_object('payment_ids', to_jsonb(v_ids), 'entry_id', v_je, 'count', coalesce(array_length(v_ids,1),0));
end $$;

commit;
