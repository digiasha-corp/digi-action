-- ============================================================================
-- MIGRATION 44: DYNAMIC COMPOSABLE VISIT FORM ENGINE (POLA 3 - HYBRID)
-- Core Business Segments + Custom No-Code Segment Builder + Per-Position Rules
-- 100% Non-Destructive: Tidak menyentuh tr_laporan_visit / Form Visit FAC & MD
-- ============================================================================

-- 1. Katalog Master Segmen (CORE & CUSTOM No-Code)
CREATE TABLE IF NOT EXISTS public.visit_segments (
  segment_code TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  segment_type TEXT NOT NULL CHECK (segment_type IN ('CORE', 'CUSTOM')),
  icon_name TEXT DEFAULT 'Layers',
  fields_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Mapping Jabatan <-> Segmen + Urutan + Conditional Visibility Rule
CREATE TABLE IF NOT EXISTS public.visit_position_segments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  position_id TEXT NOT NULL,
  segment_code TEXT NOT NULL REFERENCES public.visit_segments(segment_code) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_required BOOLEAN NOT NULL DEFAULT true,
  visibility_rule JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (position_id, segment_code)
);

CREATE INDEX IF NOT EXISTS idx_visit_pos_seg_position
  ON public.visit_position_segments (position_id, sort_order);

-- 3. Header Pengajuan Kunjungan Dinamis
CREATE TABLE IF NOT EXISTS public.visit_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_code TEXT NOT NULL UNIQUE,
  employee_id TEXT,
  nip TEXT NOT NULL,
  employee_name TEXT,
  position_id TEXT,
  position_name TEXT,
  dealer_id TEXT,
  dealer_name TEXT,
  lokasi TEXT,
  bertemu TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  selfie_url TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visit_submissions_nip_date
  ON public.visit_submissions (nip, submitted_at DESC);

-- 4. Jawaban per Segmen (Terstruktur & Mudah Di-query/Export)
CREATE TABLE IF NOT EXISTS public.visit_submission_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.visit_submissions(id) ON DELETE CASCADE,
  segment_code TEXT NOT NULL REFERENCES public.visit_segments(segment_code) ON DELETE RESTRICT,
  segment_title TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visit_answers_submission
  ON public.visit_submission_answers (submission_id);

-- ============================================================================
-- RLS POLICIES (Aman untuk Authenticated Client Digi-Action)
-- ============================================================================
ALTER TABLE public.visit_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_position_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_submission_answers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'visit_segments' AND policyname = 'visit_segments_all_auth') THEN
    CREATE POLICY visit_segments_all_auth ON public.visit_segments FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'visit_position_segments' AND policyname = 'visit_position_segments_all_auth') THEN
    CREATE POLICY visit_position_segments_all_auth ON public.visit_position_segments FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'visit_submissions' AND policyname = 'visit_submissions_all_auth') THEN
    CREATE POLICY visit_submissions_all_auth ON public.visit_submissions FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'visit_submission_answers' AND policyname = 'visit_submission_answers_all_auth') THEN
    CREATE POLICY visit_submission_answers_all_auth ON public.visit_submission_answers FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- ============================================================================
-- SEED 6 CORE SEGMENTS BAWAAN (Reusable oleh banyak jabatan sekaligus)
-- ============================================================================
INSERT INTO public.visit_segments (segment_code, title, description, segment_type, icon_name, fields_schema, is_active)
VALUES
  (
    'IDENTITAS_KUNJUNGAN',
    'Identitas Kunjungan & Pertemuan',
    'Pilih Mitra (terhubung m_dealer & cover area), Lokasi Kunjungan, dan Bertemu Siapa.',
    'CORE',
    'Handshake',
    '[]'::jsonb,
    true
  ),
  (
    'CONCERN_PRIORITAS',
    'Instruksi & Pemicu Prioritas',
    'Menampilkan otomatis instruksi khusus supervisor & pemicu urgensi mitra/unit terpilih.',
    'CORE',
    'AlertTriangle',
    '[]'::jsonb,
    true
  ),
  (
    'VALIDASI_ONBOARDING',
    'Validasi Onboarding (New Mitra)',
    'Verifikasi Lokasi Rumah & Showroom lengkap dengan status kepemilikan, geotag, dan foto.',
    'CORE',
    'UserCheck',
    '[]'::jsonb,
    true
  ),
  (
    'KONDISI_SHOWROOM',
    'Kondisi Showroom',
    'Jumlah stock, penjualan bulan ini, issue Digiasha, internal mitra, dan kompetitor (dengan toggle Tidak Ada Informasi).',
    'CORE',
    'Store',
    '[]'::jsonb,
    true
  ),
  (
    'FASILITAS_AKTIF',
    'Pemeriksaan Fasilitas Aktif',
    'Checklist fisik seluruh unit LIVE / EXPIRED ber-GPS lengkap dengan foto unit, GPS match, dan komitmen OVD.',
    'CORE',
    'Car',
    '[]'::jsonb,
    true
  ),
  (
    'BUKTI_LAPANGAN',
    'Bukti Lapangan (GPS & Selfie)',
    'Penguncian titik koordinat GPS wajib, Selfie Kunjungan kamera, dan Multi-Upload Foto/Video.',
    'CORE',
    'Camera',
    '[]'::jsonb,
    true
  )
ON CONFLICT (segment_code) DO NOTHING;
