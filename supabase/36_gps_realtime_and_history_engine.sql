-- ============================================================================
-- MIGRASI 36: TABEL & ENGINE KALKULASI GPS MCEASY V2 (gps_realtime & gps_history)
-- Tujuan:
--   1. Membuat tabel baru public.gps_realtime (1 baris per IMEI) dan
--      public.gps_history (append setiap sinkronisasi 30 menit) TANPA menyentuh
--      tabel lama (gps_devices, gps_maintenance, vehicles_tracking, dll).
--   2. Memusatkan 100% kalkulasi validasi di dalam fungsi RPC Supabase:
--      - Hierarchy Online/Offline (Alert 118 + lastReceive >= 30 menit)
--      - Baterai Lemah (< 30%, solve > 50%)
--      - Pelepasan GPS (Alert 1 > 30 menit pasca pasang di gps_maintenance,
--        persisten lintas hari sampai solve Visit FAC Unit Terlihat = Ya / Maint)
--      - Multi-Geofence Mitra (m_dealer_geofences, default radius 50m)
--      - KM Hari Ini (sum_distance) & Rata-rata Harian berbasis no_fasilitas
--        (mengambil data terakhir setiap tanggal di gps_history + terakhir hari ini)
--      - Link Google Maps otomatis (gmaps_url) dari latitude & longitude
-- ============================================================================

-- 1. FUNGSI HELPER JARAK HAVERSINE (METER)
CREATE OR REPLACE FUNCTION public.calc_haversine_meters(
    lat1 DOUBLE PRECISION,
    lon1 DOUBLE PRECISION,
    lat2 DOUBLE PRECISION,
    lon2 DOUBLE PRECISION
)
RETURNS INT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_rad DOUBLE PRECISION := pi() / 180.0;
    v_dlat DOUBLE PRECISION;
    v_dlon DOUBLE PRECISION;
    v_a DOUBLE PRECISION;
BEGIN
    IF lat1 IS NULL OR lon1 IS NULL OR lat2 IS NULL OR lon2 IS NULL THEN
        RETURN NULL;
    END IF;
    v_dlat := (lat2 - lat1) * v_rad;
    v_dlon := (lon2 - lon1) * v_rad;
    v_a := power(sin(v_dlat / 2.0), 2)
         + cos(lat1 * v_rad) * cos(lat2 * v_rad) * power(sin(v_dlon / 2.0), 2);
    v_a := GREATEST(0.0, LEAST(1.0, v_a));
    RETURN ROUND(6371000.0 * 2.0 * atan2(sqrt(v_a), sqrt(1.0 - v_a)))::INT;
END;
$$;


-- 2. TABEL REALTIME TERKINI: public.gps_realtime (1 Baris per IMEI)
CREATE TABLE IF NOT EXISTS public.gps_realtime (
    -- A. Data Mentah Esensial dari McEasy
    imei VARCHAR(50) PRIMARY KEY,
    vehicle_id VARCHAR(50),
    license_plate_mceasy TEXT NOT NULL DEFAULT '-',
    last_packet TIMESTAMPTZ,
    last_receive TIMESTAMPTZ,
    last_motion TIMESTAMPTZ,
    last_status_chg TIMESTAMPTZ,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    speed NUMERIC(6, 2) DEFAULT 0,
    motion_status VARCHAR(10),
    battery INT,
    signal_strength INT,
    gsm_alarm_set BOOLEAN DEFAULT FALSE,
    sum_distance NUMERIC(10, 2) DEFAULT 0,
    raw_alert_118_type TEXT,
    raw_alert_118_actual TEXT,
    raw_alert_118_at TIMESTAMPTZ,
    raw_alert_removal_at TIMESTAMPTZ,

    -- B. Paduan Master Fasilitas & Mitra Supabase (via IMEI)
    no_fasilitas TEXT,
    nopol TEXT,
    unit_desc TEXT,
    contract_status TEXT,
    dealer_name TEXT,
    cabang TEXT,
    cover_area_id UUID,
    area_cover TEXT,

    -- C. Hasil Kalkulasi Validasi & Geofence di Supabase
    is_offline BOOLEAN NOT NULL DEFAULT FALSE,
    offline_reason TEXT,
    is_low_battery BOOLEAN NOT NULL DEFAULT FALSE,
    has_removal_alert BOOLEAN NOT NULL DEFAULT FALSE,
    removal_alert_at TIMESTAMPTZ,
    is_out_of_geofence BOOLEAN NOT NULL DEFAULT FALSE,
    nearest_geofence_label TEXT,
    distance_from_geofence_m INT,
    km_today NUMERIC(10, 2) NOT NULL DEFAULT 0,
    km_daily_avg NUMERIC(10, 2) NOT NULL DEFAULT 0,
    gmaps_url TEXT,
    auto_status_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_gps_realtime_no_fasilitas ON public.gps_realtime (no_fasilitas);
CREATE INDEX IF NOT EXISTS idx_gps_realtime_dealer ON public.gps_realtime (LOWER(dealer_name));
CREATE INDEX IF NOT EXISTS idx_gps_realtime_synced_at ON public.gps_realtime (synced_at DESC);


-- 3. TABEL ARSIP BERKALA: public.gps_history (Append ke Bawah Setiap 30 Menit)
CREATE TABLE IF NOT EXISTS public.gps_history (
    id BIGSERIAL PRIMARY KEY,
    snapshot_date_wib DATE NOT NULL,

    -- A. Data Mentah Esensial dari McEasy
    imei VARCHAR(50) NOT NULL,
    vehicle_id VARCHAR(50),
    license_plate_mceasy TEXT NOT NULL DEFAULT '-',
    last_packet TIMESTAMPTZ,
    last_receive TIMESTAMPTZ,
    last_motion TIMESTAMPTZ,
    last_status_chg TIMESTAMPTZ,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    speed NUMERIC(6, 2) DEFAULT 0,
    motion_status VARCHAR(10),
    battery INT,
    signal_strength INT,
    gsm_alarm_set BOOLEAN DEFAULT FALSE,
    sum_distance NUMERIC(10, 2) DEFAULT 0,
    raw_alert_118_type TEXT,
    raw_alert_118_actual TEXT,
    raw_alert_118_at TIMESTAMPTZ,
    raw_alert_removal_at TIMESTAMPTZ,

    -- B. Paduan Master Fasilitas & Mitra Saat Snapshot Diambil
    no_fasilitas TEXT,
    nopol TEXT,
    unit_desc TEXT,
    contract_status TEXT,
    dealer_name TEXT,
    cabang TEXT,
    cover_area_id UUID,
    area_cover TEXT,

    -- C. Hasil Kalkulasi Validasi Saat Snapshot Diambil
    is_offline BOOLEAN NOT NULL DEFAULT FALSE,
    offline_reason TEXT,
    is_low_battery BOOLEAN NOT NULL DEFAULT FALSE,
    has_removal_alert BOOLEAN NOT NULL DEFAULT FALSE,
    removal_alert_at TIMESTAMPTZ,
    is_out_of_geofence BOOLEAN NOT NULL DEFAULT FALSE,
    nearest_geofence_label TEXT,
    distance_from_geofence_m INT,
    km_today NUMERIC(10, 2) NOT NULL DEFAULT 0,
    km_daily_avg NUMERIC(10, 2) NOT NULL DEFAULT 0,
    gmaps_url TEXT,
    auto_status_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Index khusus untuk mengambil baris terakhir tiap hari per no_fasilitas dengan sangat cepat
CREATE INDEX IF NOT EXISTS idx_gps_history_fac_date_sync
    ON public.gps_history (no_fasilitas, snapshot_date_wib, synced_at DESC)
    WHERE no_fasilitas IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_gps_history_imei_sync
    ON public.gps_history (imei, synced_at DESC);


-- 4. RLS POLICIES & GRANTS
ALTER TABLE public.gps_realtime ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gps_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read gps_realtime" ON public.gps_realtime;
CREATE POLICY "Public Read gps_realtime" ON public.gps_realtime FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Write gps_realtime" ON public.gps_realtime;
CREATE POLICY "Public Write gps_realtime" ON public.gps_realtime FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public Read gps_history" ON public.gps_history;
CREATE POLICY "Public Read gps_history" ON public.gps_history FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Write gps_history" ON public.gps_history;
CREATE POLICY "Public Write gps_history" ON public.gps_history FOR ALL TO public USING (true) WITH CHECK (true);

GRANT ALL ON TABLE public.gps_realtime TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.gps_history TO anon, authenticated, service_role;
GRANT USAGE, SELECT ON SEQUENCE public.gps_history_id_seq TO anon, authenticated, service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'gps_realtime'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.gps_realtime;
    END IF;
END $$;


-- 5. FUNGSI RPC ENGINE KALKULASI UTAMA DI SUPABASE
CREATE OR REPLACE FUNCTION public.process_gps_mceasy_sync(
    p_items JSONB,
    p_offline_minutes INT DEFAULT 30,
    p_install_grace_minutes INT DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_now TIMESTAMPTZ := timezone('utc'::text, now());
    v_today_wib DATE := (timezone('Asia/Jakarta', now()))::DATE;
    v_item JSONB;

    -- Variabel input mentah McEasy
    v_imei TEXT;
    v_imei_digits TEXT;
    v_vehicle_id TEXT;
    v_plate_mceasy TEXT;
    v_last_packet TIMESTAMPTZ;
    v_last_receive TIMESTAMPTZ;
    v_last_motion TIMESTAMPTZ;
    v_last_status_chg TIMESTAMPTZ;
    v_lat DOUBLE PRECISION;
    v_lng DOUBLE PRECISION;
    v_speed NUMERIC(6, 2);
    v_motion_status TEXT;
    v_battery INT;
    v_signal INT;
    v_gsm_alarm BOOLEAN;
    v_sum_distance NUMERIC(10, 2);
    v_alert_118_type TEXT;
    v_alert_118_actual TEXT;
    v_alert_118_at TIMESTAMPTZ;
    v_raw_removal_at TIMESTAMPTZ;

    -- State sebelumnya di gps_realtime
    v_prev RECORD;
    v_has_prev BOOLEAN;

    -- Paduan fasilitas & dealer
    v_fac RECORD;
    v_has_fac BOOLEAN;
    v_no_fasilitas TEXT;
    v_nopol TEXT;
    v_unit_desc TEXT;
    v_contract_status TEXT;
    v_dealer_name TEXT;
    v_cabang TEXT;
    v_cover_area_id UUID;
    v_area_cover TEXT;

    -- Variabel kalkulasi
    v_is_offline BOOLEAN;
    v_offline_reason TEXT;
    v_diff_mins NUMERIC;
    v_type_lower TEXT;
    v_actual_lower TEXT;
    v_is_118_back_online BOOLEAN;
    v_is_118_offline_event BOOLEAN;

    v_is_low_battery BOOLEAN;

    v_candidate_removal_at TIMESTAMPTZ;
    v_last_install_at TIMESTAMPTZ;
    v_last_visit_solve_at TIMESTAMPTZ;
    v_last_maint_solve_at TIMESTAMPTZ;
    v_last_solve_at TIMESTAMPTZ;
    v_has_removal BOOLEAN;
    v_removal_at TIMESTAMPTZ;

    v_has_valid_coords BOOLEAN;
    v_is_out_of_geofence BOOLEAN;
    v_nearest_label TEXT;
    v_min_dist INT;
    v_inside_any BOOLEAN;
    v_gf RECORD;
    v_dist INT;

    v_gmaps_url TEXT;
    v_km_today NUMERIC(10, 2);
    v_km_daily_avg NUMERIC(10, 2);
    v_codes TEXT[];
    v_codes_json JSONB;

    -- Statistik ringkasan
    v_total_processed INT := 0;
    v_matched_fac_count INT := 0;
    v_offline_count INT := 0;
    v_low_bat_count INT := 0;
    v_geser_count INT := 0;
    v_removal_count INT := 0;
BEGIN
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
        RETURN jsonb_build_object('success', false, 'message', 'p_items harus berupa JSON array');
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_imei := REGEXP_REPLACE(COALESCE(v_item->>'imei', ''), '\s+', '', 'g');
        v_imei_digits := REGEXP_REPLACE(v_imei, '\D', '', 'g');
        IF LENGTH(v_imei) < 5 THEN
            CONTINUE;
        END IF;

        v_vehicle_id := NULLIF(TRIM(COALESCE(v_item->>'vehicle_id', '')), '');
        v_plate_mceasy := COALESCE(NULLIF(TRIM(v_item->>'license_plate'), ''), '-');
        v_last_packet := NULLIF(v_item->>'last_packet', '')::TIMESTAMPTZ;
        v_last_receive := NULLIF(v_item->>'last_receive', '')::TIMESTAMPTZ;
        v_last_motion := NULLIF(v_item->>'last_motion', '')::TIMESTAMPTZ;
        v_last_status_chg := NULLIF(v_item->>'last_status_chg', '')::TIMESTAMPTZ;
        v_lat := NULLIF(v_item->>'latitude', '')::DOUBLE PRECISION;
        v_lng := NULLIF(v_item->>'longitude', '')::DOUBLE PRECISION;
        v_speed := COALESCE(NULLIF(v_item->>'speed', '')::NUMERIC, 0);
        v_motion_status := NULLIF(TRIM(COALESCE(v_item->>'motion_status', '')), '');
        v_battery := NULLIF(v_item->>'battery', '')::INT;
        v_signal := NULLIF(v_item->>'signal_strength', '')::INT;
        v_gsm_alarm := COALESCE((v_item->>'gsm_alarm_set')::BOOLEAN, FALSE);
        v_sum_distance := COALESCE(NULLIF(v_item->>'sum_distance', '')::NUMERIC, 0);

        v_alert_118_type := NULLIF(TRIM(COALESCE(v_item->>'alert_118_type', '')), '');
        v_alert_118_actual := NULLIF(TRIM(COALESCE(v_item->>'alert_118_actual', '')), '');
        v_alert_118_at := NULLIF(v_item->>'alert_118_at', '')::TIMESTAMPTZ;
        v_raw_removal_at := NULLIF(v_item->>'alert_removal_at', '')::TIMESTAMPTZ;

        -- 1. Ambil baris sebelumnya di gps_realtime (untuk hysteresis baterai & persistensi pelepasan)
        SELECT is_low_battery, has_removal_alert, removal_alert_at, no_fasilitas
        INTO v_prev
        FROM public.gps_realtime
        WHERE imei = v_imei;
        v_has_prev := FOUND;

        -- 2. Padukan dengan m_facility_unit & m_dealer berdasarkan IMEI
        SELECT
            u.no_fasilitas,
            u.nopol,
            u.unit AS unit_desc,
            u.contract_status,
            u.dealer_name,
            d.cabang,
            d.cover_area_id,
            d.area_cover
        INTO v_fac
        FROM public.m_facility_unit u
        LEFT JOIN public.m_dealer d
            ON LOWER(TRIM(u.dealer_name)) = LOWER(TRIM(d.dealer_name))
        WHERE LENGTH(v_imei_digits) >= 6
          AND REGEXP_REPLACE(COALESCE(u.imei_gps, ''), '\D', '', 'g') = v_imei_digits
          AND UPPER(COALESCE(u.contract_status, '')) NOT LIKE '%CANCEL%'
        ORDER BY
            CASE
                WHEN UPPER(COALESCE(u.contract_status, '')) LIKE '%LIVE%'
                  OR UPPER(COALESCE(u.contract_status, '')) LIKE '%EXTEND%' THEN 1
                WHEN UPPER(COALESCE(u.contract_status, '')) LIKE '%ON PROCESS%' THEN 2
                WHEN UPPER(COALESCE(u.contract_status, '')) LIKE '%EXPIRED%' THEN 3
                ELSE 4
            END,
            u.updated_at DESC NULLS LAST
        LIMIT 1;
        v_has_fac := FOUND;

        IF v_has_fac THEN
            v_no_fasilitas := v_fac.no_fasilitas;
            v_nopol := v_fac.nopol;
            v_unit_desc := v_fac.unit_desc;
            v_contract_status := v_fac.contract_status;
            v_dealer_name := v_fac.dealer_name;
            v_cabang := v_fac.cabang;
            v_cover_area_id := v_fac.cover_area_id;
            v_area_cover := v_fac.area_cover;
            v_matched_fac_count := v_matched_fac_count + 1;
        ELSE
            v_no_fasilitas := NULL;
            v_nopol := NULL;
            v_unit_desc := NULL;
            v_contract_status := NULL;
            v_dealer_name := NULL;
            v_cabang := NULL;
            v_cover_area_id := NULL;
            v_area_cover := NULL;
        END IF;

        -- 3. Evaluasi Hierarchy Online / Offline (Batas default: 30 menit pada last_receive)
        v_is_offline := FALSE;
        v_offline_reason := NULL;

        -- Hirarki 1: Cek Notifikasi McEasy alertCode 118 terbaru vs last_receive
        IF v_alert_118_type IS NOT NULL OR v_alert_118_actual IS NOT NULL THEN
            v_type_lower := LOWER(COALESCE(v_alert_118_type, ''));
            v_actual_lower := LOWER(COALESCE(v_alert_118_actual, ''));
            v_is_118_back_online := (
                v_type_lower LIKE '%back online%'
                OR v_type_lower LIKE '%is online%'
                OR v_actual_lower = 'on_gsm'
                OR v_actual_lower = 'online'
            );
            v_is_118_offline_event := (
                v_type_lower LIKE '%offline%'
                OR v_actual_lower LIKE '%off%'
            );

            IF v_is_118_offline_event AND NOT v_is_118_back_online THEN
                -- Pastikan setelah notif offline belum ada komunikasi sinyal GSM baru
                IF v_last_receive IS NULL OR v_alert_118_at IS NULL OR v_last_receive <= v_alert_118_at THEN
                    v_is_offline := TRUE;
                    v_offline_reason := 'Alert McEasy: ' || COALESCE(v_alert_118_type, 'Offline');
                END IF;
            END IF;
        END IF;

        -- Hirarki 2: Cek umur komunikasi GSM terakhir (NOW() - last_receive >= p_offline_minutes)
        IF NOT v_is_offline THEN
            IF v_last_receive IS NULL THEN
                v_is_offline := TRUE;
                v_offline_reason := 'Belum ada komunikasi perangkat ke server (lastReceive kosong)';
            ELSE
                v_diff_mins := EXTRACT(EPOCH FROM (v_now - v_last_receive)) / 60.0;
                IF v_diff_mins >= p_offline_minutes THEN
                    v_is_offline := TRUE;
                    IF v_diff_mins >= 1440 THEN
                        v_offline_reason := FORMAT(
                            'Tidak ada komunikasi GSM %s hari %s jam (>= %s mnt)',
                            FLOOR(v_diff_mins / 1440.0)::INT,
                            FLOOR(MOD(v_diff_mins, 1440.0) / 60.0)::INT,
                            p_offline_minutes
                        );
                    ELSIF v_diff_mins >= 60 THEN
                        v_offline_reason := FORMAT(
                            'Tidak ada komunikasi GSM %s jam %s mnt (>= %s mnt)',
                            FLOOR(v_diff_mins / 60.0)::INT,
                            ROUND(MOD(v_diff_mins, 60.0))::INT,
                            p_offline_minutes
                        );
                    ELSE
                        v_offline_reason := FORMAT(
                            'Tidak ada komunikasi GSM %s menit (>= %s mnt)',
                            ROUND(v_diff_mins)::INT,
                            p_offline_minutes
                        );
                    END IF;
                END IF;
            END IF;
        END IF;

        -- 4. Evaluasi Baterai Lemah (< 30% aktif, solve setelah > 50%)
        IF v_battery IS NOT NULL THEN
            IF v_battery < 30 THEN
                v_is_low_battery := TRUE;
            ELSIF v_has_prev AND v_prev.is_low_battery AND v_battery <= 50 THEN
                v_is_low_battery := TRUE;
            ELSE
                v_is_low_battery := FALSE;
            END IF;
        ELSE
            v_is_low_battery := CASE WHEN v_has_prev THEN v_prev.is_low_battery ELSE FALSE END;
        END IF;

        -- 5. Evaluasi Pelepasan GPS (Jeda 30 mnt pasca pasang, persisten lintas hari s/d Solve Visit FAC / Maint)
        v_has_removal := FALSE;
        v_removal_at := NULL;

        IF v_no_fasilitas IS NOT NULL THEN
            -- Gabungkan kandidat alert baru dari McEasy dengan alert aktif sebelumnya (jika fasilitasnya masih sama)
            IF v_has_prev AND v_prev.has_removal_alert AND v_prev.no_fasilitas = v_no_fasilitas THEN
                IF v_raw_removal_at IS NOT NULL AND v_prev.removal_alert_at IS NOT NULL THEN
                    v_candidate_removal_at := GREATEST(v_raw_removal_at, v_prev.removal_alert_at);
                ELSE
                    v_candidate_removal_at := COALESCE(v_raw_removal_at, v_prev.removal_alert_at);
                END IF;
            ELSE
                v_candidate_removal_at := v_raw_removal_at;
            END IF;

            IF v_candidate_removal_at IS NOT NULL THEN
                -- Waktu pemasangan / ganti GPS terakhir pada fasilitas / IMEI ini
                SELECT MAX(gm.created_at)
                INTO v_last_install_at
                FROM public.gps_maintenance gm
                WHERE (
                    gm.no_fasilitas = v_no_fasilitas
                    OR REGEXP_REPLACE(COALESCE(gm.imei_baru, ''), '\D', '', 'g') = v_imei_digits
                )
                  AND gm.act_type ILIKE ANY(ARRAY['%Pasang%', '%Ganti%']);

                -- Cek syarat 1: Alert terjadi setelah laporan pemasangan + jeda 30 menit
                IF v_last_install_at IS NULL
                   OR v_candidate_removal_at > (v_last_install_at + make_interval(mins => p_install_grace_minutes))
                THEN
                    -- Cek syarat 2: Apakah sudah ada tindak lanjut Solve Visit FAC (Unit Terlihat = Ya) atau Maintenance setelah alert?
                    SELECT MAX(vuc.created_at)
                    INTO v_last_visit_solve_at
                    FROM public.tr_visit_unit_check vuc
                    WHERE vuc.no_fasilitas = v_no_fasilitas
                      AND UPPER(TRIM(COALESCE(vuc.status_keberadaan, ''))) IN ('YA', 'YA, TERLIHAT', 'TERLIHAT');

                    SELECT MAX(gm.created_at)
                    INTO v_last_maint_solve_at
                    FROM public.gps_maintenance gm
                    WHERE gm.no_fasilitas = v_no_fasilitas
                      AND gm.created_at > v_candidate_removal_at;

                    v_last_solve_at := GREATEST(v_last_visit_solve_at, v_last_maint_solve_at);

                    IF v_last_solve_at IS NULL OR v_last_solve_at <= v_candidate_removal_at THEN
                        v_has_removal := TRUE;
                        v_removal_at := v_candidate_removal_at;
                    END IF;
                END IF;
            END IF;
        END IF;

        -- 6. Evaluasi Multi-Geofence Mitra & Link Google Maps
        v_has_valid_coords := (
            v_lat IS NOT NULL
            AND v_lng IS NOT NULL
            AND (v_lat <> 0 OR v_lng <> 0)
        );

        v_is_out_of_geofence := FALSE;
        v_nearest_label := NULL;
        v_min_dist := NULL;

        IF v_has_valid_coords THEN
            v_gmaps_url := 'https://www.google.com/maps?q=' || v_lat::TEXT || ',' || v_lng::TEXT;

            IF v_dealer_name IS NOT NULL THEN
                v_inside_any := FALSE;
                FOR v_gf IN
                    SELECT label_lokasi, latitude, longitude, COALESCE(radius_meter, 50) AS radius_m
                    FROM public.m_dealer_geofences
                    WHERE is_active = TRUE
                      AND LOWER(TRIM(dealer_name)) = LOWER(TRIM(v_dealer_name))
                LOOP
                    v_dist := public.calc_haversine_meters(v_lat, v_lng, v_gf.latitude, v_gf.longitude);
                    IF v_dist IS NOT NULL THEN
                        IF v_dist <= v_gf.radius_m THEN
                            v_inside_any := TRUE;
                        END IF;
                        IF v_min_dist IS NULL OR v_dist < v_min_dist THEN
                            v_min_dist := v_dist;
                            v_nearest_label := v_gf.label_lokasi;
                        END IF;
                    END IF;
                END LOOP;

                IF v_min_dist IS NOT NULL THEN
                    v_is_out_of_geofence := NOT v_inside_any;
                END IF;
            END IF;
        ELSE
            v_gmaps_url := NULL;
        END IF;

        -- 7. Kalkulasi KM Hari Ini & Rata-rata Harian berbasis no_fasilitas (Data Terakhir Tiap Hari)
        -- Proteksi: jika perangkat sudah mati sejak hari sebelumnya (last_packet/last_receive bukan hari ini WIB),
        -- maka sum_distance dari McEasy adalah angka beku dari hari terakhir hidup, sehingga km_today hari ini = 0.
        IF COALESCE(v_last_packet, v_last_receive) IS NOT NULL
           AND (COALESCE(v_last_packet, v_last_receive) AT TIME ZONE 'Asia/Jakarta')::DATE = v_today_wib
        THEN
            v_km_today := ROUND(GREATEST(0, v_sum_distance), 2);
        ELSE
            v_km_today := 0;
        END IF;

        IF v_no_fasilitas IS NOT NULL THEN
            SELECT ROUND(AVG(daily.km_val), 2)
            INTO v_km_daily_avg
            FROM (
                -- Ambil 1 baris paling terakhir untuk setiap tanggal sebelumnya pada no_fasilitas ini
                SELECT prev_days.km_today AS km_val
                FROM (
                    SELECT DISTINCT ON (h.snapshot_date_wib)
                        h.snapshot_date_wib,
                        h.km_today
                    FROM public.gps_history h
                    WHERE h.no_fasilitas = v_no_fasilitas
                      AND h.snapshot_date_wib < v_today_wib
                    ORDER BY h.snapshot_date_wib ASC, h.synced_at DESC
                ) prev_days
                UNION ALL
                -- Ditambah nilai paling terakhir hari ini
                SELECT v_km_today AS km_val
            ) daily;

            v_km_daily_avg := COALESCE(v_km_daily_avg, v_km_today);
        ELSE
            v_km_daily_avg := v_km_today;
        END IF;

        -- 8. Susun Kode Status Otomatis FAC (4=Baterai Lemah, 5=Unit Geser, 6=Pelepasan, 7=Offline)
        v_codes := ARRAY[]::TEXT[];
        IF v_is_low_battery THEN v_codes := array_append(v_codes, '4'); END IF;
        IF v_is_out_of_geofence THEN v_codes := array_append(v_codes, '5'); END IF;
        IF v_has_removal THEN v_codes := array_append(v_codes, '6'); END IF;
        IF v_is_offline THEN v_codes := array_append(v_codes, '7'); END IF;
        v_codes_json := to_jsonb(v_codes);

        IF v_is_offline THEN v_offline_count := v_offline_count + 1; END IF;
        IF v_is_low_battery THEN v_low_bat_count := v_low_bat_count + 1; END IF;
        IF v_is_out_of_geofence THEN v_geser_count := v_geser_count + 1; END IF;
        IF v_has_removal THEN v_removal_count := v_removal_count + 1; END IF;

        -- 9. UPSERT ke public.gps_realtime (1 baris per IMEI)
        INSERT INTO public.gps_realtime (
            imei, vehicle_id, license_plate_mceasy,
            last_packet, last_receive, last_motion, last_status_chg,
            latitude, longitude, speed, motion_status,
            battery, signal_strength, gsm_alarm_set, sum_distance,
            raw_alert_118_type, raw_alert_118_actual, raw_alert_118_at, raw_alert_removal_at,
            no_fasilitas, nopol, unit_desc, contract_status,
            dealer_name, cabang, cover_area_id, area_cover,
            is_offline, offline_reason, is_low_battery,
            has_removal_alert, removal_alert_at,
            is_out_of_geofence, nearest_geofence_label, distance_from_geofence_m,
            km_today, km_daily_avg, gmaps_url, auto_status_codes, synced_at
        ) VALUES (
            v_imei, v_vehicle_id, v_plate_mceasy,
            v_last_packet, v_last_receive, v_last_motion, v_last_status_chg,
            v_lat, v_lng, v_speed, v_motion_status,
            v_battery, v_signal, v_gsm_alarm, v_sum_distance,
            v_alert_118_type, v_alert_118_actual, v_alert_118_at, v_raw_removal_at,
            v_no_fasilitas, v_nopol, v_unit_desc, v_contract_status,
            v_dealer_name, v_cabang, v_cover_area_id, v_area_cover,
            v_is_offline, v_offline_reason, v_is_low_battery,
            v_has_removal, v_removal_at,
            v_is_out_of_geofence, v_nearest_label, v_min_dist,
            v_km_today, v_km_daily_avg, v_gmaps_url, v_codes_json, v_now
        )
        ON CONFLICT (imei) DO UPDATE SET
            vehicle_id = EXCLUDED.vehicle_id,
            license_plate_mceasy = EXCLUDED.license_plate_mceasy,
            last_packet = EXCLUDED.last_packet,
            last_receive = EXCLUDED.last_receive,
            last_motion = EXCLUDED.last_motion,
            last_status_chg = EXCLUDED.last_status_chg,
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            speed = EXCLUDED.speed,
            motion_status = EXCLUDED.motion_status,
            battery = EXCLUDED.battery,
            signal_strength = EXCLUDED.signal_strength,
            gsm_alarm_set = EXCLUDED.gsm_alarm_set,
            sum_distance = EXCLUDED.sum_distance,
            raw_alert_118_type = EXCLUDED.raw_alert_118_type,
            raw_alert_118_actual = EXCLUDED.raw_alert_118_actual,
            raw_alert_118_at = EXCLUDED.raw_alert_118_at,
            raw_alert_removal_at = EXCLUDED.raw_alert_removal_at,
            no_fasilitas = EXCLUDED.no_fasilitas,
            nopol = EXCLUDED.nopol,
            unit_desc = EXCLUDED.unit_desc,
            contract_status = EXCLUDED.contract_status,
            dealer_name = EXCLUDED.dealer_name,
            cabang = EXCLUDED.cabang,
            cover_area_id = EXCLUDED.cover_area_id,
            area_cover = EXCLUDED.area_cover,
            is_offline = EXCLUDED.is_offline,
            offline_reason = EXCLUDED.offline_reason,
            is_low_battery = EXCLUDED.is_low_battery,
            has_removal_alert = EXCLUDED.has_removal_alert,
            removal_alert_at = EXCLUDED.removal_alert_at,
            is_out_of_geofence = EXCLUDED.is_out_of_geofence,
            nearest_geofence_label = EXCLUDED.nearest_geofence_label,
            distance_from_geofence_m = EXCLUDED.distance_from_geofence_m,
            km_today = EXCLUDED.km_today,
            km_daily_avg = EXCLUDED.km_daily_avg,
            gmaps_url = EXCLUDED.gmaps_url,
            auto_status_codes = EXCLUDED.auto_status_codes,
            synced_at = EXCLUDED.synced_at;

        -- 10. INSERT ke bawah pada public.gps_history
        INSERT INTO public.gps_history (
            snapshot_date_wib,
            imei, vehicle_id, license_plate_mceasy,
            last_packet, last_receive, last_motion, last_status_chg,
            latitude, longitude, speed, motion_status,
            battery, signal_strength, gsm_alarm_set, sum_distance,
            raw_alert_118_type, raw_alert_118_actual, raw_alert_118_at, raw_alert_removal_at,
            no_fasilitas, nopol, unit_desc, contract_status,
            dealer_name, cabang, cover_area_id, area_cover,
            is_offline, offline_reason, is_low_battery,
            has_removal_alert, removal_alert_at,
            is_out_of_geofence, nearest_geofence_label, distance_from_geofence_m,
            km_today, km_daily_avg, gmaps_url, auto_status_codes, synced_at
        ) VALUES (
            v_today_wib,
            v_imei, v_vehicle_id, v_plate_mceasy,
            v_last_packet, v_last_receive, v_last_motion, v_last_status_chg,
            v_lat, v_lng, v_speed, v_motion_status,
            v_battery, v_signal, v_gsm_alarm, v_sum_distance,
            v_alert_118_type, v_alert_118_actual, v_alert_118_at, v_raw_removal_at,
            v_no_fasilitas, v_nopol, v_unit_desc, v_contract_status,
            v_dealer_name, v_cabang, v_cover_area_id, v_area_cover,
            v_is_offline, v_offline_reason, v_is_low_battery,
            v_has_removal, v_removal_at,
            v_is_out_of_geofence, v_nearest_label, v_min_dist,
            v_km_today, v_km_daily_avg, v_gmaps_url, v_codes_json, v_now
        );

        v_total_processed := v_total_processed + 1;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'synced_at', v_now,
        'snapshot_date_wib', v_today_wib,
        'offline_threshold_minutes', p_offline_minutes,
        'install_grace_minutes', p_install_grace_minutes,
        'total_vehicles', v_total_processed,
        'matched_facilities', v_matched_fac_count,
        'offline_count', v_offline_count,
        'low_battery_count', v_low_bat_count,
        'out_of_geofence_count', v_geser_count,
        'removal_alert_count', v_removal_count
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.calc_haversine_meters(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.process_gps_mceasy_sync(JSONB, INT, INT) TO anon, authenticated, service_role;

-- Reload Schema Cache PostgREST
NOTIFY pgrst, 'reload schema';
