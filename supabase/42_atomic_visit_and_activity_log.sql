-- ============================================================================
-- MIGRASI 42: TRANSAKSI ATOMIK VISIT FAC & SISTEM LOGGING AKTIVITAS / ERROR
-- File: supabase/42_atomic_visit_and_activity_log.sql
-- Purpose:
--   1. Membuat tabel public.sys_activity_log untuk mencatat jejak aktivitas user,
--      durasi tiap tahap, serta error/kegagalan sistem secara terstruktur.
--   2. Membuat RPC public.submit_visit_atomic(...) yang membungkus seluruh
--      operasi simpan Visit FAC (tr_laporan_visit, tr_visit_unit_check,
--      m_facility_unit, m_dealer, t_priority_action) ke dalam 1 transaksi DB
--      atomik (all-or-nothing) & idempoten berdasarkan visit_id.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. TABEL LOGGING AKTIVITAS & DETEKSI KEGAGALAN SISTEM (sys_activity_log)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sys_activity_log (
  log_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  trace_id      TEXT,
  nip           TEXT,
  user_name     TEXT,
  role          TEXT,
  module        TEXT NOT NULL,
  action        TEXT NOT NULL,
  step_name     TEXT,
  status        TEXT NOT NULL DEFAULT 'INFO',
  entity_id     TEXT,
  duration_ms   INT,
  error_code    TEXT,
  error_message TEXT,
  meta          JSONB NOT NULL DEFAULT '{}'::jsonb,
  device_info   TEXT
);

COMMENT ON TABLE public.sys_activity_log IS 'Log terstruktur aktivitas user, tahapan transaksi, dan pelacakan kegagalan sistem (audit & debugging)';

CREATE INDEX IF NOT EXISTS idx_sys_activity_log_created_at ON public.sys_activity_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sys_activity_log_trace_id   ON public.sys_activity_log (trace_id);
CREATE INDEX IF NOT EXISTS idx_sys_activity_log_nip        ON public.sys_activity_log (nip, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sys_activity_log_status     ON public.sys_activity_log (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sys_activity_log_module     ON public.sys_activity_log (module, action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sys_activity_log_entity_id  ON public.sys_activity_log (entity_id);

ALTER TABLE public.sys_activity_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sys_activity_log_insert_all" ON public.sys_activity_log;
CREATE POLICY "sys_activity_log_insert_all"
  ON public.sys_activity_log
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "sys_activity_log_select_all" ON public.sys_activity_log;
CREATE POLICY "sys_activity_log_select_all"
  ON public.sys_activity_log
  FOR SELECT
  TO anon, authenticated
  USING (true);

GRANT INSERT, SELECT ON public.sys_activity_log TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. RPC ATOMIK: public.submit_visit_atomic(...)
--    Seluruh proses database Visit FAC berjalan dalam 1 transaksi PostgreSQL.
--    Jika satu langkah gagal, seluruh perubahan otomatis di-ROLLBACK.
--    Idempoten: jika visit_id sudah pernah tersimpan, tidak terjadi duplikasi.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_visit_atomic(
  p_visit       JSONB,
  p_units       JSONB DEFAULT '[]'::jsonb,
  p_dealer_eval JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_today                DATE := (timezone('Asia/Jakarta', NOW()))::DATE;
  v_now                  TIMESTAMPTZ := NOW();
  v_visit_id             TEXT;
  v_nip                  TEXT;
  v_dealer_id            TEXT;
  v_dealer_name          TEXT;
  v_unit_item            JSONB;
  v_check_id             TEXT;
  v_no_fasilitas         TEXT;
  v_status_keb           TEXT;
  v_foto_url             TEXT;
  v_is_checked           BOOLEAN;
  v_is_done              BOOLEAN;
  v_tgl_komitmen_raw     TEXT;
  v_tgl_komitmen         DATE;
  v_units_inserted       INT := 0;
  v_units_updated        INT := 0;
  v_is_new_mitra         BOOLEAN := COALESCE((p_dealer_eval->>'is_new_mitra')::BOOLEAN, FALSE);
  v_is_mitra_g1_done     BOOLEAN := COALESCE((p_dealer_eval->>'is_mitra_group1_done')::BOOLEAN, FALSE);
  v_onb_rumah_done       BOOLEAN := COALESCE((p_dealer_eval->>'onb_rumah_done')::BOOLEAN, FALSE);
  v_onb_showroom_done    BOOLEAN := COALESCE((p_dealer_eval->>'onb_showroom_done')::BOOLEAN, FALSE);
  v_prev_rumah           BOOLEAN := FALSE;
  v_prev_showroom        BOOLEAN := FALSE;
  v_is_new_mitra_done    BOOLEAN := TRUE;
  v_is_dealer_solved     BOOLEAN := FALSE;
  v_remaining_urgent_cnt INT := 0;
  v_max_rem_score        INT := 0;
  v_dealer_score         INT := 0;
  v_dealer_level         TEXT := 'Normal';
  v_dealer_reason        TEXT := 'Selesai Dikunjungi Hari Ini';
BEGIN
  v_visit_id    := NULLIF(TRIM(COALESCE(p_visit->>'visit_id', '')), '');
  v_nip         := NULLIF(TRIM(COALESCE(p_visit->>'nip', '')), '');
  v_dealer_id   := NULLIF(TRIM(COALESCE(p_dealer_eval->>'dealer_id', '')), '');
  v_dealer_name := NULLIF(TRIM(COALESCE(p_visit->>'dealer_name', '')), '');

  IF v_visit_id IS NULL THEN
    RAISE EXCEPTION 'visit_id wajib diisi' USING ERRCODE = '22023';
  END IF;
  IF v_dealer_name IS NULL THEN
    RAISE EXCEPTION 'dealer_name wajib diisi' USING ERRCODE = '22023';
  END IF;

  -- Idempotency check: cegah duplikasi jika client melakukan retry untuk visit_id yang sama
  IF EXISTS (SELECT 1 FROM public.tr_laporan_visit WHERE visit_id = v_visit_id) THEN
    RETURN jsonb_build_object(
      'success', true,
      'visit_id', v_visit_id,
      'already_exists', true,
      'units_inserted', 0,
      'units_updated', 0
    );
  END IF;

  -- Validasi ketat payload unit sebelum menulis ke database
  IF p_units IS NOT NULL AND jsonb_typeof(p_units) = 'array' THEN
    FOR v_unit_item IN SELECT * FROM jsonb_array_elements(p_units)
    LOOP
      v_is_checked := COALESCE((v_unit_item->>'is_checked')::BOOLEAN, TRUE);
      v_status_keb := TRIM(COALESCE(v_unit_item->>'status_keberadaan', ''));
      v_foto_url   := TRIM(COALESCE(v_unit_item->>'foto_unit_url', ''));

      IF v_is_checked = FALSE THEN
        RAISE EXCEPTION 'Unit % belum diperiksa (is_checked = false)', COALESCE(v_unit_item->>'nopol', v_unit_item->>'no_fasilitas', '-')
          USING ERRCODE = '22023';
      END IF;

      IF (LOWER(v_status_keb) = 'ya' OR (LOWER(v_status_keb) LIKE '%terlihat%' AND LOWER(v_status_keb) NOT LIKE '%tidak%'))
         AND v_foto_url = '' THEN
        RAISE EXCEPTION 'Foto fisik unit % wajib terunggah sebelum simpan', COALESCE(v_unit_item->>'nopol', v_unit_item->>'no_fasilitas', '-')
          USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;

  -- A. INSERT HEADER KUNJUNGAN (tr_laporan_visit)
  INSERT INTO public.tr_laporan_visit (
    visit_id,
    nip,
    dealer_name,
    lokasi,
    bertemu_owner,
    owner_reason,
    stock,
    sales,
    issue_digi,
    issue_internal,
    issue_komp,
    total_unit,
    catatan_visit,
    tindak_lanjut_concern,
    lat,
    long,
    showroom_photo_url,
    onb_visit_rumah,
    onb_domisili_status,
    onb_domisili_lat,
    onb_domisili_long,
    onb_domisili_photo_url,
    onb_domisili_note,
    onb_visit_showroom,
    onb_showroom_status,
    onb_showroom_lat,
    onb_showroom_long,
    onb_showroom_note,
    stock_media_urls
  ) VALUES (
    v_visit_id,
    v_nip,
    v_dealer_name,
    COALESCE(NULLIF(TRIM(p_visit->>'lokasi'), ''), 'Showroom'),
    LEFT(COALESCE(p_visit->>'bertemu_owner', ''), 10),
    COALESCE(p_visit->>'owner_reason', '-'),
    COALESCE((p_visit->>'stock')::INT, 0),
    COALESCE((p_visit->>'sales')::INT, 0),
    COALESCE(p_visit->>'issue_digi', '-'),
    COALESCE(p_visit->>'issue_internal', '-'),
    COALESCE(p_visit->>'issue_komp', '-'),
    COALESCE((p_visit->>'total_unit')::INT, COALESCE(jsonb_array_length(p_units), 0)),
    COALESCE(p_visit->>'catatan_visit', '-'),
    COALESCE(p_visit->>'tindak_lanjut_concern', '-'),
    CASE WHEN NULLIF(p_visit->>'lat', '') IS NOT NULL THEN (p_visit->>'lat')::NUMERIC ELSE NULL END,
    CASE WHEN NULLIF(p_visit->>'long', '') IS NOT NULL THEN (p_visit->>'long')::NUMERIC ELSE NULL END,
    COALESCE(p_visit->>'showroom_photo_url', ''),
    COALESCE((p_visit->>'onb_visit_rumah')::BOOLEAN, FALSE),
    NULLIF(p_visit->>'onb_domisili_status', ''),
    CASE WHEN NULLIF(p_visit->>'onb_domisili_lat', '') IS NOT NULL THEN (p_visit->>'onb_domisili_lat')::NUMERIC ELSE NULL END,
    CASE WHEN NULLIF(p_visit->>'onb_domisili_long', '') IS NOT NULL THEN (p_visit->>'onb_domisili_long')::NUMERIC ELSE NULL END,
    NULLIF(p_visit->>'onb_domisili_photo_url', ''),
    NULLIF(p_visit->>'onb_domisili_note', ''),
    COALESCE((p_visit->>'onb_visit_showroom')::BOOLEAN, FALSE),
    NULLIF(p_visit->>'onb_showroom_status', ''),
    CASE WHEN NULLIF(p_visit->>'onb_showroom_lat', '') IS NOT NULL THEN (p_visit->>'onb_showroom_lat')::NUMERIC ELSE NULL END,
    CASE WHEN NULLIF(p_visit->>'onb_showroom_long', '') IS NOT NULL THEN (p_visit->>'onb_showroom_long')::NUMERIC ELSE NULL END,
    NULLIF(p_visit->>'onb_showroom_note', ''),
    COALESCE(p_visit->'stock_media_urls', '[]'::jsonb)
  );

  -- B. INSERT UNIT CHECK & UPDATE m_facility_unit + t_priority_action (UNIT)
  IF p_units IS NOT NULL AND jsonb_typeof(p_units) = 'array' THEN
    FOR v_unit_item IN SELECT * FROM jsonb_array_elements(p_units)
    LOOP
      v_check_id     := COALESCE(NULLIF(TRIM(v_unit_item->>'check_id'), ''), 'CHK-' || EXTRACT(EPOCH FROM clock_timestamp())::BIGINT || '-' || v_units_inserted);
      v_no_fasilitas := NULLIF(TRIM(COALESCE(v_unit_item->>'no_fasilitas', '')), '');
      v_is_done      := COALESCE((v_unit_item->>'is_done')::BOOLEAN, FALSE);
      v_tgl_komitmen_raw := NULLIF(TRIM(COALESCE(v_unit_item->>'tanggal_komitmen', '')), '');
      v_tgl_komitmen := CASE WHEN v_tgl_komitmen_raw IS NOT NULL THEN v_tgl_komitmen_raw::DATE ELSE NULL END;

      INSERT INTO public.tr_visit_unit_check (
        check_id,
        visit_id,
        dealer_name,
        no_fasilitas,
        nopol,
        unit_desc,
        status_keberadaan,
        kondisi_unit,
        foto_unit_url,
        catatan_unit,
        indikasi_unit,
        info_status_fasilitas,
        komitmen_pembayaran,
        tanggal_komitmen,
        ovd_plan
      ) VALUES (
        v_check_id,
        v_visit_id,
        v_dealer_name,
        COALESCE(v_no_fasilitas, ''),
        COALESCE(v_unit_item->>'nopol', ''),
        COALESCE(v_unit_item->>'unit_desc', ''),
        COALESCE(v_unit_item->>'status_keberadaan', ''),
        COALESCE(v_unit_item->>'kondisi_unit', 'Normal'),
        COALESCE(v_unit_item->>'foto_unit_url', ''),
        COALESCE(v_unit_item->>'catatan_unit', '-'),
        NULLIF(v_unit_item->>'indikasi_unit', ''),
        COALESCE(v_unit_item->'info_status_fasilitas', '[]'::jsonb),
        COALESCE(NULLIF(v_unit_item->>'komitmen_pembayaran', ''), 'Tidak Ada'),
        v_tgl_komitmen,
        NULLIF(v_unit_item->>'ovd_plan', '')
      );
      v_units_inserted := v_units_inserted + 1;

      IF v_no_fasilitas IS NOT NULL AND v_is_done THEN
        UPDATE public.m_facility_unit
        SET
          last_visit_date  = v_today,
          aging_visit_unit = 0,
          priority_level   = 'Normal',
          priority_score   = 0,
          priority_reason  = 'Kondisi Normal / Terjadwal Baik',
          updated_at       = v_now
        WHERE no_fasilitas = v_no_fasilitas;

        IF FOUND THEN
          v_units_updated := v_units_updated + 1;
        END IF;

        PERFORM public.mark_priority_fu(
          'UNIT',
          v_no_fasilitas,
          COALESCE(v_nip, 'PIC-FIELD'),
          v_visit_id,
          v_today
        );
      END IF;
    END LOOP;
  END IF;

  -- C. EVALUASI STATUS VALIDASI ONBOARDING (NEW MITRA) & SISA UNIT PRIORITAS
  IF v_is_new_mitra THEN
    SELECT
      COALESCE(BOOL_OR(COALESCE(onb_visit_rumah, FALSE)), FALSE),
      COALESCE(BOOL_OR(COALESCE(onb_visit_showroom, FALSE)), FALSE)
    INTO v_prev_rumah, v_prev_showroom
    FROM public.tr_laporan_visit
    WHERE LOWER(TRIM(dealer_name)) = LOWER(TRIM(v_dealer_name));

    v_onb_rumah_done    := v_onb_rumah_done OR v_prev_rumah;
    v_onb_showroom_done := v_onb_showroom_done OR v_prev_showroom;
    v_is_new_mitra_done := (v_onb_rumah_done AND v_onb_showroom_done);
  END IF;

  v_is_dealer_solved := CASE WHEN v_is_new_mitra THEN v_is_new_mitra_done ELSE v_is_mitra_g1_done END;

  SELECT
    COUNT(*)::INT,
    COALESCE(MAX(COALESCE(priority_score, 0)), 0)::INT
  INTO v_remaining_urgent_cnt, v_max_rem_score
  FROM public.m_facility_unit
  WHERE (
      LOWER(TRIM(dealer_name)) = LOWER(TRIM(v_dealer_name))
    )
    AND (last_visit_date IS NULL OR last_visit_date <> v_today)
    AND (
      priority_level IN ('Sangat Penting', 'Kritis', 'Penting', 'Moderat')
      OR COALESCE(priority_score, 0) > 0
    );

  -- D. UPDATE m_dealer SECARA ATOMIK
  IF v_is_new_mitra AND NOT v_is_new_mitra_done THEN
    v_dealer_score := GREATEST(1, v_max_rem_score);
    v_dealer_level := CASE v_dealer_score WHEN 3 THEN 'Sangat Penting' WHEN 2 THEN 'Penting' WHEN 1 THEN 'Moderat' ELSE 'Normal' END;
    v_dealer_reason := CASE
      WHEN v_onb_rumah_done THEN 'New Mitra (Validasi Showroom Belum Selesai)'
      WHEN v_onb_showroom_done THEN 'New Mitra (Validasi Rumah Belum Selesai)'
      ELSE 'New Mitra (Belum Ada Visit)'
    END;

    UPDATE public.m_dealer
    SET
      urgent_units_count     = v_remaining_urgent_cnt,
      priority_level         = v_dealer_level,
      priority_score         = v_dealer_score,
      priority_reason        = v_dealer_reason,
      onb_rumah_validated    = v_onb_rumah_done,
      onb_showroom_validated = v_onb_showroom_done,
      updated_at             = v_now
    WHERE (v_dealer_id IS NOT NULL AND dealer_id = v_dealer_id)
       OR LOWER(TRIM(dealer_name)) = LOWER(TRIM(v_dealer_name));

  ELSIF v_is_dealer_solved THEN
    v_dealer_score := CASE WHEN v_remaining_urgent_cnt > 0 THEN GREATEST(1, v_max_rem_score) ELSE 0 END;
    v_dealer_level := CASE v_dealer_score WHEN 3 THEN 'Sangat Penting' WHEN 2 THEN 'Penting' WHEN 1 THEN 'Moderat' ELSE 'Normal' END;
    v_dealer_reason := CASE
      WHEN v_remaining_urgent_cnt > 0 THEN 'Selesai Visit Mitra, ' || v_remaining_urgent_cnt || ' unit belum clear'
      ELSE 'Selesai Dikunjungi Hari Ini'
    END;

    UPDATE public.m_dealer
    SET
      last_visit_date        = v_today,
      aging_visit_mitra      = 0,
      urgent_units_count     = v_remaining_urgent_cnt,
      priority_level         = v_dealer_level,
      priority_score         = v_dealer_score,
      priority_reason        = v_dealer_reason,
      onb_rumah_validated    = CASE WHEN v_is_new_mitra THEN TRUE ELSE onb_rumah_validated END,
      onb_showroom_validated = CASE WHEN v_is_new_mitra THEN TRUE ELSE onb_showroom_validated END,
      updated_at             = v_now
    WHERE (v_dealer_id IS NOT NULL AND dealer_id = v_dealer_id)
       OR LOWER(TRIM(dealer_name)) = LOWER(TRIM(v_dealer_name));

  ELSE
    UPDATE public.m_dealer
    SET
      urgent_units_count = v_remaining_urgent_cnt,
      updated_at         = v_now
    WHERE (v_dealer_id IS NOT NULL AND dealer_id = v_dealer_id)
       OR LOWER(TRIM(dealer_name)) = LOWER(TRIM(v_dealer_name));
  END IF;

  -- E. RESOLVE TIKET DEALER DI t_priority_action
  IF v_is_dealer_solved THEN
    PERFORM public.mark_priority_fu(
      'DEALER',
      v_dealer_name,
      COALESCE(v_nip, 'PIC-FIELD'),
      v_visit_id,
      v_today
    );
  ELSIF v_is_mitra_g1_done THEN
    UPDATE public.t_priority_action
    SET
      is_fu       = true,
      fu_at       = v_now,
      fu_by       = COALESCE(v_nip, 'PIC-FIELD'),
      fu_visit_id = v_visit_id,
      updated_at  = v_now
    WHERE is_fu = false
      AND entity_type = 'DEALER'
      AND source = 'MANUAL_SUPERVISOR'
      AND LOWER(TRIM(entity_name)) = LOWER(TRIM(v_dealer_name));
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'visit_id', v_visit_id,
    'already_exists', false,
    'units_inserted', v_units_inserted,
    'units_updated', v_units_updated,
    'remaining_urgent_units', v_remaining_urgent_cnt,
    'dealer_solved', v_is_dealer_solved
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_visit_atomic(JSONB, JSONB, JSONB) TO anon, authenticated, service_role;

-- Reload PostgREST schema cache agar tabel & RPC langsung aktif
NOTIFY pgrst, 'reload schema';
