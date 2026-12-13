-- Kanthong: Triggers, Default Indonesian Household Categories Seed & Family Creator RPC

-- ==========================================
-- 1. SEED 22 KATEGORI BAWAAN (PRD 6.3)
-- ==========================================

CREATE OR REPLACE FUNCTION public.seed_default_categories(p_family_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.categories (family_id, nama, jenis, ikon, warna, urutan, aktif)
  VALUES
    -- 16 Kategori Pengeluaran
    (p_family_id, 'Belanja Dapur', 'keluar', 'shopping-basket', '#15803D', 1, true),
    (p_family_id, 'Makan & Jajan', 'keluar', 'utensils', '#EA580C', 2, true),
    (p_family_id, 'Transport & Bensin', 'keluar', 'fuel', '#2563EB', 3, true),
    (p_family_id, 'Listrik', 'keluar', 'zap', '#CA8A04', 4, true),
    (p_family_id, 'Air/PDAM', 'keluar', 'droplets', '#0284C7', 5, true),
    (p_family_id, 'Pulsa & Internet', 'keluar', 'wifi', '#7C3AED', 6, true),
    (p_family_id, 'Pendidikan', 'keluar', 'graduation-cap', '#4F46E5', 7, true),
    (p_family_id, 'Kesehatan', 'keluar', 'heart-pulse', '#DC2626', 8, true),
    (p_family_id, 'Arisan', 'keluar', 'users', '#DB2777', 9, true),
    (p_family_id, 'Kondangan & Sumbangan', 'keluar', 'gift', '#D97706', 10, true),
    (p_family_id, 'Zakat/Infaq/Sedekah', 'keluar', 'hand-heart', '#059669', 11, true),
    (p_family_id, 'Cicilan', 'keluar', 'credit-card', '#B91C1C', 12, true),
    (p_family_id, 'Rumah Tangga', 'keluar', 'home', '#0D9488', 13, true),
    (p_family_id, 'Pakaian', 'keluar', 'shirt', '#9333EA', 14, true),
    (p_family_id, 'Hiburan', 'keluar', 'clapperboard', '#E11D48', 15, true),
    (p_family_id, 'Lain-lain', 'keluar', 'ellipsis', '#57534E', 16, true),
    -- 6 Kategori Pemasukan
    (p_family_id, 'Gaji', 'masuk', 'briefcase', '#15803D', 1, true),
    (p_family_id, 'Usaha/Dagang', 'masuk', 'store', '#0F766E', 2, true),
    (p_family_id, 'Uang Saku', 'masuk', 'wallet', '#2563EB', 3, true),
    (p_family_id, 'Bonus/THR', 'masuk', 'sparkles', '#CA8A04', 4, true),
    (p_family_id, 'Kiriman Keluarga', 'masuk', 'heart-handshake', '#059669', 5, true),
    (p_family_id, 'Lain-lain', 'masuk', 'ellipsis', '#57534E', 6, true)
  ON CONFLICT (family_id, jenis, nama) DO NOTHING;
END;
$$;

-- ==========================================
-- 2. GENERATE KODE UNDANGAN RAMAH KETIK + CREATE FAMILY RPC
-- ==========================================

CREATE OR REPLACE FUNCTION public.generate_invite_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public
AS $$
DECLARE
  -- Tanpa huruf/angka membingungkan (0, O, 1, I, L)
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_family_with_defaults(p_nama_keluarga text)
RETURNS public.families
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_code text;
  v_family public.families;
  v_attempt int := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autentikasi diperlukan';
  END IF;

  IF trim(coalesce(p_nama_keluarga, '')) = '' THEN
    RAISE EXCEPTION 'Nama keluarga wajib diisi';
  END IF;

  -- Pastikan profil pengguna sudah tersimpan
  INSERT INTO public.profiles (id, nama, email, avatar_url)
  SELECT
    u.id,
    coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(coalesce(u.email, 'Admin'), '@', 1)),
    u.email,
    u.raw_user_meta_data->>'avatar_url'
  FROM auth.users u
  WHERE u.id = v_user_id
  ON CONFLICT (id) DO NOTHING;

  LOOP
    v_attempt := v_attempt + 1;
    v_code := public.generate_invite_code();
    BEGIN
      INSERT INTO public.families (nama_keluarga, kode_undangan, created_by)
      VALUES (trim(p_nama_keluarga), v_code, v_user_id)
      RETURNING * INTO v_family;
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt > 5 THEN
        RAISE EXCEPTION 'Gagal membuat kode undangan unik';
      END IF;
    END;
  END LOOP;

  INSERT INTO public.family_members (family_id, user_id, peran, wajib_catat)
  VALUES (v_family.id, v_user_id, 'admin', true)
  ON CONFLICT (family_id, user_id) DO NOTHING;

  PERFORM public.seed_default_categories(v_family.id);

  RETURN v_family;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_family_with_defaults(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.regenerate_invite_code(p_family_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code text;
  v_attempt int := 0;
BEGIN
  IF NOT public.is_family_admin(p_family_id) THEN
    RAISE EXCEPTION 'Hanya Admin yang dapat membuat ulang kode undangan';
  END IF;

  LOOP
    v_attempt := v_attempt + 1;
    v_code := public.generate_invite_code();
    BEGIN
      UPDATE public.families
      SET kode_undangan = v_code
      WHERE id = p_family_id;
      RETURN v_code;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt > 5 THEN
        RAISE EXCEPTION 'Gagal membuat kode undangan unik';
      END IF;
    END;
  END LOOP;
END;
$$;

GRANT EXECUTE ON FUNCTION public.regenerate_invite_code(uuid) TO authenticated;

-- ==========================================
-- 3. AUTO CREATE PROFILE ON SIGNUP
-- ==========================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, nama, no_hp, email, avatar_url)
  VALUES (
    NEW.id,
    coalesce(
      nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(NEW.raw_user_meta_data->>'name'), ''),
      split_part(coalesce(NEW.email, 'Anggota'), '@', 1)
    ),
    NEW.phone,
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO UPDATE SET
    email = coalesce(EXCLUDED.email, public.profiles.email),
    no_hp = coalesce(EXCLUDED.no_hp, public.profiles.no_hp),
    avatar_url = coalesce(EXCLUDED.avatar_url, public.profiles.avatar_url),
    updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==========================================
-- 4. TRANSACTIONS TRIGGERS: UPDATED_AT, AUDIT LOG, AUTO DAILY CHECK-IN
-- ==========================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_transactions_updated_at ON public.transactions;
CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.log_transaction_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- Hindari log kosong jika hanya updated_at yang berubah
    IF to_jsonb(OLD) - 'updated_at' = to_jsonb(NEW) - 'updated_at' THEN
      RETURN NEW;
    END IF;
    v_actor := coalesce(auth.uid(), NEW.updated_by, OLD.user_id);
    INSERT INTO public.transaction_audit_logs (transaction_id, family_id, changed_by, action, old_data, new_data)
    VALUES (OLD.id, OLD.family_id, v_actor, 'update', to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    v_actor := coalesce(auth.uid(), OLD.updated_by, OLD.user_id);
    INSERT INTO public.transaction_audit_logs (transaction_id, family_id, changed_by, action, old_data, new_data)
    VALUES (OLD.id, OLD.family_id, v_actor, 'delete', to_jsonb(OLD), NULL);
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_transactions_audit ON public.transactions;
CREATE TRIGGER trg_transactions_audit
  AFTER UPDATE OR DELETE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.log_transaction_change();

CREATE OR REPLACE FUNCTION public.auto_daily_checkin_on_transaction()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.daily_checkins (family_id, user_id, tanggal, status)
  VALUES (NEW.family_id, NEW.user_id, NEW.tanggal, 'ada_transaksi')
  ON CONFLICT (family_id, user_id, tanggal)
  DO UPDATE SET status = 'ada_transaksi';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_transactions_auto_checkin ON public.transactions;
CREATE TRIGGER trg_transactions_auto_checkin
  AFTER INSERT ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.auto_daily_checkin_on_transaction();
