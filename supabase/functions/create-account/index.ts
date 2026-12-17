// بوابة إنشاء حسابات الدخول — تعمل في سيرفر Supabase فقط (Edge Function).
// القواعد:
// - مالك البرنامج (mg_profiles.role = program_owner): ينشئ صاحب محل جديدًا مع محله وعدد الموظفين المسموح (max_users)، أو مالك برنامج آخر.
// - صاحب المحل (shop_owner): ينشئ موظفين (employee) لمحله فقط وفي حدود max_users الخاصة بمحله.
// - الموظف (employee) أو أي حساب بلا بروفايل: لا ينشئ أي حساب.
// مفتاح service_role موجود هنا في بيئة السيرفر فقط ولا يصل إلى المتصفح أبدًا.
// التسجيل الذاتي من الأجهزة مقفول من إعدادات Supabase Auth نفسها (disable_signup = true).
import { createClient } from 'jsr:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function fail(status: number, message: string): Response {
  console.error('create-account:', status, message);
  return json({ ok: false, error: message }, status);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return fail(405, 'طريقة الطلب غير مسموحة');
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    if (!authHeader.startsWith('Bearer ')) {
      return fail(401, 'يجب تسجيل الدخول أولًا لإنشاء حسابات');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return fail(500, 'إعدادات خادم الدالة غير مكتملة');
    }

    // التحقق من هوية الطالب بجلسة دخوله الحقيقية
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: callerData, error: callerError } = await callerClient.auth.getUser();
    const caller = callerData ? callerData.user : null;
    if (callerError || !caller) {
      console.error('create-account: تعذر التحقق من هوية الطالب:', callerError);
      return fail(401, 'جلسة الدخول غير صالحة — سجّل الدخول مرة أخرى');
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: callerProfile, error: profileError } = await admin
      .from('mg_profiles')
      .select('*')
      .eq('id', caller.id)
      .maybeSingle();
    if (profileError) {
      console.error('create-account: فشل قراءة بروفايل الطالب:', profileError);
      return fail(500, 'تعذر قراءة صلاحيات حسابك من قاعدة البيانات');
    }
    if (!callerProfile) {
      return fail(403, 'حسابك غير مربوط بسجل صلاحيات بعد — راجع مالك البرنامج');
    }

    const body = await req.json().catch((parseError: unknown) => {
      console.error('create-account: تعذر قراءة جسم الطلب:', parseError);
      return null;
    });
    if (!body || typeof body !== 'object') {
      return fail(400, 'بيانات الطلب غير صحيحة');
    }

    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const requestedRole = body.role ? String(body.role) : '';
    const storeName = String(body.store_name || '').trim();
    const maxUsersRaw = Number(body.max_users);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail(400, 'البريد الإلكتروني غير صحيح');
    }
    if (password.length < 8) {
      return fail(400, 'كلمة المرور يجب ألا تقل عن 8 أحرف');
    }

    let targetRole = '';
    let targetStoreId: string | null = null;
    let createdStoreId: string | null = null;

    if (callerProfile.role === 'program_owner') {
      if (requestedRole === 'program_owner') {
        targetRole = 'program_owner';
        targetStoreId = null;
      } else if (requestedRole === 'shop_owner' || requestedRole === '') {
        if (!storeName) {
          return fail(400, 'اسم المحل مطلوب عند إنشاء حساب صاحب محل');
        }
        const maxUsers = Number.isFinite(maxUsersRaw) && maxUsersRaw >= 0
          ? Math.min(1000, Math.floor(maxUsersRaw))
          : 5;
        targetRole = 'shop_owner';
        const { data: store, error: storeError } = await admin
          .from('mg_stores')
          .insert({ name: storeName, max_users: maxUsers })
          .select('id')
          .single();
        if (storeError || !store) {
          console.error('create-account: فشل إنشاء المحل:', storeError);
          return fail(500, 'تعذر إنشاء المحل في قاعدة البيانات');
        }
        targetStoreId = store.id;
        createdStoreId = store.id;
      } else {
        return fail(400, 'مالك البرنامج ينشئ أصحاب محلات أو مالك برنامج آخر فقط');
      }
    } else if (callerProfile.role === 'shop_owner') {
      if (requestedRole && requestedRole !== 'employee') {
        return fail(403, 'صاحب المحل ينشئ حسابات موظفين فقط');
      }
      if (!callerProfile.store_id) {
        return fail(403, 'حساب صاحب المحل غير مربوط بمحل');
      }
      targetRole = 'employee';
      targetStoreId = callerProfile.store_id;

      const { data: store, error: storeError } = await admin
        .from('mg_stores')
        .select('max_users')
        .eq('id', targetStoreId)
        .single();
      if (storeError || !store) {
        console.error('create-account: فشل قراءة كوتا المحل:', storeError);
        return fail(500, 'تعذر قراءة الحد الأقصى لعدد حسابات المحل');
      }
      const maxUsers = Number(store.max_users || 0);
      const { count, error: countError } = await admin
        .from('mg_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('store_id', targetStoreId)
        .eq('role', 'employee');
      if (countError) {
        console.error('create-account: فشل عدّ موظفين المحل:', countError);
        return fail(500, 'تعذر التحقق من عدد موظفين المحل الحالي');
      }
      if ((count || 0) >= maxUsers) {
        return fail(403, 'وصلتَ للحد الأقصى لعدد حسابات الموظفين المسموح من مالك البرنامج (' + maxUsers + ') — تواصل مع مالك البرنامج لزيادة العدد');
      }
    } else {
      return fail(403, 'حساب الموظف لا يملك صلاحية إنشاء حسابات جديدة');
    }

    const { data: createdUser, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role: targetRole, store_id: targetStoreId },
    });
    if (createError || !createdUser || !createdUser.user) {
      console.error('create-account: فشل إنشاء مستخدم الدخول:', createError);
      if (createdStoreId) {
        const cleanup = await admin.from('mg_stores').delete().eq('id', createdStoreId);
        if (cleanup.error) console.error('create-account: فشل تنظيف المحل المنشأ بدون حساب:', cleanup.error);
      }
      const msg = createError && createError.message ? createError.message : 'تعذر إنشاء حساب الدخول';
      return fail(400, 'تعذر إنشاء الحساب: ' + msg);
    }

    const newUserId = createdUser.user.id;
    const { error: insertError } = await admin.from('mg_profiles').insert({
      id: newUserId,
      email,
      role: targetRole,
      store_id: targetStoreId,
      created_by: caller.id,
    });
    if (insertError) {
      console.error('create-account: فشل حفظ بروفايل الحساب الجديد:', insertError);
      const rollbackUser = await admin.auth.admin.deleteUser(newUserId);
      if (rollbackUser.error) console.error('create-account: فشل التراجع عن مستخدم الدخول:', rollbackUser.error);
      if (createdStoreId) {
        const rollbackStore = await admin.from('mg_stores').delete().eq('id', createdStoreId);
        if (rollbackStore.error) console.error('create-account: فشل التراجع عن المحل المنشأ:', rollbackStore.error);
      }
      return fail(500, 'تم إنشاء الحساب جزئيًا وفشلت خطوة الصلاحيات — أُعيد التراجع، حاول مرة أخرى');
    }

    return json({
      ok: true,
      user: { id: newUserId, email, role: targetRole, store_id: targetStoreId },
    }, 201);
  } catch (error) {
    console.error('create-account: خطأ غير متوقع:', error);
    return fail(500, 'حدث خطأ غير متوقع أثناء إنشاء الحساب');
  }
});
