import type { ActivityEmployeeMeta } from '@/features/activity/types'
import { supabase } from '@/lib/supabase'

export interface ActivityDealerRaw {
  dealer_id: string
  dealer_name: string
  cabang: string
  status: string
  area_cover: string
  cover_area_id: string | null
}

export interface ActivityFacilityRaw {
  no_fasilitas: string
  nopol: string
  dealer_name: string
  contract_status: string
}

export interface ActivityUnitCheckRaw {
  visit_id: string
  no_fasilitas: string
  nopol: string
  status_keberadaan: string
}

export interface ActivityCoverAreaRaw {
  id_area: string
  nama_area: string
  pic_fac_id: string | null
  pic_marketing_id: string | null
}

export interface ActivityReportRawBundle {
  visits: Record<string, unknown>[]
  visitsMd: Record<string, unknown>[]
  onboardings: Record<string, unknown>[]
  gpsLogs: Record<string, unknown>[]
  unitChecks: ActivityUnitCheckRaw[]
  dealers: ActivityDealerRaw[]
  facilities: ActivityFacilityRaw[]
  employees: ActivityEmployeeMeta[]
  coverAreas: ActivityCoverAreaRaw[]
}

export function stripBranchPrefix(raw: string | null | undefined): string {
  return String(raw || '')
    .replace(/^cabang\s+/i, '')
    .trim()
}

export function normalizeBranchKey(raw: string | null | undefined): string {
  return stripBranchPrefix(raw).toLowerCase()
}

export async function fetchActivityReportBundle(): Promise<ActivityReportRawBundle> {
  const [
    visitsRes,
    visitsMdRes,
    onbRes,
    gpsRes,
    checksRes,
    dlrRes,
    facRes,
    empRes,
    caRes,
    caDlrRes,
  ] = await Promise.all([
    supabase
      .from('tr_laporan_visit')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1500),
    supabase
      .from('tr_visit_md')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1500),
    supabase
      .from('tr_onboarding_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('gps_maintenance')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('tr_visit_unit_check')
      .select('visit_id, no_fasilitas, nopol, status_keberadaan')
      .limit(5000),
    supabase.from('m_dealer').select('dealer_id, dealer_name, cabang, status, area_cover').limit(2000),
    supabase
      .from('m_facility_unit')
      .select('no_fasilitas, nopol, dealer_name, contract_status')
      .limit(5000),
    supabase
      .from('hr_employees')
      .select('id, nip, name, status_kerja, deleted_at, hr_organization_units(nama_unit)')
      .limit(1000),
    supabase
      .from('m_cover_area')
      .select('id_area, nama_area, pic_fac_id, pic_marketing_id')
      .eq('is_active', true),
    supabase.from('m_cover_area_dealers').select('cover_area_id, dealer_name'),
  ])

  const coverAreas: ActivityCoverAreaRaw[] = (caRes.data || []).map((a) => ({
    id_area: String(a.id_area || ''),
    nama_area: String(a.nama_area || ''),
    pic_fac_id: a.pic_fac_id ? String(a.pic_fac_id) : null,
    pic_marketing_id: a.pic_marketing_id ? String(a.pic_marketing_id) : null,
  }))

  const areaById = new Map<string, string>()
  coverAreas.forEach((a) => {
    if (a.id_area) areaById.set(a.id_area, a.nama_area)
  })

  const dealerAreaMap = new Map<string, { id: string; name: string }>()
  ;(caDlrRes.data || []).forEach((r) => {
    const key = String(r.dealer_name || '').trim().toLowerCase()
    const id = String(r.cover_area_id || '')
    if (key && id) {
      dealerAreaMap.set(key, { id, name: areaById.get(id) || '' })
    }
  })

  const dealers: ActivityDealerRaw[] = (dlrRes.data || []).map((d) => {
    const dName = String(d.dealer_name || '')
    const linked = dealerAreaMap.get(dName.trim().toLowerCase())
    return {
      dealer_id: String(d.dealer_id || dName),
      dealer_name: dName,
      cabang: stripBranchPrefix(String(d.cabang || '')),
      status: String(d.status || 'Aktif'),
      area_cover: linked?.name || String(d.area_cover || ''),
      cover_area_id: linked?.id || null,
    }
  })

  const facilities: ActivityFacilityRaw[] = (facRes.data || []).map((u) => ({
    no_fasilitas: String(u.no_fasilitas || ''),
    nopol: String(u.nopol || ''),
    dealer_name: String(u.dealer_name || ''),
    contract_status: String(u.contract_status || 'LIVE'),
  }))

  const unitChecks: ActivityUnitCheckRaw[] = (checksRes.data || []).map((c) => ({
    visit_id: String(c.visit_id || ''),
    no_fasilitas: String(c.no_fasilitas || ''),
    nopol: String(c.nopol || ''),
    status_keberadaan: String(c.status_keberadaan || ''),
  }))

  const employees: ActivityEmployeeMeta[] = (empRes.data || []).map((e) => {
    const orgRel = e.hr_organization_units as { nama_unit?: string } | { nama_unit?: string }[] | null
    const unitName = Array.isArray(orgRel) ? orgRel[0]?.nama_unit : orgRel?.nama_unit
    const statusStr = String(e.status_kerja || '').toUpperCase()
    const isActive =
      !e.deleted_at &&
      statusStr !== 'NONAKTIF' &&
      statusStr !== 'RESIGN' &&
      statusStr !== 'PHK' &&
      statusStr !== 'PENSIUN'

    return {
      id: String(e.id || ''),
      nip: String(e.nip || ''),
      nama: String(e.name || e.nip || '-'),
      cabang: stripBranchPrefix(unitName || ''),
      isActive,
    }
  })

  return {
    visits: (visitsRes.data || []) as Record<string, unknown>[],
    visitsMd: (!visitsMdRes.error && Array.isArray(visitsMdRes.data)
      ? visitsMdRes.data
      : []) as Record<string, unknown>[],
    onboardings: (onbRes.data || []) as Record<string, unknown>[],
    gpsLogs: (gpsRes.data || []) as Record<string, unknown>[],
    unitChecks,
    dealers,
    facilities,
    employees,
    coverAreas,
  }
}
