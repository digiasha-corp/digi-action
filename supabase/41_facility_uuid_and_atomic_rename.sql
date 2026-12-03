-- ============================================================================
-- MIGRASI 41: PERMANENT SYNC_UUID & ATOMIC RENAME/MERGE FASILITAS
-- Tujuan:
--   1. Menambahkan kolom `sync_uuid` pada `public.m_facility_unit` sebagai
--      kunci permanen baris dari Spreadsheet Kolom AK (tahan edit no_fasilitas,
--      tahan renumber Kolom A, dan aman untuk pengajuan ulang kendaraan sama).
--   2. Membuat tabel audit `public.m_facility_rename_log` untuk mencatat jejak
--      perubahan/penggabungan nomor fasilitas.
--   3. Membuat fungsi RPC atomik `public.rename_or_merge_facility` yang
--      mengubah `no_fasilitas` secara in-place (atau merge jika terlanjur
--      double) sekaligus cascade update ke seluruh tabel transaksi & GPS.
-- ============================================================================

-- 1. Tambah kolom sync_uuid pada m_facility_unit
ALTER TABLE public.m_facility_unit
    ADD COLUMN IF NOT EXISTS sync_uuid TEXT;

-- Partial unique index: hanya unik untuk sync_uuid yang terisi (NULL/kosong diabaikan saat backfill)
CREATE UNIQUE INDEX IF NOT EXISTS uq_m_facility_unit_sync_uuid
    ON public.m_facility_unit (sync_uuid)
    WHERE sync_uuid IS NOT NULL AND sync_uuid <> '';

-- 2. Tabel Audit Log Rename / Merge Nomor Fasilitas
CREATE TABLE IF NOT EXISTS public.m_facility_rename_log (
    id BIGSERIAL PRIMARY KEY,
    sync_uuid TEXT,
    old_no_fasilitas TEXT NOT NULL,
    new_no_fasilitas TEXT NOT NULL,
    mode TEXT NOT NULL, -- 'RENAME' | 'MERGE'
    preserved_imei TEXT,
    affected_counts JSONB NOT NULL DEFAULT '{}'::jsonb,
    source TEXT NOT NULL DEFAULT 'SHEET_SYNC',
    renamed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_facility_rename_log_old
    ON public.m_facility_rename_log (old_no_fasilitas);
CREATE INDEX IF NOT EXISTS idx_facility_rename_log_new
    ON public.m_facility_rename_log (new_no_fasilitas);
CREATE INDEX IF NOT EXISTS idx_facility_rename_log_at
    ON public.m_facility_rename_log (renamed_at DESC);

ALTER TABLE public.m_facility_rename_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read m_facility_rename_log" ON public.m_facility_rename_log;
CREATE POLICY "Public Read m_facility_rename_log"
    ON public.m_facility_rename_log FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Write m_facility_rename_log" ON public.m_facility_rename_log;
CREATE POLICY "Public Write m_facility_rename_log"
    ON public.m_facility_rename_log FOR ALL TO public USING (true) WITH CHECK (true);

-- 3. Fungsi RPC Atomik: Rename In-Place atau Merge Nomor Fasilitas + Cascade Update
CREATE OR REPLACE FUNCTION public.rename_or_merge_facility(
    p_old_no TEXT,
    p_new_no TEXT,
    p_sync_uuid TEXT DEFAULT NULL,
    p_source TEXT DEFAULT 'SHEET_SYNC'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
    v_old TEXT := UPPER(TRIM(COALESCE(p_old_no, '')));
    v_new TEXT := UPPER(TRIM(COALESCE(p_new_no, '')));
    v_uuid TEXT := NULLIF(TRIM(COALESCE(p_sync_uuid, '')), '');
    v_old_row public.m_facility_unit%ROWTYPE;
    v_new_row public.m_facility_unit%ROWTYPE;
    v_has_new BOOLEAN := FALSE;
    v_mode TEXT;
    v_final_imei TEXT;
    v_final_gps_status TEXT;
    v_final_last_visit DATE;
    v_cnt_maint INT := 0;
    v_cnt_visit INT := 0;
    v_cnt_prio INT := 0;
    v_cnt_resp INT := 0;
    v_cnt_rt INT := 0;
    v_cnt_hist INT := 0;
    v_counts JSONB;
BEGIN
    IF v_old = '' OR v_new = '' OR v_old = v_new THEN
        RETURN jsonb_build_object(
            'success', false,
            'reason', 'invalid_or_same_number',
            'old_no', v_old,
            'new_no', v_new
        );
    END IF;

    -- Kunci baris lama (dan baris baru jika sudah ada) dalam transaksi ini
    SELECT * INTO v_old_row
    FROM public.m_facility_unit
    WHERE no_fasilitas = v_old
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'reason', 'old_not_found',
            'old_no', v_old,
            'new_no', v_new
        );
    END IF;

    SELECT * INTO v_new_row
    FROM public.m_facility_unit
    WHERE no_fasilitas = v_new
    FOR UPDATE;

    v_has_new := FOUND;

    IF NOT v_has_new THEN
        -- MODE 1: RENAME IN-PLACE (Ideal - 1 baris tetap utuh, hanya ganti primary key)
        v_mode := 'RENAME';
        v_final_imei := COALESCE(NULLIF(TRIM(v_old_row.imei_gps), ''), '');

        UPDATE public.m_facility_unit
        SET no_fasilitas = v_new,
            sync_uuid = COALESCE(v_uuid, sync_uuid),
            updated_at = timezone('utc'::text, now())
        WHERE no_fasilitas = v_old;
    ELSE
        -- MODE 2: MERGE (Jika v_new sudah terlanjur terbuat karena race condition / data double lama)
        v_mode := 'MERGE';

        v_final_imei := COALESCE(
            NULLIF(TRIM(v_new_row.imei_gps), ''),
            NULLIF(TRIM(v_old_row.imei_gps), ''),
            ''
        );
        v_final_gps_status := CASE
            WHEN NULLIF(TRIM(v_new_row.imei_gps), '') IS NOT NULL THEN COALESCE(v_new_row.gps_status, 'Normal')
            WHEN NULLIF(TRIM(v_old_row.imei_gps), '') IS NOT NULL THEN COALESCE(v_old_row.gps_status, 'Normal')
            ELSE COALESCE(v_new_row.gps_status, v_old_row.gps_status, 'Normal')
        END;
        v_final_last_visit := GREATEST(v_new_row.last_visit_date, v_old_row.last_visit_date);

        -- Hapus baris lama lebih dulu agar uq_m_facility_unit_sync_uuid tidak bentrok
        DELETE FROM public.m_facility_unit
        WHERE no_fasilitas = v_old;

        -- Perbarui baris baru dengan gabungan data operasional terbaik
        UPDATE public.m_facility_unit
        SET imei_gps = v_final_imei,
            gps_status = v_final_gps_status,
            last_visit_date = v_final_last_visit,
            sync_uuid = COALESCE(v_uuid, v_new_row.sync_uuid, v_old_row.sync_uuid),
            created_at = LEAST(v_new_row.created_at, v_old_row.created_at),
            updated_at = timezone('utc'::text, now())
        WHERE no_fasilitas = v_new;
    END IF;

    -- ========================================================================
    -- CASCADE UPDATE KE SELURUH TABEL TRANSAKSI & MONITORING
    -- ========================================================================

    -- A. Riwayat Pasang / Ganti / Cabut GPS (gps_maintenance)
    UPDATE public.gps_maintenance
    SET no_fasilitas = v_new
    WHERE no_fasilitas = v_old;
    GET DIAGNOSTICS v_cnt_maint = ROW_COUNT;

    -- B. Riwayat Visit Cek Fisik Unit (tr_visit_unit_check)
    UPDATE public.tr_visit_unit_check
    SET no_fasilitas = v_new
    WHERE no_fasilitas = v_old;
    GET DIAGNOSTICS v_cnt_visit = ROW_COUNT;

    -- C. Tiket Prioritas Unit (t_priority_action)
    IF v_mode = 'MERGE' AND EXISTS (
        SELECT 1 FROM public.t_priority_action
        WHERE entity_type = 'UNIT'
          AND entity_id = v_new
          AND is_fu = false
          AND source = 'AUTO_CALCULATE'
    ) THEN
        -- Hindari duplikat tiket AUTO_CALCULATE yang sama-sama masih open
        DELETE FROM public.t_priority_action
        WHERE entity_type = 'UNIT'
          AND entity_id = v_old
          AND is_fu = false
          AND source = 'AUTO_CALCULATE';
    END IF;

    UPDATE public.t_priority_action
    SET entity_id = v_new,
        updated_at = timezone('utc'::text, now())
    WHERE entity_type = 'UNIT'
      AND entity_id = v_old;
    GET DIAGNOSTICS v_cnt_prio = ROW_COUNT;

    -- D. Tanggapan Harian Monitoring GPS FAC (tr_gps_daily_responses)
    -- Cegah bentrok UNIQUE (response_date, no_fasilitas) jika mode MERGE
    DELETE FROM public.tr_gps_daily_responses old_r
    WHERE old_r.no_fasilitas = v_old
      AND EXISTS (
          SELECT 1 FROM public.tr_gps_daily_responses new_r
          WHERE new_r.no_fasilitas = v_new
            AND new_r.response_date = old_r.response_date
      );

    UPDATE public.tr_gps_daily_responses
    SET no_fasilitas = v_new,
        updated_at = timezone('utc'::text, now())
    WHERE no_fasilitas = v_old;
    GET DIAGNOSTICS v_cnt_resp = ROW_COUNT;

    -- E. Monitoring GPS Realtime & History McEasy (gps_realtime & gps_history)
    UPDATE public.gps_realtime
    SET no_fasilitas = v_new
    WHERE no_fasilitas = v_old;
    GET DIAGNOSTICS v_cnt_rt = ROW_COUNT;

    UPDATE public.gps_history
    SET no_fasilitas = v_new
    WHERE no_fasilitas = v_old;
    GET DIAGNOSTICS v_cnt_hist = ROW_COUNT;

    -- Catat ke Audit Log
    v_counts := jsonb_build_object(
        'gps_maintenance', v_cnt_maint,
        'tr_visit_unit_check', v_cnt_visit,
        't_priority_action', v_cnt_prio,
        'tr_gps_daily_responses', v_cnt_resp,
        'gps_realtime', v_cnt_rt,
        'gps_history', v_cnt_hist
    );

    INSERT INTO public.m_facility_rename_log (
        sync_uuid, old_no_fasilitas, new_no_fasilitas, mode,
        preserved_imei, affected_counts, source
    ) VALUES (
        COALESCE(v_uuid, v_old_row.sync_uuid),
        v_old, v_new, v_mode,
        NULLIF(v_final_imei, ''), v_counts, COALESCE(NULLIF(TRIM(p_source), ''), 'SHEET_SYNC')
    );

    RETURN jsonb_build_object(
        'success', true,
        'mode', v_mode,
        'old_no', v_old,
        'new_no', v_new,
        'sync_uuid', COALESCE(v_uuid, v_old_row.sync_uuid),
        'preserved_imei', v_final_imei,
        'affected_counts', v_counts
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.rename_or_merge_facility(TEXT, TEXT, TEXT, TEXT)
    TO anon, authenticated, service_role;

-- Reload schema cache PostgREST agar kolom sync_uuid & RPC langsung terbaca
NOTIFY pgrst, 'reload schema';
