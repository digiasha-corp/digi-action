-- ============================================================================
-- MIGRASI 33: TABEL TANGGAPAN HARIAN MONITORING GPS FAC & LOG SUBMIT HARIAN
-- Tabel: public.tr_gps_daily_responses & public.tr_gps_daily_submissions
-- Digunakan untuk:
--   1. Menyimpan tanggapan FAC per concern GPS (Tgl Plan, Keterangan, Tidak Dipasang)
--   2. Menghitung cooldown wajib isi ulang (Offline: 1 hr, Geser: 7 hr, Lainnya: 3 hr)
--   3. Trigger Priority FAC setiap hari Senin - Sabtu
-- ============================================================================

-- 1. TABEL TANGGAPAN PER UNIT / FASILITAS
CREATE TABLE IF NOT EXISTS public.tr_gps_daily_responses (
    id BIGSERIAL PRIMARY KEY,
    response_date DATE NOT NULL DEFAULT (timezone('Asia/Jakarta', now()))::date,
    no_fasilitas TEXT NOT NULL,
    nopol TEXT,
    dealer_name TEXT,
    imei TEXT,
    concern_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
    concern_labels TEXT,
    action_choice TEXT,          -- 'Akan Dipasang' | 'Tidak Dipasang' | NULL
    plan_date DATE,
    keterangan TEXT,
    pic_nip TEXT,
    pic_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_gps_resp_date_fac UNIQUE (response_date, no_fasilitas)
);

CREATE INDEX IF NOT EXISTS idx_gps_resp_fac_date ON public.tr_gps_daily_responses (no_fasilitas, response_date DESC);
CREATE INDEX IF NOT EXISTS idx_gps_resp_date ON public.tr_gps_daily_responses (response_date DESC);

ALTER TABLE public.tr_gps_daily_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read tr_gps_daily_responses" ON public.tr_gps_daily_responses;
CREATE POLICY "Public Read tr_gps_daily_responses"
ON public.tr_gps_daily_responses FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Write tr_gps_daily_responses" ON public.tr_gps_daily_responses;
CREATE POLICY "Public Write tr_gps_daily_responses"
ON public.tr_gps_daily_responses FOR ALL TO public USING (true) WITH CHECK (true);


-- 2. TABEL LOG SUBMIT HARIAN FAC (SENIN - SABTU)
CREATE TABLE IF NOT EXISTS public.tr_gps_daily_submissions (
    id BIGSERIAL PRIMARY KEY,
    submission_date DATE NOT NULL DEFAULT (timezone('Asia/Jakarta', now()))::date,
    pic_nip TEXT NOT NULL,
    pic_name TEXT,
    total_monitored INT DEFAULT 0,
    total_concerns INT DEFAULT 0,
    total_responded INT DEFAULT 0,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_gps_sub_date_pic UNIQUE (submission_date, pic_nip)
);

CREATE INDEX IF NOT EXISTS idx_gps_sub_date ON public.tr_gps_daily_submissions (submission_date DESC);

ALTER TABLE public.tr_gps_daily_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read tr_gps_daily_submissions" ON public.tr_gps_daily_submissions;
CREATE POLICY "Public Read tr_gps_daily_submissions"
ON public.tr_gps_daily_submissions FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Public Write tr_gps_daily_submissions" ON public.tr_gps_daily_submissions;
CREATE POLICY "Public Write tr_gps_daily_submissions"
ON public.tr_gps_daily_submissions FOR ALL TO public USING (true) WITH CHECK (true);

-- Reload Schema Cache PostgREST
NOTIFY pgrst, 'reload schema';
