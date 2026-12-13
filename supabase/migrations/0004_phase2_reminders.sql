-- Kanthong Phase 2: Idempotent daily reminder & admin nudge delivery log

CREATE TABLE IF NOT EXISTS public.reminder_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id uuid NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tanggal date NOT NULL,
  source text NOT NULL CHECK (source IN ('schedule', 'admin_nudge')),
  execution_id text,
  sent_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Pastikan pengingat otomatis harian tidak pernah terkirim dua kali di hari yang sama
CREATE UNIQUE INDEX IF NOT EXISTS idx_reminder_deliveries_daily_schedule
  ON public.reminder_deliveries (family_id, user_id, tanggal)
  WHERE source = 'schedule';

CREATE INDEX IF NOT EXISTS idx_reminder_deliveries_lookup
  ON public.reminder_deliveries (family_id, tanggal, user_id);

ALTER TABLE public.reminder_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reminder_deliveries_select_member" ON public.reminder_deliveries;
CREATE POLICY "reminder_deliveries_select_member" ON public.reminder_deliveries
  FOR SELECT TO authenticated
  USING (public.is_family_member(family_id));
