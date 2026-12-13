-- Kanthong: Initial Schema (PostgreSQL / Supabase)
-- Idempotent migration for Fase 0 & 1 (with forward-compatible columns for Fase 2-4)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES (1:1 dengan auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nama text NOT NULL,
  no_hp text,
  email text,
  avatar_url text,
  mode_sederhana boolean NOT NULL DEFAULT false,
  reminder_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. FAMILIES
CREATE TABLE IF NOT EXISTS public.families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_keluarga text NOT NULL,
  kode_undangan text NOT NULL UNIQUE,
  reminder_time time NOT NULL DEFAULT '20:00:00',
  timezone text NOT NULL DEFAULT 'Asia/Jakarta',
  daily_scan_limit int NOT NULL DEFAULT 20,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. FAMILY MEMBERS
CREATE TABLE IF NOT EXISTS public.family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  peran text NOT NULL CHECK (peran IN ('admin', 'anggota')),
  wajib_catat boolean NOT NULL DEFAULT true,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, user_id)
);

-- 4. CATEGORIES
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  nama text NOT NULL,
  jenis text NOT NULL CHECK (jenis IN ('masuk', 'keluar')),
  ikon text NOT NULL DEFAULT 'ellipsis',
  warna text NOT NULL DEFAULT '#15803D',
  urutan int NOT NULL DEFAULT 0,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, jenis, nama)
);

-- 5. RECURRING TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.recurring_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  jenis text NOT NULL CHECK (jenis IN ('masuk', 'keluar')),
  nominal bigint NOT NULL CHECK (nominal > 0),
  category_id uuid NOT NULL REFERENCES public.categories(id),
  catatan text,
  frekuensi text NOT NULL CHECK (frekuensi IN ('harian', 'mingguan', 'bulanan', 'tahunan')),
  tanggal_berikutnya date NOT NULL,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_mutation_id uuid UNIQUE,
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  jenis text NOT NULL CHECK (jenis IN ('masuk', 'keluar')),
  nominal bigint NOT NULL CHECK (nominal > 0),
  category_id uuid NOT NULL REFERENCES public.categories(id),
  tanggal date NOT NULL DEFAULT CURRENT_DATE,
  catatan text,
  foto_struk_path text,
  pribadi boolean NOT NULL DEFAULT false,
  sumber_input text NOT NULL DEFAULT 'manual'
    CHECK (sumber_input IN ('manual', 'scan', 'voice', 'recurring', 'import', 'whatsapp')),
  hasil_ai jsonb,
  dikoreksi_pengguna boolean NOT NULL DEFAULT false,
  split_group_id uuid,
  recurring_id uuid REFERENCES public.recurring_transactions(id) ON DELETE SET NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  updated_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 7. TRANSACTION AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.transaction_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL,
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  changed_by uuid NOT NULL REFERENCES public.profiles(id),
  action text NOT NULL CHECK (action IN ('update', 'delete')),
  old_data jsonb NOT NULL,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. BUDGETS
CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  bulan date NOT NULL CHECK (EXTRACT(DAY FROM bulan) = 1),
  batas_nominal bigint NOT NULL CHECK (batas_nominal > 0),
  notified_80_at timestamptz,
  notified_100_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, category_id, bulan)
);

-- 9. DAILY CHECKINS
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tanggal date NOT NULL,
  status text NOT NULL CHECK (status IN ('ada_transaksi', 'tidak_ada_pengeluaran')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (family_id, user_id, tanggal)
);

-- 10. PUSH SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. AI SCAN LOGS
CREATE TABLE IF NOT EXISTS public.ai_scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id),
  model text NOT NULL,
  latency_ms int,
  confidence text,
  status text NOT NULL CHECK (status IN ('success', 'low_confidence', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_family_members_user ON public.family_members (user_id);
CREATE INDEX IF NOT EXISTS idx_family_members_family ON public.family_members (family_id);
CREATE INDEX IF NOT EXISTS idx_categories_family_jenis ON public.categories (family_id, jenis, urutan);
CREATE INDEX IF NOT EXISTS idx_tx_family_tanggal ON public.transactions (family_id, tanggal DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tx_family_user_tanggal ON public.transactions (family_id, user_id, tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_tx_family_category ON public.transactions (family_id, category_id);
CREATE INDEX IF NOT EXISTS idx_tx_catatan_search ON public.transactions USING gin (to_tsvector('simple', coalesce(catatan, '')));
CREATE INDEX IF NOT EXISTS idx_audit_tx ON public.transaction_audit_logs (transaction_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_family ON public.transaction_audit_logs (family_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_checkins_family_tanggal ON public.daily_checkins (family_id, tanggal);
CREATE INDEX IF NOT EXISTS idx_scan_logs_quota ON public.ai_scan_logs (family_id, created_at DESC);
