-- ============================================================================
-- MIGRATION 45: COVER AREA MULTI-PIC (MANY-TO-MANY PER PIC)
-- 1 Cover Area bisa memiliki banyak PIC (lintas jabatan apapun),
-- dan 1 PIC bisa memegang lebih dari 1 Cover Area.
-- 100% Non-Destructive: kolom lama pic_fac_id & pic_marketing_id tetap dipertahankan
-- untuk kompatibilitas aplikasi v1 selama masa transisi.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.m_cover_area_pics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cover_area_id UUID NOT NULL REFERENCES public.m_cover_area(id_area) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES public.hr_employees(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cover_area_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_cover_area_pics_area
  ON public.m_cover_area_pics (cover_area_id);

CREATE INDEX IF NOT EXISTS idx_cover_area_pics_employee
  ON public.m_cover_area_pics (employee_id);

-- Backfill data lama dari m_cover_area (pic_fac_id & pic_marketing_id) agar 0 data hilang
INSERT INTO public.m_cover_area_pics (cover_area_id, employee_id)
SELECT id_area, pic_fac_id
FROM public.m_cover_area
WHERE pic_fac_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.hr_employees e WHERE e.id = pic_fac_id)
ON CONFLICT (cover_area_id, employee_id) DO NOTHING;

INSERT INTO public.m_cover_area_pics (cover_area_id, employee_id)
SELECT id_area, pic_marketing_id
FROM public.m_cover_area
WHERE pic_marketing_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.hr_employees e WHERE e.id = pic_marketing_id)
ON CONFLICT (cover_area_id, employee_id) DO NOTHING;

-- RLS & Grants (sesuai pola tabel m_cover_area)
ALTER TABLE public.m_cover_area_pics DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all for m_cover_area_pics" ON public.m_cover_area_pics;
CREATE POLICY "Allow all for m_cover_area_pics"
  ON public.m_cover_area_pics
  FOR ALL
  TO public, anon, authenticated
  USING (true)
  WITH CHECK (true);

GRANT ALL ON TABLE public.m_cover_area_pics TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
