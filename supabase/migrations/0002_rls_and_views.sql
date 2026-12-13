-- Kanthong: Row Level Security (RLS), Helper Functions, Privacy View & RPCs

-- ==========================================
-- 1. SECURITY DEFINER HELPER FUNCTIONS
-- ==========================================

CREATE OR REPLACE FUNCTION public.is_family_member(target_family_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = target_family_id
      AND user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_family_admin(target_family_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = target_family_id
      AND user_id = auth.uid()
      AND peran = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_family_with(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT target_user_id = auth.uid() OR EXISTS (
    SELECT 1
    FROM public.family_members fm_me
    JOIN public.family_members fm_other
      ON fm_me.family_id = fm_other.family_id
    WHERE fm_me.user_id = auth.uid()
      AND fm_other.user_id = target_user_id
  );
$$;

-- ==========================================
-- 2. ENABLE RLS ON ALL TABLES
-- ==========================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_scan_logs ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 3. RLS POLICIES (DROP IF EXISTS FOR IDEMPOTENCY)
-- ==========================================

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_self_or_family" ON public.profiles;
CREATE POLICY "profiles_select_self_or_family" ON public.profiles
  FOR SELECT TO authenticated
  USING (public.shares_family_with(id));

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- FAMILIES
DROP POLICY IF EXISTS "families_select_member" ON public.families;
CREATE POLICY "families_select_member" ON public.families
  FOR SELECT TO authenticated
  USING (public.is_family_member(id));

DROP POLICY IF EXISTS "families_update_admin" ON public.families;
CREATE POLICY "families_update_admin" ON public.families
  FOR UPDATE TO authenticated
  USING (public.is_family_admin(id))
  WITH CHECK (public.is_family_admin(id));

-- FAMILY MEMBERS
DROP POLICY IF EXISTS "family_members_select_member" ON public.family_members;
CREATE POLICY "family_members_select_member" ON public.family_members
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "family_members_update_admin" ON public.family_members;
CREATE POLICY "family_members_update_admin" ON public.family_members
  FOR UPDATE TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

DROP POLICY IF EXISTS "family_members_delete_admin_or_self" ON public.family_members;
CREATE POLICY "family_members_delete_admin_or_self" ON public.family_members
  FOR DELETE TO authenticated
  USING (public.is_family_admin(family_id) OR user_id = auth.uid());

-- CATEGORIES
DROP POLICY IF EXISTS "categories_select_member" ON public.categories;
CREATE POLICY "categories_select_member" ON public.categories
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "categories_insert_admin" ON public.categories;
CREATE POLICY "categories_insert_admin" ON public.categories
  FOR INSERT TO authenticated
  WITH CHECK (public.is_family_admin(family_id));

DROP POLICY IF EXISTS "categories_update_admin" ON public.categories;
CREATE POLICY "categories_update_admin" ON public.categories
  FOR UPDATE TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

DROP POLICY IF EXISTS "categories_delete_admin" ON public.categories;
CREATE POLICY "categories_delete_admin" ON public.categories
  FOR DELETE TO authenticated
  USING (public.is_family_admin(family_id));

-- TRANSACTIONS (strict row + column privacy: non-admin cannot read raw private rows directly)
DROP POLICY IF EXISTS "transactions_select_authorized" ON public.transactions;
CREATE POLICY "transactions_select_authorized" ON public.transactions
  FOR SELECT TO authenticated
  USING (
    public.is_family_member(family_id)
    AND (
      NOT pribadi
      OR user_id = auth.uid()
      OR public.is_family_admin(family_id)
    )
  );

DROP POLICY IF EXISTS "transactions_insert_member" ON public.transactions;
CREATE POLICY "transactions_insert_member" ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_family_member(family_id)
    AND created_by = auth.uid()
    AND (user_id = auth.uid() OR public.is_family_admin(family_id))
  );

DROP POLICY IF EXISTS "transactions_update_owner_or_admin" ON public.transactions;
CREATE POLICY "transactions_update_owner_or_admin" ON public.transactions
  FOR UPDATE TO authenticated
  USING (
    public.is_family_member(family_id)
    AND (user_id = auth.uid() OR public.is_family_admin(family_id))
  )
  WITH CHECK (
    public.is_family_member(family_id)
    AND (user_id = auth.uid() OR public.is_family_admin(family_id))
  );

DROP POLICY IF EXISTS "transactions_delete_owner_or_admin" ON public.transactions;
CREATE POLICY "transactions_delete_owner_or_admin" ON public.transactions
  FOR DELETE TO authenticated
  USING (
    public.is_family_member(family_id)
    AND (user_id = auth.uid() OR public.is_family_admin(family_id))
  );

-- TRANSACTION AUDIT LOGS (respects private transaction visibility)
DROP POLICY IF EXISTS "audit_select_authorized" ON public.transaction_audit_logs;
CREATE POLICY "audit_select_authorized" ON public.transaction_audit_logs
  FOR SELECT TO authenticated
  USING (
    public.is_family_member(family_id)
    AND (
      public.is_family_admin(family_id)
      OR coalesce((old_data->>'pribadi')::boolean, false) = false
      OR coalesce((old_data->>'user_id')::uuid, '00000000-0000-0000-0000-000000000000'::uuid) = auth.uid()
    )
  );

-- BUDGETS
DROP POLICY IF EXISTS "budgets_select_member" ON public.budgets;
CREATE POLICY "budgets_select_member" ON public.budgets
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "budgets_write_admin" ON public.budgets;
CREATE POLICY "budgets_write_admin" ON public.budgets
  FOR ALL TO authenticated
  USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

-- RECURRING TRANSACTIONS
DROP POLICY IF EXISTS "recurring_select_member" ON public.recurring_transactions;
CREATE POLICY "recurring_select_member" ON public.recurring_transactions
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "recurring_write_owner_or_admin" ON public.recurring_transactions;
CREATE POLICY "recurring_write_owner_or_admin" ON public.recurring_transactions
  FOR ALL TO authenticated
  USING (
    public.is_family_member(family_id)
    AND (user_id = auth.uid() OR public.is_family_admin(family_id))
  )
  WITH CHECK (
    public.is_family_member(family_id)
    AND (user_id = auth.uid() OR public.is_family_admin(family_id))
  );

-- DAILY CHECKINS
DROP POLICY IF EXISTS "checkins_select_member" ON public.daily_checkins;
CREATE POLICY "checkins_select_member" ON public.daily_checkins
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "checkins_upsert_self" ON public.daily_checkins;
CREATE POLICY "checkins_upsert_self" ON public.daily_checkins
  FOR INSERT TO authenticated
  WITH CHECK (public.is_family_member(family_id) AND user_id = auth.uid());

DROP POLICY IF EXISTS "checkins_update_self" ON public.daily_checkins;
CREATE POLICY "checkins_update_self" ON public.daily_checkins
  FOR UPDATE TO authenticated
  USING (public.is_family_member(family_id) AND user_id = auth.uid())
  WITH CHECK (public.is_family_member(family_id) AND user_id = auth.uid());

-- PUSH SUBSCRIPTIONS
DROP POLICY IF EXISTS "push_manage_self" ON public.push_subscriptions;
CREATE POLICY "push_manage_self" ON public.push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- AI SCAN LOGS
DROP POLICY IF EXISTS "scan_logs_select_member" ON public.ai_scan_logs;
CREATE POLICY "scan_logs_select_member" ON public.ai_scan_logs
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));

DROP POLICY IF EXISTS "scan_logs_insert_self" ON public.ai_scan_logs;
CREATE POLICY "scan_logs_insert_self" ON public.ai_scan_logs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_family_member(family_id) AND user_id = auth.uid());

-- ==========================================
-- 4. SAFE FAMILY TRANSACTIONS VIEW (PRD 6.8)
-- Nominal transaksi pribadi tetap masuk total keluarga,
-- tetapi catatan & foto struk disamarkan untuk anggota selain pembuat & admin.
-- ==========================================

CREATE OR REPLACE VIEW public.v_transactions AS
SELECT
  t.id,
  t.client_mutation_id,
  t.family_id,
  t.user_id,
  t.jenis,
  t.nominal,
  t.category_id,
  t.tanggal,
  CASE
    WHEN NOT t.pribadi OR t.user_id = auth.uid() OR public.is_family_admin(t.family_id)
      THEN t.catatan
    ELSE NULL
  END AS catatan,
  CASE
    WHEN NOT t.pribadi OR t.user_id = auth.uid() OR public.is_family_admin(t.family_id)
      THEN t.foto_struk_path
    ELSE NULL
  END AS foto_struk_path,
  t.pribadi,
  (t.pribadi AND t.user_id <> auth.uid() AND NOT public.is_family_admin(t.family_id)) AS rincian_tersembunyi,
  t.sumber_input,
  CASE
    WHEN NOT t.pribadi OR t.user_id = auth.uid() OR public.is_family_admin(t.family_id)
      THEN t.hasil_ai
    ELSE NULL
  END AS hasil_ai,
  t.dikoreksi_pengguna,
  t.split_group_id,
  t.recurring_id,
  t.created_by,
  t.updated_by,
  t.created_at,
  t.updated_at
FROM public.transactions t
WHERE public.is_family_member(t.family_id);

REVOKE ALL ON public.v_transactions FROM anon;
GRANT SELECT ON public.v_transactions TO authenticated;

-- ==========================================
-- 5. INVITE & FAMILY RPC FUNCTIONS
-- ==========================================

CREATE OR REPLACE FUNCTION public.get_family_by_invite_code(invite_code text)
RETURNS TABLE (
  id uuid,
  nama_keluarga text,
  member_count bigint
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT
    f.id,
    f.nama_keluarga,
    (SELECT count(*) FROM public.family_members fm WHERE fm.family_id = f.id) AS member_count
  FROM public.families f
  WHERE upper(trim(f.kode_undangan)) = upper(trim(invite_code))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_family_by_invite_code(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.join_family_by_code(invite_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_family_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  -- Pastikan profil ada
  INSERT INTO public.profiles (id, nama, email)
  SELECT
    u.id,
    coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(coalesce(u.email, 'Anggota'), '@', 1)),
    u.email
  FROM auth.users u
  WHERE u.id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  SELECT f.id INTO v_family_id
  FROM public.families f
  WHERE upper(trim(f.kode_undangan)) = upper(trim(invite_code))
  LIMIT 1;

  IF v_family_id IS NULL THEN
    RAISE EXCEPTION 'Kode undangan tidak ditemukan';
  END IF;

  INSERT INTO public.family_members (family_id, user_id, peran, wajib_catat)
  VALUES (v_family_id, v_user_id, 'anggota', true)
  ON CONFLICT (family_id, user_id) DO NOTHING;

  RETURN v_family_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.join_family_by_code(text) TO authenticated;
