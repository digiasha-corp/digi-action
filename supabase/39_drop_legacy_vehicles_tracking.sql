-- ============================================================================
-- MIGRASI 39: HAPUS TABEL LAMA vehicles_tracking & vehicles_tracking_history
-- Digantikan sepenuhnya oleh:
--   - public.gps_realtime
--   - public.gps_history
-- ============================================================================

DROP TABLE IF EXISTS public.vehicles_tracking_history CASCADE;
DROP TABLE IF EXISTS public.vehicles_tracking CASCADE;

-- Reload Schema Cache PostgREST
NOTIFY pgrst, 'reload schema';
