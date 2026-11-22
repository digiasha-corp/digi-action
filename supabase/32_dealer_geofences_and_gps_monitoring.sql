-- ============================================================================
-- MIGRASI 32: TABEL MULTI-GEOFENCE MITRA & KOLOM MONITORING GPS HARIAN (MCEASY)
-- Tabel: public.m_dealer_geofences & update public.vehicles_tracking
-- Catatan: m_dealer_geofences dibuat di Supabase tanpa UI di Digi-Action
--          (siap untuk mirroring dari aplikasi Core di masa depan).
-- ============================================================================

-- 1. TABEL MULTI-GEOFENCE MITRA (1 Mitra -> Banyak Lokasi, Default Radius 50m)
CREATE TABLE IF NOT EXISTS public.m_dealer_geofences (
    id BIGSERIAL PRIMARY KEY,
    dealer_name TEXT NOT NULL,
    label_lokasi TEXT NOT NULL,
    fence_name_mceasy TEXT,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    radius_meter INT NOT NULL DEFAULT 50,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_dealer_geofence_label UNIQUE (dealer_name, label_lokasi)
);

CREATE INDEX IF NOT EXISTS idx_dealer_geofences_dealer ON public.m_dealer_geofences (LOWER(dealer_name));
CREATE INDEX IF NOT EXISTS idx_dealer_geofences_active ON public.m_dealer_geofences (is_active);

-- RLS Policies untuk m_dealer_geofences
ALTER TABLE public.m_dealer_geofences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read m_dealer_geofences" ON public.m_dealer_geofences;
CREATE POLICY "Public Read m_dealer_geofences"
ON public.m_dealer_geofences FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Write m_dealer_geofences" ON public.m_dealer_geofences;
CREATE POLICY "Public Write m_dealer_geofences"
ON public.m_dealer_geofences FOR ALL TO public USING (true) WITH CHECK (true);


-- 2. PASTIKAN TABEL public.vehicles_tracking & public.vehicles_tracking_history TERSEDIA
CREATE TABLE IF NOT EXISTS public.vehicles_tracking (
    vehicle_id VARCHAR(100) PRIMARY KEY,
    plate_number VARCHAR(100) NOT NULL,
    vehicle_name VARCHAR(150),
    imei VARCHAR(50),
    vehicle_group_name VARCHAR(150),
    company_name VARCHAR(150) DEFAULT 'PT SURYA SARANA INVESTASI',
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    speed NUMERIC(6, 2) DEFAULT 0,
    direction INT DEFAULT 0,
    engine_on BOOLEAN DEFAULT false,
    motion_status VARCHAR(10),
    battery INT,
    signal_strength INT,
    trip_distance NUMERIC(10, 2) DEFAULT 0,
    total_distance NUMERIC(12, 2) DEFAULT 0,
    address TEXT,
    gps_updated_at TIMESTAMPTZ,
    synced_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    raw_data JSONB
);

CREATE TABLE IF NOT EXISTS public.vehicles_tracking_history (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    vehicle_id VARCHAR(100) NOT NULL,
    plate_number VARCHAR(100),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    speed NUMERIC(6, 2) DEFAULT 0,
    direction INT DEFAULT 0,
    engine_on BOOLEAN DEFAULT false,
    motion_status VARCHAR(10),
    battery INT,
    trip_distance NUMERIC(10, 2),
    gps_timestamp TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vtrack_plate ON public.vehicles_tracking (plate_number);
CREATE INDEX IF NOT EXISTS idx_vtrack_updated ON public.vehicles_tracking (gps_updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_vhist_veh_time ON public.vehicles_tracking_history (vehicle_id, gps_timestamp DESC);

ALTER TABLE public.vehicles_tracking ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles_tracking_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read vehicles_tracking" ON public.vehicles_tracking;
CREATE POLICY "Public Read vehicles_tracking"
ON public.vehicles_tracking FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Upsert vehicles_tracking" ON public.vehicles_tracking;
CREATE POLICY "Public Upsert vehicles_tracking"
ON public.vehicles_tracking FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public Read vehicles_tracking_history" ON public.vehicles_tracking_history;
CREATE POLICY "Public Read vehicles_tracking_history"
ON public.vehicles_tracking_history FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Insert vehicles_tracking_history" ON public.vehicles_tracking_history;
CREATE POLICY "Public Insert vehicles_tracking_history"
ON public.vehicles_tracking_history FOR ALL TO public USING (true) WITH CHECK (true);

-- Penambahan Kolom Monitoring Harian pada public.vehicles_tracking
ALTER TABLE public.vehicles_tracking
    ADD COLUMN IF NOT EXISTS dealer_name TEXT,
    ADD COLUMN IF NOT EXISTS no_fasilitas TEXT,
    ADD COLUMN IF NOT EXISTS nopol TEXT,
    ADD COLUMN IF NOT EXISTS unit_desc TEXT,
    ADD COLUMN IF NOT EXISTS is_offline BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS offline_reason TEXT,
    ADD COLUMN IF NOT EXISTS is_low_battery BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_out_of_geofence BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS nearest_geofence_label TEXT,
    ADD COLUMN IF NOT EXISTS distance_from_geofence_m INT,
    ADD COLUMN IF NOT EXISTS has_removal_alert BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS removal_alert_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS km_today NUMERIC(10, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS km_daily_avg NUMERIC(10, 2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS gmaps_url TEXT,
    ADD COLUMN IF NOT EXISTS auto_status_codes JSONB DEFAULT '[]'::jsonb;

CREATE INDEX IF NOT EXISTS idx_vtrack_imei ON public.vehicles_tracking (imei);
CREATE INDEX IF NOT EXISTS idx_vtrack_dealer ON public.vehicles_tracking (LOWER(dealer_name));


-- 3. SEED DATA AWAL 54 GEOFENCE MITRA (Radius Default 50m)
INSERT INTO public.m_dealer_geofences (dealer_name, label_lokasi, fence_name_mceasy, latitude, longitude, radius_meter, is_active)
VALUES
    ('AB Mobilindo', 'AB Mobilindo', 'AB MOBILINDO', -6.359780499999999, 106.69708270000001, 50, true),
    ('ACK Motor', 'ACK Motor', 'ACK Mobil', -1.2493514, 116.89872919999999, 50, true),
    ('AJM Mobil', 'AJM Mobil', 'AHMAD JAYA MOBIL', -1.2589992705769852, 116.83317950000027, 50, true),
    ('AKS Oto', 'AKS Oto', 'AKS OTO', -5.1708408, 119.440359, 50, true),
    ('Auto Pratama Garage', 'APG', 'APG (Auto Pratama Garage)', -6.2714758, 106.76277239999999, 50, true),
    ('Arnawati Oto', 'Arnawati Oto', 'Arnawati Oto', -4.944324, 119.56586539999999, 50, true),
    ('Auto Cuan Mobilindo', 'Auto Cuan 1', 'Auto Cuan Mobilindo', -6.2799483, 106.57213209999999, 50, true),
    ('Auto Cuan Mobilindo', 'Auto Cuan 2', 'Auto Cuan Mobilindo 2', -6.2258021, 106.5542929, 50, true),
    ('BEM Auto', 'BEM Auto', 'BEM AUTO', -6.3630546, 106.7469359, 50, true),
    ('Berkah Rezeki Motor', 'Berkah Rezeki Motor', 'BERKAH REZEKI MOTOR', -5.2220962, 119.44455079999999, 50, true),
    ('Berkat Jaya Motor', 'Berkat Jaya Motor', 'Berkat Jaya Motor', -6.1820641, 106.62684650000001, 50, true),
    ('Car Station', 'Car Station', 'CARS STATION', -6.3172004800747885, 106.78249510456904, 50, true),
    ('Della 78 Mobilindo', 'Della 78 Mobilindo', 'Della 78 Mobilindo', -6.341138099999999, 106.6972916, 50, true),
    ('Diandra Mobil 88', 'Diandra Mobil 88', 'Diandra Mobil 88', -6.248380699999999, 106.6748442, 50, true),
    ('DJ Auto', 'DJ Auto', 'DJ Auto', -6.2180952, 106.61545459999999, 50, true),
    ('Durish Oto', 'Durish Oto', 'DURIS OTO', -5.2028592, 119.47131739999998, 50, true),
    ('Elly Mobilindo', 'Elly Mobilindo', 'ELLY MOBILINDO', -6.354753199999999, 106.7215562, 50, true),
    ('FAP Mobilindo', 'FAP Cibel', 'FAP Mobilindo', -6.3176777, 106.7820907, 50, true),
    ('FAP Mobilindo', 'FAP Pesona', 'FAP Mobilindo 2', -6.380292464187769, 106.84429627190781, 50, true),
    ('Garasi 69', 'Garasi 69', 'Garasi 69', -6.2489852, 106.6008504, 50, true),
    ('GG Oto', 'GG Oto', 'GG oto second', -5.1996953999999995, 119.4754074, 50, true),
    ('Gosyen Auto Garage', 'Gosyen', 'Gosyen Auto Garage Showroom', -6.2555176, 106.6071613, 50, true),
    ('Indra Jaya Mobilindo', 'Indra Jaya Mobilindo', 'Indra Jaya Mobilindo', -6.3011675, 106.60202799999999, 50, true),
    ('Jatia Mobilindo', 'Jatia Mobilindo', 'Jatia Mobilindo', -5.195555, 119.4790821, 50, true),
    ('JMB Motor', 'JMB Motor', 'JMB ( Jual Mobil Berkah )', -5.1874125, 119.4741421, 50, true),
    ('JR Mobilindo', 'JR 1', 'JR MOBILINDO1', -6.2681088, 106.4679262, 50, true),
    ('JR Mobilindo', 'JR 2', 'JR MOBILINDO2', -6.1722237, 106.5476035, 50, true),
    ('Kiyasah Oto', 'Kiyasah Oto', 'KIYASAH OTO', -5.1903077, 119.45998069999997, 50, true),
    ('Mabes Oto', 'Mabes Oto', 'Mabes OTO', -5.1723205, 119.41809429999999, 50, true),
    ('Mahesa Mobil Kreo', 'Mahesa Rumah', 'MAHESA (RUMAH)', -6.2246947, 106.73489850000001, 50, true),
    ('Mahesa Mobil Kreo', 'Mahesa Showroom', 'MAHESA SHOWROOM', -6.251344216469101, 106.68869510293007, 50, true),
    ('Mas Er Auto', 'Mas Er Auto', 'Mas Er Auto', -6.253531799999999, 106.6786467, 50, true),
    ('Masagena Oto', 'Masagena Oto', 'MAZAGENA OTO', -5.2120099, 119.46554900000001, 50, true),
    ('Mobilindo Jaya Motor', 'Mobilindo Jaya Motor', 'MOBILINDO JAYA MOTOR', -5.1865703, 119.47352079999997, 50, true),
    ('Mulya Oto', 'Mulya Oto', 'Mulya Oto', -6.2657352, 106.65619249999999, 50, true),
    ('Nine Garage', 'Nine Garage', 'Nine Garage', -6.2332535, 106.6188401, 50, true),
    ('NJM Auto', 'NJM Auto', 'NJM Auto', -6.1986446, 106.78875389999999, 50, true),
    ('Omar 99', 'Omar 99', 'OMAR 99 MOBIL & ACK MOBIL', -1.2493014999999998, 116.89874250000001, 50, true),
    ('Pendawa Mobil', 'Pendawa Motor', 'PENDAWA MOBIL', -1.1827366, 116.86361710000001, 50, true),
    ('Pendawa Motor', 'Pendawa Motor', 'Pendawa Motor', -6.1654545, 106.6524438, 50, true),
    ('Performance Auto Garage', 'Performance Auto Garage', 'PERFORMANCE AUTO GARAGE', -6.3555085, 106.8512394, 50, true),
    ('PT Iskandar Berkah Mobilindo', 'PT Iskandar Berkah Mobilindo', 'PT Iskandar Berkah Mobilindo', -6.2444845, 106.6978608, 50, true),
    ('Putri Wijaya Motor', 'Putri Wijaya Motor', 'Putri Wijaya Motor', -6.1651831, 106.5761608, 50, true),
    ('Raisya Rafa Motor', 'Raisya Rafa Motor', 'Raisya Rafa Motor', -5.2087835, 119.4611768, 50, true),
    ('Ruby Indotama Mobil', 'Ruby Indotama Mobil', 'RIM MOBIL', -1.2300166, 116.88013959999998, 50, true),
    ('Sabda Alam Mobilindo', 'Sabda Alam Mobilindo', 'Sabda Alam Mobilindo', -6.2178992, 106.61511209999999, 50, true),
    ('Sulthan Auto Car', 'Sulthan Auto Car', 'Sulthan Auto Car', -6.3974041, 106.775954, 50, true),
    ('Sumber Motor', 'Sumber Motor', 'Sumber Motor', -6.3458334, 106.7142751, 50, true),
    ('Surya Danang Mobilindo', 'SDM 1', 'SURYA DANANG MOBILINDO', -6.4030935, 106.7418189, 50, true),
    ('Surya Danang Mobilindo', 'SDM 2', 'SURYA DANANG MOBILINDO 2', -6.467284007663041, 106.78091111402384, 50, true),
    ('Toms Garage', 'Toms Garage', 'TOM''S GARAGE', -6.3982928, 106.71479389999999, 50, true),
    ('TRI Berlian', 'TRI Berlian', 'Tri Berlian Motor', -5.1445099, 119.4469192, 50, true),
    ('WD Auto Garage', 'WD Auto Garage', 'WD Auto Garage', -6.2456564, 106.6968732, 50, true),
    ('Wit Jaya Motor', 'Wit Jaya Motor', 'Wit Jaya Motor', -6.1382099000000006, 106.71659659999999, 50, true)
ON CONFLICT (dealer_name, label_lokasi)
DO UPDATE SET
    fence_name_mceasy = EXCLUDED.fence_name_mceasy,
    latitude = EXCLUDED.latitude,
    longitude = EXCLUDED.longitude,
    radius_meter = EXCLUDED.radius_meter,
    is_active = EXCLUDED.is_active,
    updated_at = timezone('utc'::text, now());

-- Reload Schema Cache PostgREST
NOTIFY pgrst, 'reload schema';
