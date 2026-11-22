-- ============================================================================
-- MIGRASI 34: HAPUS TABEL GPS LEGACY YANG SUDAH TIDAK DIGUNAKAN
-- Digantikan oleh:
--   - public.vehicles_tracking
--   - public.vehicles_tracking_history
--   - public.tr_gps_daily_responses
--   - public.tr_gps_daily_submissions
-- ============================================================================

DROP TABLE IF EXISTS public.gps_vehicles_tracking_history CASCADE;
DROP TABLE IF EXISTS public.gps_vehicles_tracking CASCADE;
DROP TABLE IF EXISTS public.gps_fac_check CASCADE;

-- Reload Schema Cache PostgREST
NOTIFY pgrst, 'reload schema';
