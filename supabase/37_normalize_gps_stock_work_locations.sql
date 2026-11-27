-- ============================================================================
-- MIGRASI 37: SINKRONISASI POSISI STOK GPS (gps_devices.posisi_stock)
--             DENGAN MASTER WORK LOCATION (hr_work_locations)
-- Pemetaan:
--   - 'Kantor Pusat'      -> 'Head Office'       (WL-HO-01)
--   - 'Kantor Makassar'   -> 'Gowa Office'       (WL-MKS)
--   - 'Kantor Balikpapan' -> 'Balikpapan Office' (WL-BPP)
-- ============================================================================

UPDATE public.gps_devices
SET
    posisi_stock = CASE
        WHEN LOWER(TRIM(posisi_stock)) = 'kantor pusat' THEN 'Head Office'
        WHEN LOWER(TRIM(posisi_stock)) = 'kantor makassar' THEN 'Gowa Office'
        WHEN LOWER(TRIM(posisi_stock)) = 'kantor balikpapan' THEN 'Balikpapan Office'
        ELSE posisi_stock
    END,
    last_updated = timezone('utc'::text, now())
WHERE LOWER(TRIM(posisi_stock)) IN ('kantor pusat', 'kantor makassar', 'kantor balikpapan');
