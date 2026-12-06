-- =========================================================================
-- 43_app_user_preferences.sql
-- Menyimpan preferensi pengguna per akun (termasuk Main Menu Home Digi-Action)
-- Aman & non-destruktif: tidak mengubah tabel hr_employees yang sudah live.
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.app_user_preferences (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nip TEXT,
  home_pinned_menus JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_user_preferences_nip
  ON public.app_user_preferences (nip);

-- Aktifkan Row Level Security agar user hanya bisa membaca & mengubah preferensinya sendiri
ALTER TABLE public.app_user_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own preferences" ON public.app_user_preferences;
CREATE POLICY "Users can view own preferences"
  ON public.app_user_preferences
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own preferences" ON public.app_user_preferences;
CREATE POLICY "Users can insert own preferences"
  ON public.app_user_preferences
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own preferences" ON public.app_user_preferences;
CREATE POLICY "Users can update own preferences"
  ON public.app_user_preferences
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
