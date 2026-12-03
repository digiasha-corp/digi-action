
-- ============================================================================
-- MIGRASI 40: MODUL MD (PRIORITY VISIT MD, FORM VISIT MD, ASSIGN & INTEGRASI)
-- Purpose:
--   1. Menambahkan kolom tracking & skoring khusus MD pada public.m_dealer
--      agar perhitungan Aging Visit MD terpisah independen dari FAC.
--   2. Menambahkan kolom target_division ('FAC' | 'MD' | 'BOTH') pada
--      public.t_priority_action untuk mendukung Assign Concern ke FAC / MD.
--   3. Membuat tabel fisik public.tr_visit_md untuk menyimpan laporan
--      Form Visit MD (Aktivitas Maintain & Onboarding/Rekruitment Mitra).
--   4. Memperluas public.tr_onboarding_log dengan status_pipeline
--      ('Penawaran' | 'Coll Doc' | 'Survey' | 'Done' | 'Cancel') & metadata MD.
--   5. Memperbarui fungsi public.recalculate_all_priorities() dengan aturan
--      Priority Visit MD:
--        - Aging Visit Dealer MD > 15 hari -> Sangat Penting (Skor 3)
--        - Aging Visit Dealer MD > 10 hari -> Penting (Skor 2)
--        - Aging Visit Dealer MD > 5 hari  -> Moderat (Skor 1)
-- ============================================================================

-- 1. TAMBAH KOLOM KHUSUS MD PADA public.m_dealer
ALTER TABLE public.m_dealer
  ADD COLUMN IF NOT EXISTS last_visit_md_date DATE,
  ADD COLUMN IF NOT EXISTS aging_visit_md INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS priority_md_score INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS priority_md_level TEXT DEFAULT 'Normal',
  ADD COLUMN IF NOT EXISTS priority_md_reason TEXT DEFAULT 'Normal';

-- 2. TAMBAH KOLOM target_division PADA public.t_priority_action
ALTER TABLE public.t_priority_action
  ADD COLUMN IF NOT EXISTS target_division TEXT DEFAULT 'FAC';

UPDATE public.t_priority_action
SET target_division = 'FAC'
WHERE target_division IS NULL;

CREATE INDEX IF NOT EXISTS idx_priority_action_division
  ON public.t_priority_action (target_division, is_fu, priority_score DESC);

-- 3. PERLUAS KOLOM PIPELINE PADA public.tr_onboarding_log
ALTER TABLE public.tr_onboarding_log
  ADD COLUMN IF NOT EXISTS status_pipeline TEXT DEFAULT 'Penawaran',
  ADD COLUMN IF NOT EXISTS cabang TEXT,
  ADD COLUMN IF NOT EXISTS cover_area_id UUID,
  ADD COLUMN IF NOT EXISTS bertemu_dengan TEXT,
  ADD COLUMN IF NOT EXISTS status_proses TEXT,
  ADD COLUMN IF NOT EXISTS kendala_onboarding TEXT,
  ADD COLUMN IF NOT EXISTS plan_selanjutnya TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 4. BUAT TABEL FISIK public.tr_visit_md (LOG AKTIVITAS FORM VISIT MD)
CREATE TABLE IF NOT EXISTS public.tr_visit_md (
  visit_md_id TEXT PRIMARY KEY,
  nip TEXT,
  cabang TEXT,
  jenis_aktivitas TEXT NOT NULL,                  -- 'Maintain' | 'Onboarding'
  dealer_id TEXT,
  dealer_name TEXT NOT NULL,                      -- Nama Mitra (Maintain) / Nama Calon Mitra (Onboarding)
  bertemu_dengan TEXT,                            -- 'Owner' | 'Penanggung Jawab' | 'Keluarga' | 'Pekerja' | 'Tidak ada'

  -- Segmen 1-3: Khusus Onboarding (New / Existing Database)
  jenis_calon_mitra TEXT,                         -- 'New' | 'Existing Database'
  onboarding_id TEXT,                             -- Relasi ke tr_onboarding_log.onboarding_id
  penanggung_jawab TEXT,
  usaha_lat NUMERIC,
  usaha_long NUMERIC,
  foto_tempat_usaha_url TEXT,
  tujuan_kunjungan TEXT,                          -- 'Penawaran' | 'Coll Doc' | 'Survey'
  status_proses_onboarding TEXT,
  kendala_onboarding TEXT,
  plan_selanjutnya TEXT,

  -- Segmen 4: Khusus Maintain (Kondisi & Potensi Bisnis Mitra)
  segmen4_no_info BOOLEAN DEFAULT FALSE,
  stock_kunjungan INT DEFAULT 0,
  stock_idle_bpkb INT DEFAULT 0,
  penjualan_cash INT DEFAULT 0,
  penjualan_credit_po INT DEFAULT 0,
  sf_kompetitor_aktif TEXT,
  unit_baru_bulan_ini JSONB DEFAULT '[]'::jsonb,  -- Array multi-tag Merk_Type_Tahun
  potensi_sales TEXT,
  potensi_sales_lainnya TEXT,

  -- Segmen 5: Khusus Maintain (Status Kontrak / Aset Aktif)
  segmen5_no_info BOOLEAN DEFAULT FALSE,
  kontrak_aktif_status JSONB DEFAULT '[]'::jsonb, -- Array status aset aktif yang diisi MD

  -- Segmen 6: Bukti Lapangan & Rekap WA
  selfie_photo_url TEXT,
  visit_lat NUMERIC,
  visit_long NUMERIC,
  wa_summary_text TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tr_visit_md_created_at ON public.tr_visit_md (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tr_visit_md_nip ON public.tr_visit_md (nip, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tr_visit_md_dealer ON public.tr_visit_md (dealer_name, jenis_aktivitas);

-- Kebijakan Akses & Grant untuk tr_visit_md
ALTER TABLE public.tr_visit_md DISABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.tr_visit_md TO anon, authenticated, service_role;

-- 5. UPDATE FUNGSI TERPUSAT public.recalculate_all_priorities() (FAC + MD)
CREATE OR REPLACE FUNCTION public.recalculate_all_priorities()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_today DATE := (timezone('Asia/Jakarta', NOW()))::DATE;
  v_units_updated INT := 0;
  v_dealers_updated INT := 0;
  v_dealers_md_updated INT := 0;
  v_tickets_upgraded INT := 0;
  v_tickets_inserted INT := 0;
  v_active_tasks INT := 0;
  v_log_error TEXT := NULL;
  rec RECORD;
  v_existing_id UUID;
  v_existing_score INT;
  v_existing_level TEXT;
  v_existing_reason TEXT;
BEGIN

  -- --------------------------------------------------------------------------
  -- A. EVALUASI DAN UPDATE PRIORITAS UNIT FASILITAS FAC (m_facility_unit)
  -- --------------------------------------------------------------------------
  WITH unit_calc AS (
    SELECT
      u.no_fasilitas,
      GREATEST(0, (v_today - COALESCE(u.last_visit_date, (v_today - (COALESCE(u.lifetime_days, 0) || ' days')::INTERVAL)::DATE, v_today))) AS calc_aging_visit,
      c.concern_urgency,
      c.concern_note,
      (u.jto_date IS NOT NULL AND u.jto_date >= v_today AND u.jto_date <= (v_today + INTERVAL '3 days')::DATE) AS is_h3_jto,
      (COALESCE(u.gps_status, '') ILIKE '%Tidak Pasang%') AS is_tidak_pasang,
      (LENGTH(REGEXP_REPLACE(COALESCE(u.imei_gps, ''), '\D', '', 'g')) >= 6) AS is_gps_installed,
      (UPPER(COALESCE(u.contract_status, '')) LIKE '%LIVE%' OR UPPER(COALESCE(u.contract_status, '')) LIKE '%EXTEND%') AS is_live_or_extend,
      (UPPER(COALESCE(u.contract_status, '')) LIKE '%EXPIRED%' AND LENGTH(REGEXP_REPLACE(COALESCE(u.imei_gps, ''), '\D', '', 'g')) >= 6) AS is_expired_with_gps,
      (
        UPPER(COALESCE(u.contract_status, '')) LIKE '%LIVE%'
        OR UPPER(COALESCE(u.contract_status, '')) LIKE '%EXTEND%'
        OR (UPPER(COALESCE(u.contract_status, '')) LIKE '%EXPIRED%' AND LENGTH(REGEXP_REPLACE(COALESCE(u.imei_gps, ''), '\D', '', 'g')) >= 6)
      ) AS is_eligible,
      (COALESCE(d.productivity, '') ILIKE '%Closed%' OR COALESCE(d.productivity, '') ILIKE '%Dormant%') AS is_dealer_closed_or_dormant,
      COALESCE(vt.is_offline, false) AS is_gps_offline,
      COALESCE(vt.is_low_battery, false) AS is_gps_low_battery,
      COALESCE(vt.is_out_of_geofence, false) AS is_gps_geser,
      COALESCE(vt.has_removal_alert, false) AS is_gps_pelepasan
    FROM m_facility_unit u
    LEFT JOIN m_dealer d ON LOWER(TRIM(u.dealer_name)) = LOWER(TRIM(d.dealer_name))
    LEFT JOIN LATERAL (
      SELECT t.is_offline, t.is_low_battery, t.is_out_of_geofence, t.has_removal_alert, t.removal_alert_at
      FROM public.gps_realtime t
      WHERE LENGTH(REGEXP_REPLACE(COALESCE(u.imei_gps, ''), '\D', '', 'g')) >= 6
        AND REGEXP_REPLACE(COALESCE(t.imei, ''), '\D', '', 'g') = REGEXP_REPLACE(COALESCE(u.imei_gps, ''), '\D', '', 'g')
      ORDER BY t.synced_at DESC
      LIMIT 1
    ) vt ON true
    LEFT JOIN (
      SELECT
        REGEXP_REPLACE(UPPER(TRIM(COALESCE(entity_id, ''))), '[\s\-_.]', '', 'g') AS unit_fasilitas_clean,
        priority_level AS concern_urgency,
        action_reason AS concern_note,
        ROW_NUMBER() OVER(PARTITION BY REGEXP_REPLACE(UPPER(TRIM(COALESCE(entity_id, ''))), '[\s\-_.]', '', 'g') ORDER BY created_at DESC) AS rn
      FROM t_priority_action
      WHERE is_fu = false
        AND source = 'MANUAL_SUPERVISOR'
        AND entity_type = 'UNIT'
        AND COALESCE(target_division, 'FAC') IN ('FAC', 'BOTH')
    ) c ON (
      REGEXP_REPLACE(UPPER(TRIM(u.no_fasilitas)), '[\s\-_.]', '', 'g') = c.unit_fasilitas_clean
      AND c.unit_fasilitas_clean <> ''
    ) AND c.rn = 1
  ),
  unit_scored AS (
    SELECT
      u.no_fasilitas,
      uc.calc_aging_visit,
      CASE
        WHEN NOT uc.is_eligible AND uc.concern_urgency IS NULL THEN 0
        WHEN uc.is_dealer_closed_or_dormant AND uc.concern_urgency IS NULL THEN 0
        WHEN uc.concern_urgency = 'Sangat Penting' THEN 3
        WHEN COALESCE(u.overdue_days, 0) IN (3, 6, 9) THEN 3
        WHEN COALESCE(u.overdue_days, 0) > 11 AND uc.calc_aging_visit > 3 THEN 3
        WHEN uc.is_gps_offline THEN 3
        WHEN uc.is_gps_pelepasan THEN 3
        WHEN uc.is_gps_geser AND uc.calc_aging_visit >= 14 THEN 3
        WHEN NOT uc.is_gps_geser AND uc.calc_aging_visit > 21 THEN 3
        WHEN uc.concern_urgency = 'Penting' THEN 2
        WHEN uc.is_gps_geser AND uc.calc_aging_visit >= 7 THEN 2
        WHEN uc.is_gps_low_battery THEN 2
        WHEN uc.is_expired_with_gps THEN 2
        WHEN uc.is_live_or_extend AND NOT uc.is_gps_installed AND NOT uc.is_tidak_pasang THEN 2
        WHEN uc.is_h3_jto AND uc.calc_aging_visit > 4 THEN 2
        WHEN NOT uc.is_gps_geser AND uc.calc_aging_visit >= 15 THEN 2
        WHEN uc.concern_urgency = 'Moderat' THEN 1
        WHEN NOT uc.is_gps_geser AND uc.calc_aging_visit >= 8 THEN 1
        WHEN COALESCE(u.aging_gps_maint, 0) > 30 THEN 1
        ELSE 0
      END AS calc_score,
      CASE
        WHEN NOT uc.is_eligible AND uc.concern_urgency IS NULL THEN 'Normal'
        WHEN uc.is_dealer_closed_or_dormant AND uc.concern_urgency IS NULL THEN 'Normal (Mitra Closed / Dormant)'
        WHEN uc.concern_urgency = 'Sangat Penting' THEN 'Concern: ' || COALESCE(uc.concern_note, '-')
        WHEN COALESCE(u.overdue_days, 0) IN (3, 6, 9) THEN 'Pengantaran SP (OVD 3/6/9 hr)'
        WHEN COALESCE(u.overdue_days, 0) > 11 AND uc.calc_aging_visit > 3 THEN 'OVD > 11 hr & Aging Visit > 3 hr'
        WHEN uc.is_gps_offline THEN 'Anomali GPS: Offline'
        WHEN uc.is_gps_pelepasan THEN 'Anomali GPS: Pelepasan'
        WHEN uc.is_gps_geser AND uc.calc_aging_visit >= 14 THEN 'Unit GPS Geser (Belum Dikunjungi >= 14 hr)'
        WHEN NOT uc.is_gps_geser AND uc.calc_aging_visit > 21 THEN 'Aging Visit Unit > 21 hr'
        WHEN uc.concern_urgency = 'Penting' THEN 'Concern: ' || COALESCE(uc.concern_note, '-')
        WHEN uc.is_gps_geser AND uc.calc_aging_visit >= 7 THEN 'Unit GPS Geser (Belum Dikunjungi >= 7 hr)'
        WHEN uc.is_gps_low_battery THEN 'Anomali GPS: Baterai Lemah'
        WHEN uc.is_expired_with_gps THEN 'GPS Belum Dilepas (Kontrak Expired)'
        WHEN uc.is_live_or_extend AND NOT uc.is_gps_installed AND NOT uc.is_tidak_pasang THEN 'GPS Belum Pasang'
        WHEN uc.is_h3_jto AND uc.calc_aging_visit > 4 THEN 'H-3 JTO & Aging Visit > 4 hr'
        WHEN NOT uc.is_gps_geser AND uc.calc_aging_visit >= 15 THEN 'Aging Visit Unit 15-21 hr'
        WHEN uc.concern_urgency = 'Moderat' THEN 'Concern: ' || COALESCE(uc.concern_note, '-')
        WHEN NOT uc.is_gps_geser AND uc.calc_aging_visit >= 8 THEN 'Aging Visit Unit 8-14 hr'
        WHEN COALESCE(u.aging_gps_maint, 0) > 30 THEN 'Aging Maintenance GPS > 30 hr'
        ELSE 'Normal'
      END AS calc_reason
    FROM m_facility_unit u
    JOIN unit_calc uc ON u.no_fasilitas = uc.no_fasilitas
  )
  UPDATE m_facility_unit u
  SET
    aging_visit_unit = us.calc_aging_visit,
    priority_score = us.calc_score,
    priority_level = CASE us.calc_score
      WHEN 3 THEN 'Sangat Penting'
      WHEN 2 THEN 'Penting'
      WHEN 1 THEN 'Moderat'
      ELSE 'Normal'
    END,
    priority_reason = us.calc_reason,
    updated_at = NOW()
  FROM unit_scored us
  WHERE u.no_fasilitas = us.no_fasilitas;

  GET DIAGNOSTICS v_units_updated = ROW_COUNT;

  -- --------------------------------------------------------------------------
  -- B. EVALUASI DAN UPDATE PRIORITAS MITRA DEALER FAC & MD (m_dealer)
  -- --------------------------------------------------------------------------
  WITH dealer_unit_agg AS (
    SELECT
      LOWER(TRIM(u.dealer_name)) AS dealer_name_clean,
      COUNT(*) FILTER (WHERE u.priority_score > 0) AS urgent_units_count
    FROM m_facility_unit u
    GROUP BY LOWER(TRIM(u.dealer_name))
  ),
  dealer_calc AS (
    SELECT
      d.dealer_id,
      GREATEST(0, (v_today - COALESCE(d.last_visit_date, (v_today - INTERVAL '90 days')::DATE))) AS calc_aging_fac,
      GREATEST(0, (v_today - COALESCE(d.last_visit_md_date, d.tanggal_kerjasama, (v_today - INTERVAL '30 days')::DATE))) AS calc_aging_md,
      cfac.concern_urgency AS concern_fac_urgency,
      cfac.concern_note AS concern_fac_note,
      cmd.concern_urgency AS concern_md_urgency,
      cmd.concern_note AS concern_md_note
    FROM m_dealer d
    LEFT JOIN (
      SELECT
        REGEXP_REPLACE(UPPER(TRIM(COALESCE(entity_id, ''))), '[\s\-_.]', '', 'g') AS dealer_id_clean,
        priority_level AS concern_urgency,
        action_reason AS concern_note,
        ROW_NUMBER() OVER(PARTITION BY REGEXP_REPLACE(UPPER(TRIM(COALESCE(entity_id, ''))), '[\s\-_.]', '', 'g') ORDER BY created_at DESC) AS rn
      FROM t_priority_action
      WHERE is_fu = false
        AND source = 'MANUAL_SUPERVISOR'
        AND entity_type = 'DEALER'
        AND COALESCE(target_division, 'FAC') IN ('FAC', 'BOTH')
    ) cfac ON (
      REGEXP_REPLACE(UPPER(TRIM(d.dealer_id)), '[\s\-_.]', '', 'g') = cfac.dealer_id_clean
      AND cfac.dealer_id_clean <> ''
    ) AND cfac.rn = 1
    LEFT JOIN (
      SELECT
        REGEXP_REPLACE(UPPER(TRIM(COALESCE(entity_id, ''))), '[\s\-_.]', '', 'g') AS dealer_id_clean,
        priority_level AS concern_urgency,
        action_reason AS concern_note,
        ROW_NUMBER() OVER(PARTITION BY REGEXP_REPLACE(UPPER(TRIM(COALESCE(entity_id, ''))), '[\s\-_.]', '', 'g') ORDER BY created_at DESC) AS rn
      FROM t_priority_action
      WHERE is_fu = false
        AND source = 'MANUAL_SUPERVISOR'
        AND entity_type = 'DEALER'
        AND COALESCE(target_division, 'FAC') IN ('MD', 'BOTH')
    ) cmd ON (
      REGEXP_REPLACE(UPPER(TRIM(d.dealer_id)), '[\s\-_.]', '', 'g') = cmd.dealer_id_clean
      AND cmd.dealer_id_clean <> ''
    ) AND cmd.rn = 1
  ),
  final_dealer_scored AS (
    SELECT
      d.dealer_id,
      dc.calc_aging_fac,
      dc.calc_aging_md,
      COALESCE(dua.urgent_units_count, 0) AS urgent_units_count,
      -- Skor FAC
      CASE
        WHEN (COALESCE(d.productivity, '') ILIKE '%Closed%' OR COALESCE(d.productivity, '') ILIKE '%Dormant%') AND dc.concern_fac_urgency IS NULL THEN 0
        WHEN dc.concern_fac_urgency = 'Sangat Penting' THEN 3
        WHEN dc.calc_aging_fac >= 61 THEN 3
        WHEN dc.concern_fac_urgency = 'Penting' THEN 2
        WHEN dc.calc_aging_fac >= 31 THEN 2
        WHEN dc.concern_fac_urgency = 'Moderat' THEN 1
        WHEN dc.calc_aging_fac >= 21 THEN 1
        ELSE 0
      END AS fac_score,
      CASE
        WHEN (COALESCE(d.productivity, '') ILIKE '%Closed%' OR COALESCE(d.productivity, '') ILIKE '%Dormant%') AND dc.concern_fac_urgency IS NULL THEN 'Normal (Mitra Closed / Dormant)'
        WHEN dc.concern_fac_urgency IS NOT NULL THEN 'Concern Mitra: ' || COALESCE(dc.concern_fac_note, '-')
        WHEN dc.calc_aging_fac >= 61 THEN 'Aging Visit Mitra >= 61 hr'
        WHEN dc.calc_aging_fac >= 31 THEN 'Aging Visit Mitra >= 31 hr'
        WHEN dc.calc_aging_fac >= 21 THEN 'Aging Visit Mitra >= 21 hr'
        ELSE 'Normal'
      END AS fac_reason,
      -- Skor MD (> 15 Sangat Penting, > 10 Penting, > 5 Moderat)
      CASE
        WHEN (COALESCE(d.productivity, '') ILIKE '%Closed%' OR COALESCE(d.productivity, '') ILIKE '%Dormant%') AND dc.concern_md_urgency IS NULL THEN 0
        WHEN dc.concern_md_urgency = 'Sangat Penting' THEN 3
        WHEN dc.calc_aging_md > 15 THEN 3
        WHEN dc.concern_md_urgency = 'Penting' THEN 2
        WHEN dc.calc_aging_md > 10 THEN 2
        WHEN dc.concern_md_urgency = 'Moderat' THEN 1
        WHEN dc.calc_aging_md > 5 THEN 1
        ELSE 0
      END AS md_score,
      CASE
        WHEN (COALESCE(d.productivity, '') ILIKE '%Closed%' OR COALESCE(d.productivity, '') ILIKE '%Dormant%') AND dc.concern_md_urgency IS NULL THEN 'Normal (Mitra Closed / Dormant)'
        WHEN dc.concern_md_urgency IS NOT NULL THEN 'Concern MD: ' || COALESCE(dc.concern_md_note, '-')
        WHEN dc.calc_aging_md > 15 THEN 'Aging Visit Dealer MD > 15 hr'
        WHEN dc.calc_aging_md > 10 THEN 'Aging Visit Dealer MD > 10 hr'
        WHEN dc.calc_aging_md > 5 THEN 'Aging Visit Dealer MD > 5 hr'
        ELSE 'Normal'
      END AS md_reason
    FROM m_dealer d
    JOIN dealer_calc dc ON d.dealer_id = dc.dealer_id
    LEFT JOIN dealer_unit_agg dua ON LOWER(TRIM(d.dealer_name)) = dua.dealer_name_clean
  )
  UPDATE m_dealer d
  SET
    aging_visit_mitra = fds.calc_aging_fac,
    urgent_units_count = fds.urgent_units_count,
    priority_score = fds.fac_score,
    priority_level = CASE fds.fac_score
      WHEN 3 THEN 'Sangat Penting'
      WHEN 2 THEN 'Penting'
      WHEN 1 THEN 'Moderat'
      ELSE 'Normal'
    END,
    priority_reason = fds.fac_reason,
    aging_visit_md = fds.calc_aging_md,
    priority_md_score = fds.md_score,
    priority_md_level = CASE fds.md_score
      WHEN 3 THEN 'Sangat Penting'
      WHEN 2 THEN 'Penting'
      WHEN 1 THEN 'Moderat'
      ELSE 'Normal'
    END,
    priority_md_reason = fds.md_reason,
    updated_at = NOW()
  FROM final_dealer_scored fds
  WHERE d.dealer_id = fds.dealer_id;

  GET DIAGNOSTICS v_dealers_updated = ROW_COUNT;
  v_dealers_md_updated := v_dealers_updated;

  -- --------------------------------------------------------------------------
  -- C. ANTREAN TIKET TERPADU (t_priority_action) - FAC & MD
  -- --------------------------------------------------------------------------
  BEGIN
    -- C.1. Tiket Dealer FAC
    FOR rec IN
      SELECT d.dealer_id, d.dealer_name, d.cabang, d.priority_level, d.priority_score, d.priority_reason
      FROM m_dealer d WHERE d.priority_score > 0
    LOOP
      v_existing_id := NULL;
      SELECT action_id, priority_score, priority_level, action_reason
      INTO v_existing_id, v_existing_score, v_existing_level, v_existing_reason
      FROM t_priority_action
      WHERE entity_type = 'DEALER'
        AND entity_id = rec.dealer_id
        AND is_fu = false
        AND source = 'AUTO_CALCULATE'
        AND COALESCE(target_division, 'FAC') = 'FAC'
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        IF v_existing_score <> rec.priority_score OR v_existing_level <> rec.priority_level OR v_existing_reason <> rec.priority_reason THEN
          UPDATE t_priority_action
          SET priority_level = rec.priority_level,
              priority_score = rec.priority_score,
              action_reason = rec.priority_reason,
              cabang = COALESCE(rec.cabang, cabang),
              updated_at = NOW()
          WHERE action_id = v_existing_id;
          v_tickets_upgraded := v_tickets_upgraded + 1;
        END IF;
      ELSE
        INSERT INTO t_priority_action (
          action_id, source, assigned_by, target_division, entity_type, entity_id, entity_name, cabang,
          priority_level, priority_score, action_reason, is_fu, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), 'AUTO_CALCULATE', 'SYSTEM', 'FAC', 'DEALER', rec.dealer_id, rec.dealer_name, rec.cabang,
          rec.priority_level, rec.priority_score, rec.priority_reason, false, NOW(), NOW()
        );
        v_tickets_inserted := v_tickets_inserted + 1;
      END IF;
    END LOOP;

    -- C.2. Tiket Unit FAC
    FOR rec IN
      SELECT u.no_fasilitas, u.nopol, u.unit, COALESCE(d.cabang, '-') AS cabang, u.dealer_name,
             u.priority_level, u.priority_score, u.priority_reason
      FROM m_facility_unit u
      LEFT JOIN m_dealer d ON LOWER(TRIM(u.dealer_name)) = LOWER(TRIM(d.dealer_name))
      WHERE u.priority_score > 0
    LOOP
      v_existing_id := NULL;
      SELECT action_id, priority_score, priority_level, action_reason
      INTO v_existing_id, v_existing_score, v_existing_level, v_existing_reason
      FROM t_priority_action
      WHERE entity_type = 'UNIT'
        AND entity_id = rec.no_fasilitas
        AND is_fu = false
        AND source = 'AUTO_CALCULATE'
        AND COALESCE(target_division, 'FAC') = 'FAC'
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        IF v_existing_score <> rec.priority_score OR v_existing_level <> rec.priority_level OR v_existing_reason <> rec.priority_reason THEN
          UPDATE t_priority_action
          SET priority_level = rec.priority_level,
              priority_score = rec.priority_score,
              action_reason = rec.priority_reason,
              notes = 'Mitra: ' || COALESCE(rec.dealer_name, '-') || ' | ' || COALESCE(rec.priority_reason, '-'),
              cabang = COALESCE(rec.cabang, cabang),
              updated_at = NOW()
          WHERE action_id = v_existing_id;
          v_tickets_upgraded := v_tickets_upgraded + 1;
        END IF;
      ELSE
        INSERT INTO t_priority_action (
          action_id, source, assigned_by, target_division, entity_type, entity_id, entity_name, cabang,
          priority_level, priority_score, action_reason, notes, is_fu, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), 'AUTO_CALCULATE', 'SYSTEM', 'FAC', 'UNIT', rec.no_fasilitas,
          rec.nopol || ' (' || COALESCE(rec.unit, '-') || ')', rec.cabang,
          rec.priority_level, rec.priority_score, rec.priority_reason,
          'Mitra: ' || COALESCE(rec.dealer_name, '-') || ' | ' || COALESCE(rec.priority_reason, '-'),
          false, NOW(), NOW()
        );
        v_tickets_inserted := v_tickets_inserted + 1;
      END IF;
    END LOOP;

    -- C.3. Tiket Dealer MD
    FOR rec IN
      SELECT d.dealer_id, d.dealer_name, d.cabang, d.priority_md_level, d.priority_md_score, d.priority_md_reason
      FROM m_dealer d WHERE d.priority_md_score > 0
    LOOP
      v_existing_id := NULL;
      SELECT action_id, priority_score, priority_level, action_reason
      INTO v_existing_id, v_existing_score, v_existing_level, v_existing_reason
      FROM t_priority_action
      WHERE entity_type = 'DEALER'
        AND entity_id = rec.dealer_id
        AND is_fu = false
        AND source = 'AUTO_CALCULATE'
        AND target_division = 'MD'
      LIMIT 1;

      IF v_existing_id IS NOT NULL THEN
        IF v_existing_score <> rec.priority_md_score OR v_existing_level <> rec.priority_md_level OR v_existing_reason <> rec.priority_md_reason THEN
          UPDATE t_priority_action
          SET priority_level = rec.priority_md_level,
              priority_score = rec.priority_md_score,
              action_reason = rec.priority_md_reason,
              cabang = COALESCE(rec.cabang, cabang),
              updated_at = NOW()
          WHERE action_id = v_existing_id;
          v_tickets_upgraded := v_tickets_upgraded + 1;
        END IF;
      ELSE
        INSERT INTO t_priority_action (
          action_id, source, assigned_by, target_division, entity_type, entity_id, entity_name, cabang,
          priority_level, priority_score, action_reason, is_fu, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), 'AUTO_CALCULATE', 'SYSTEM', 'MD', 'DEALER', rec.dealer_id, rec.dealer_name, rec.cabang,
          rec.priority_md_level, rec.priority_md_score, rec.priority_md_reason, false, NOW(), NOW()
        );
        v_tickets_inserted := v_tickets_inserted + 1;
      END IF;
    END LOOP;

    -- C.4. Auto-Clear Tiket FAC & MD yang Sudah Normal
    UPDATE t_priority_action
    SET is_fu = true,
        fu_by = 'AUTO_CLEAR',
        notes = 'Otomatis selesai: status FAC sudah Normal atau Closed',
        updated_at = NOW()
    WHERE is_fu = false
      AND source = 'AUTO_CALCULATE'
      AND entity_type = 'DEALER'
      AND COALESCE(target_division, 'FAC') = 'FAC'
      AND entity_id IN (SELECT dealer_id FROM m_dealer WHERE priority_score = 0);

    UPDATE t_priority_action
    SET is_fu = true,
        fu_by = 'AUTO_CLEAR',
        notes = 'Otomatis selesai: status Unit FAC sudah Normal atau Closed',
        updated_at = NOW()
    WHERE is_fu = false
      AND source = 'AUTO_CALCULATE'
      AND entity_type = 'UNIT'
      AND COALESCE(target_division, 'FAC') = 'FAC'
      AND entity_id IN (SELECT no_fasilitas FROM m_facility_unit WHERE priority_score = 0);

    UPDATE t_priority_action
    SET is_fu = true,
        fu_by = 'AUTO_CLEAR',
        notes = 'Otomatis selesai: status MD sudah Normal atau Closed',
        updated_at = NOW()
    WHERE is_fu = false
      AND source = 'AUTO_CALCULATE'
      AND entity_type = 'DEALER'
      AND target_division = 'MD'
      AND entity_id IN (SELECT dealer_id FROM m_dealer WHERE priority_md_score = 0);

    SELECT COUNT(*) INTO v_active_tasks FROM t_priority_action WHERE is_fu = false;
  EXCEPTION WHEN OTHERS THEN
    v_log_error := SQLERRM;
  END;

  RETURN json_build_object(
    'status', 'SUCCESS',
    'recalculated_at', NOW(),
    'units_evaluated', v_units_updated,
    'dealers_fac_evaluated', v_dealers_updated,
    'dealers_md_evaluated', v_dealers_md_updated,
    'tickets_upgraded_in_place', v_tickets_upgraded,
    'tickets_inserted_new', v_tickets_inserted,
    'active_priority_tasks', v_active_tasks,
    'error_detail', v_log_error
  );
END;
$$;

NOTIFY pgrst, 'reload schema';
SELECT public.recalculate_all_priorities();
