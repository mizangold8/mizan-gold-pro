-- ٢٨٦: حماية نطاق المحل على voucher_receive_atomic (كانت الوحيدة اللي بتاخد المحل من p_voucher)
-- نفس سطر الحماية المستخدم في الـ١٤ دالة (٢٨٥): المحل من الجلسة، وأي محل تاني يترفض قبل أي كتابة.
-- النسخة دي نسخة كاملة من التعريف الحالي + سطر الحماية بس — مفيش أي تغيير تاني في المنطق.

CREATE OR REPLACE FUNCTION public.voucher_receive_atomic(p_voucher jsonb, p_lines jsonb DEFAULT '[]'::jsonb, p_je_lines jsonb DEFAULT '[]'::jsonb, p_payments jsonb DEFAULT '[]'::jsonb, p_moves jsonb DEFAULT '[]'::jsonb, p_old_entry uuid DEFAULT NULL::uuid, p_password text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id      uuid;
  v_no      text;
  v_je      uuid;
  v_edit    boolean := (p_voucher ? 'id') and nullif(p_voucher->>'id', '') is not null;
  v_shop    uuid;
  v_total_d numeric;
  v_total_c numeric;
begin
  v_shop := coalesce(nullif(p_voucher->>'shop_id','')::uuid, public.current_shop_id());
  -- حماية نطاق المحل: المحل بيتحدد من الجلسة، وأي محل تاني بيترفض قبل أي كتابة
  if nullif(p_voucher->>'shop_id','') is not null and (p_voucher->>'shop_id')::uuid <> public.current_shop_id() then
    raise exception 'المحل المطلوب مش محل الجلسة الحالية.';
  end if;
  if v_shop is null then
    raise exception 'مفيش محل محدد للسند.';
  end if;

  -- عكس القيد القديم لو ده تعديل ومبالغه اتغيرت (باسورد مالك المحل).
  -- القيد القديم بيتعلّم ملغي وبيسيبه في الدفتر للأثر — مبنمسحوش.
  if p_old_entry is not null then
    perform public.cancel_entry(p_old_entry, p_password);
  end if;

  -- توازن القيد قبل أي كتابة: مدين = دائن
  select coalesce(sum((x->>'debit')::numeric), 0), coalesce(sum((x->>'credit')::numeric), 0)
    into v_total_d, v_total_c
    from jsonb_array_elements(coalesce(p_je_lines, '[]'::jsonb)) x;
  if round(v_total_d, 2) <> round(v_total_c, 2) then
    raise exception 'القيد مش متوازن: مدين % / دائن %', v_total_d, v_total_c;
  end if;

  if v_edit then
    v_id := (p_voucher->>'id')::uuid;

    -- تعديل: نمسح سطور وحركات السند القديمة الأول (جوه نفس المعاملة)
    delete from public.customer_voucher_lines where voucher_id = v_id;
    delete from public.voucher_party_moves   where voucher_id = v_id;
    delete from public.payments              where voucher_id = v_id;

    update public.customer_vouchers set
      voucher_date    = nullif(p_voucher->>'voucher_date','')::date,
      note            = nullif(p_voucher->>'note',''),
      party_id        = nullif(p_voucher->>'party_id','')::uuid,
      party_code      = nullif(p_voucher->>'party_code',''),
      party_name      = nullif(p_voucher->>'party_name',''),
      voucher_name    = nullif(p_voucher->>'party_name',''),
      total_weight    = coalesce((p_voucher->>'total_weight')::numeric, 0),
      total_weight_18 = coalesce((p_voucher->>'total_weight_18')::numeric, 0),
      total_weight_21 = coalesce((p_voucher->>'total_weight_21')::numeric, 0),
      total_weight_24 = coalesce((p_voucher->>'total_weight_24')::numeric, 0),
      total_pieces    = coalesce((p_voucher->>'total_pieces')::int, 0),
      total_cash      = coalesce((p_voucher->>'total_cash')::numeric, 0)
    where id = v_id and shop_id = v_shop;

    v_no := p_voucher->>'number';
  else
    -- رقم السند من نفس دالة البرنامج
    v_no := public.next_voucher_no();

    insert into public.customer_vouchers (
      shop_id, number, voucher_date, customer_id, customer_name, customer_phone,
      voucher_name, note, party_id, party_code, party_name,
      total_weight, total_weight_18, total_weight_21, total_weight_24,
      total_pieces, total_cash, status
    ) values (
      v_shop, v_no, nullif(p_voucher->>'voucher_date','')::date, null,
      coalesce(nullif(p_voucher->>'party_name',''), 'جهة الأبونيه'), null,
      nullif(p_voucher->>'party_name',''), nullif(p_voucher->>'note',''),
      nullif(p_voucher->>'party_id','')::uuid, nullif(p_voucher->>'party_code',''),
      nullif(p_voucher->>'party_name',''),
      coalesce((p_voucher->>'total_weight')::numeric, 0),
      coalesce((p_voucher->>'total_weight_18')::numeric, 0),
      coalesce((p_voucher->>'total_weight_21')::numeric, 0),
      coalesce((p_voucher->>'total_weight_24')::numeric, 0),
      coalesce((p_voucher->>'total_pieces')::int, 0),
      coalesce((p_voucher->>'total_cash')::numeric, 0),
      'open'
    ) returning id into v_id;
  end if;

  -- سطور السند
  insert into public.customer_voucher_lines (
    shop_id, voucher_id, karat, weight_g, pieces, cash, per_gram, definition, item_type, note
  )
  select v_shop, v_id,
         (x->>'karat')::int,
         coalesce((x->>'weight_g')::numeric, 0),
         coalesce((x->>'pieces')::int, 0),
         coalesce((x->>'cash')::numeric, 0),
         coalesce((x->>'per_gram')::numeric, 0),
         x->>'definition',
         nullif(x->>'item_type',''),
         nullif(x->>'note','')
    from jsonb_array_elements(coalesce(p_lines, '[]'::jsonb)) x;

  -- القيد: نوعه «شراء» عشان يظهر في فواتير المشتريات
  if jsonb_array_length(coalesce(p_je_lines, '[]'::jsonb)) > 0 then
    v_je := public.post_entry(
      coalesce(nullif(p_voucher->>'voucher_date','')::date, current_date),
      'purchase',
      v_id,
      coalesce(nullif(p_voucher->>'memo',''), 'استلام أبونيه ' || coalesce(v_no, '')),
      p_je_lines
    );

    update public.customer_vouchers set journal_entry_id = v_je where id = v_id;
  end if;

  -- حركة الخزنة للجزء النقدي — بتربط بالسند عشان تتعدل/تتلغي معاه
  if jsonb_array_length(coalesce(p_payments, '[]'::jsonb)) > 0 then
    insert into public.payments (shop_id, treasury_id, method, amount, note, voucher_id)
    select v_shop,
           (x->>'treasury_id')::uuid,
           coalesce(nullif(x->>'method',''), 'cash'),
           (x->>'amount')::numeric,
           coalesce(x->>'note', ''),
           v_id
      from jsonb_array_elements(p_payments) x;
  end if;

  -- حركات الطرف (دهب/نقدية) — بتربط بالسند
  if jsonb_array_length(coalesce(p_moves, '[]'::jsonb)) > 0 then
    insert into public.voucher_party_moves (
      shop_id, party_id, party_code, kind, karat, weight_mils, weight_21_mils,
      cash_cents, conv_grams_21_mils, conv_cash_cents, note, move_date, voucher_id, journal_entry_id
    )
    select v_shop,
           nullif(p_voucher->>'party_id','')::uuid,
           coalesce(p_voucher->>'party_code',''),
           x->>'kind',
           nullif(x->>'karat','')::int,
           nullif(x->>'weight_mils','')::int,
           nullif(x->>'weight_21_mils','')::int,
           nullif(x->>'cash_cents','')::int,
           coalesce((x->>'conv_grams_21_mils')::int, 0),
           coalesce((x->>'conv_cash_cents')::int, 0),
           coalesce(x->>'note', ''),
           coalesce(nullif(x->>'move_date','')::date, current_date),
           v_id, v_je
      from jsonb_array_elements(p_moves) x;
  end if;

  return jsonb_build_object('voucher_id', v_id, 'number', v_no, 'entry_id', v_je);
end;
$function$
