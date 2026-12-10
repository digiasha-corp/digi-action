import type { AuthUser } from '@/features/auth/types'
import {
  getTodayWibIso,
  normalizeDealerKey,
} from '@/features/fac-visit/services/facMasterService'
import type { FacilityUnitItem, UrgencyLevel } from '@/features/fac-visit/types'
import type {
  ExistingOnboardingItem,
  MdConcernInfo,
  MdCoverAreaInfo,
  MdDealerPriorityItem,
} from '@/features/md-visit/types'
import { supabase } from '@/lib/supabase'

const SCORE_MAP: Record<string, number> = {
  'Sangat Penting': 3,
  Penting: 2,
  Moderat: 1,
  Normal: 0,
  NORMAL: 0,
}

const SCORE_TO_LEVEL: Record<number, UrgencyLevel> = {
  3: 'Sangat Penting',
  2: 'Penting',
  1: 'Moderat',
  0: 'Normal',
}

export function calculateMitraMdUrgency(input: {
  productivity: string
  aging_visit_md: number
  is_md_visited_today: boolean
  dealer_md_concern: MdConcernInfo | null
}): { level: UrgencyLevel; score: number; reason: string; agingMd: number } {
  const concernUrgency = input.dealer_md_concern?.urgency || ''
  const concernNote = input.dealer_md_concern?.note || ''

  const rawProd = String(input.productivity || '').trim().toLowerCase()
  const isClosedOrDormant = rawProd.includes('closed') || rawProd.includes('dormant')
  if (isClosedOrDormant && !concernUrgency) {
    return {
      level: 'Normal',
      score: 0,
      reason: 'Normal (Mitra Closed / Dormant)',
      agingMd: Number(input.aging_visit_md || 0),
    }
  }

  if (input.is_md_visited_today && !concernUrgency) {
    return { level: 'Normal', score: 0, reason: 'Selesai Visit MD Hari Ini', agingMd: 0 }
  }

  const agingMd = Number(input.aging_visit_md || 0)
  let agingScore = 0
  let agingReason = 'Normal'
  if (agingMd > 15) {
    agingScore = 3
    agingReason = 'Aging Visit Dealer MD > 15 hr'
  } else if (agingMd > 10) {
    agingScore = 2
    agingReason = 'Aging Visit Dealer MD > 10 hr'
  } else if (agingMd > 5) {
    agingScore = 1
    agingReason = 'Aging Visit Dealer MD > 5 hr'
  }

  const concernScore = concernUrgency ? SCORE_MAP[concernUrgency] || 1 : 0
  const finalScore = Math.max(concernScore, agingScore)
  const finalLevel = SCORE_TO_LEVEL[finalScore] || 'Normal'

  let finalReason = 'Normal'
  if (concernScore > 0 && agingScore > 0) {
    finalReason = `Concern MD: '${concernNote || concernUrgency}' • ${agingReason}`
  } else if (concernScore > 0) {
    finalReason = `Concern MD: '${concernNote || concernUrgency}'`
  } else if (agingScore > 0) {
    finalReason = agingReason
  }

  return { level: finalLevel, score: finalScore, reason: finalReason, agingMd }
}

export async function fetchMdMasterBundle(user: AuthUser): Promise<{
  dealers: MdDealerPriorityItem[]
  mdCoverAreas: MdCoverAreaInfo[]
}> {
  let employeeId: string | null = user.id || null
  if (!employeeId && user.nip) {
    const { data: empData } = await supabase
      .from('hr_employees')
      .select('id')
      .eq('nip', user.nip)
      .limit(1)
    if (empData && empData.length > 0) employeeId = String(empData[0].id)
  }

  const [dlrRes, unitRes, actRes, visitMdRes, coverAreaRes, caDealerRes] = await Promise.all([
    supabase.from('m_dealer').select('*').order('dealer_name'),
    supabase.from('m_facility_unit').select('*').order('dealer_name'),
    supabase
      .from('t_priority_action')
      .select('*')
      .eq('source', 'MANUAL_SUPERVISOR')
      .eq('is_fu', false)
      .in('target_division', ['MD', 'BOTH'])
      .order('priority_score', { ascending: false })
      .order('created_at', { ascending: true }),
    supabase
      .from('tr_visit_md')
      .select('dealer_id, dealer_name, created_at')
      .eq('jenis_aktivitas', 'Maintain')
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase.from('m_cover_area').select('id_area, nama_area, cabang, pic_marketing_id, is_active').eq('is_active', true),
    supabase.from('m_cover_area_dealers').select('cover_area_id, dealer_id, dealer_name'),
  ])

  const allAreas = coverAreaRes.data || []
  const mdCoverAreas: MdCoverAreaInfo[] = employeeId
    ? allAreas
        .filter((a) => a.pic_marketing_id && String(a.pic_marketing_id) === String(employeeId))
        .map((a) => ({
          id_area: String(a.id_area || ''),
          nama_area: String(a.nama_area || ''),
          cabang: String(a.cabang || ''),
        }))
    : []

  const areaIdToName = new Map<string, string>()
  allAreas.forEach((a) => {
    if (a.id_area) areaIdToName.set(String(a.id_area), String(a.nama_area || ''))
  })

  const dealerAreaNameMap = new Map<string, string>()
  const coveredDealerNormSet = new Set<string>()
  const userAreaIdSet = new Set(mdCoverAreas.map((a) => a.id_area))

  ;(caDealerRes.data || []).forEach((row) => {
    const areaId = String(row.cover_area_id || '')
    const areaName = areaIdToName.get(areaId) || ''
    const normD = normalizeDealerKey(row.dealer_name)
    if (normD && areaName) dealerAreaNameMap.set(normD, areaName)
    if (userAreaIdSet.has(areaId) && normD) {
      coveredDealerNormSet.add(normD)
    }
  })

  // Latest MD Maintain visit dates
  const latestMdById = new Map<string, string>()
  const latestMdByName = new Map<string, string>()
  ;(visitMdRes.data || []).forEach((row) => {
    const dStr = new Date(new Date(String(row.created_at)).getTime() + 7 * 3600 * 1000)
      .toISOString()
      .slice(0, 10)
    if (row.dealer_id && !latestMdById.has(String(row.dealer_id))) {
      latestMdById.set(String(row.dealer_id), dStr)
    }
    const normN = normalizeDealerKey(row.dealer_name)
    if (normN && !latestMdByName.has(normN)) {
      latestMdByName.set(normN, dStr)
    }
  })

  // Active MD Concerns
  const mdConcernByDealer = new Map<string, MdConcernInfo>()
  ;(actRes.data || []).forEach((a) => {
    const dName = normalizeDealerKey(a.entity_name)
    if (dName && !mdConcernByDealer.has(dName)) {
      mdConcernByDealer.set(dName, {
        urgency: String(a.priority_level || 'Penting'),
        note: String(a.action_reason || ''),
        assignment_id: String(a.action_id || a.id || ''),
        created_at: String(a.created_at || ''),
      })
    }
  })

  // Group units by dealer
  const unitsByDealer = new Map<string, FacilityUnitItem[]>()
  ;(unitRes.data || []).forEach((u) => {
    const normD = normalizeDealerKey(u.dealer_name)
    if (!normD) return
    const item: FacilityUnitItem = {
      no_fasilitas: String(u.no_fasilitas || ''),
      dealer_name: String(u.dealer_name || ''),
      nopol: String(u.nopol || ''),
      unit: String(u.unit || ''),
      contract_status: String(u.contract_status || 'LIVE'),
      imei_gps: String(u.imei_gps || ''),
      gps_status: String(u.gps_status || 'Normal'),
      overdue_days: Number(u.overdue_days || 0),
      jto_date: (u.jto_date as string | null) ?? null,
      last_visit_date: (u.last_visit_date as string | null) ?? null,
      aging_visit_unit: Number(u.aging_visit_unit || 0),
      aging_gps_maint: Number(u.aging_gps_maint || 0),
      lifetime_days: Number(u.lifetime_days || 0),
      priority_level: String(u.priority_level || 'Normal'),
      priority_score: Number(u.priority_score || 0),
      priority_reason: String(u.priority_reason || ''),
      unit_concern: null,
    }
    const arr = unitsByDealer.get(normD) ?? []
    arr.push(item)
    unitsByDealer.set(normD, arr)
  })

  const todayWib = getTodayWibIso()
  const nowMs = Date.now()

  let dealers: MdDealerPriorityItem[] = (dlrRes.data || []).map((d) => {
    const dealerId = String(d.dealer_id || d.id || d.dealer_name || '')
    const dealerName = String(d.dealer_name || '')
    const normD = normalizeDealerKey(dealerName)

    let lastVisitMd = d.last_visit_md_date ? String(d.last_visit_md_date).slice(0, 10) : null
    const logDate = latestMdById.get(dealerId) || latestMdByName.get(normD) || null
    if (logDate && (!lastVisitMd || logDate > lastVisitMd)) {
      lastVisitMd = logDate
    }

    let agingMd = Number(d.aging_visit_md ?? 0)
    let visitedToday = false
    if (lastVisitMd) {
      const diffMs = nowMs - new Date(lastVisitMd).getTime()
      agingMd = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
      if (lastVisitMd.startsWith(todayWib)) {
        visitedToday = true
        agingMd = 0
      }
    } else if (d.tanggal_kerjasama) {
      const diffMs = nowMs - new Date(String(d.tanggal_kerjasama)).getTime()
      agingMd = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)))
    }

    const mdConcern = mdConcernByDealer.get(normD) ?? null
    const evalMd = calculateMitraMdUrgency({
      productivity: String(d.productivity || ''),
      aging_visit_md: agingMd,
      is_md_visited_today: visitedToday,
      dealer_md_concern: mdConcern,
    })

    return {
      dealer_id: dealerId,
      dealer_name: dealerName,
      cabang: String(d.cabang || '-'),
      area_cover: dealerAreaNameMap.get(normD) || String(d.area_cover || ''),
      productivity: String(d.productivity || ''),
      last_visit_md_date: lastVisitMd,
      aging_visit_md: evalMd.agingMd,
      is_md_visited_today: visitedToday,
      dealer_md_concern: mdConcern,
      units: unitsByDealer.get(normD) ?? [],
      mdLevel: evalMd.level,
      mdScore: evalMd.score,
      mdReason: evalMd.reason,
      agingMd: evalMd.agingMd,
      isMdFullyDone: visitedToday && !mdConcern,
    }
  })

  // Filter by MD Cover Area if assigned, otherwise by cabang for non-HO/non-Director users
  if (coveredDealerNormSet.size > 0) {
    dealers = dealers.filter((d) => coveredDealerNormSet.has(normalizeDealerKey(d.dealer_name)))
  } else {
    const userCab = String(user.cabang || '').trim().toLowerCase()
    const isHo =
      !userCab ||
      userCab.includes('head office') ||
      userCab.includes('director') ||
      userCab.includes('pusat') ||
      userCab.includes('area') ||
      userCab.includes('division')
    if (!isHo) {
      const cleanCab = userCab.replace(/^cabang\s+/i, '').trim()
      dealers = dealers.filter((d) => d.cabang.toLowerCase().includes(cleanCab))
    }
  }

  return { dealers, mdCoverAreas }
}

function parseOnboardingRow(row: Record<string, unknown>): ExistingOnboardingItem {
  let meta: Record<string, unknown> = {}
  if (typeof row.catatan_survey === 'string' && row.catatan_survey.trim().startsWith('{')) {
    try {
      meta = JSON.parse(row.catatan_survey) as Record<string, unknown>
    } catch {
      meta = {}
    }
  }

  const rawStage = String(
    row.status_pipeline || meta.status_pipeline || row.survei_kelayakan || 'Penawaran',
  ).trim()
  let statusPipeline: 'Penawaran' | 'Coll Doc' | 'Survey' = 'Penawaran'
  if (rawStage.toLowerCase().includes('survey')) statusPipeline = 'Survey'
  else if (rawStage.toLowerCase().includes('coll')) statusPipeline = 'Coll Doc'

  const stages = Array.isArray(meta.stages)
    ? (meta.stages as string[])
    : String(row.survei_kelayakan || statusPipeline)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

  return {
    id: String(row.onboarding_id || row.id || ''),
    nip: String(row.nip || ''),
    namaUsaha: String(row.dealer_name || ''),
    namaPemohon: String(row.owner_name || ''),
    statusPipeline,
    statusDb: String(meta.status_db || 'Existing Database'),
    cabang: String(row.cabang || meta.cabang || ''),
    cover_area_id: row.cover_area_id
      ? String(row.cover_area_id)
      : meta.cover_area_id
        ? String(meta.cover_area_id)
        : null,
    alamat: String(meta.alamat || '-'),
    fotoShowroom: String(row.foto_showroom_url || ''),
    stages,
    documents: Array.isArray(meta.documents) ? (meta.documents as unknown[]) : [],
    fromVisitMd: Boolean(meta.from_visit_md),
    createdAt: String(row.created_at || ''),
  }
}

export async function fetchExistingOnboardingList(
  user: AuthUser,
  mdCoverAreas: MdCoverAreaInfo[],
): Promise<ExistingOnboardingItem[]> {
  const { data, error } = await supabase
    .from('tr_onboarding_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500)

  if (error || !Array.isArray(data)) return []

  const areaIds = new Set(mdCoverAreas.map((a) => a.id_area).filter(Boolean))
  const seen = new Set<string>()
  const eligible: ExistingOnboardingItem[] = []

  for (const rawRow of data) {
    const rawPipeline = String(
      rawRow.status_pipeline || rawRow.survei_kelayakan || 'Penawaran',
    ).toLowerCase()
    if (rawPipeline.includes('done') || rawPipeline.includes('cancel') || rawPipeline.includes('reject')) {
      continue
    }

    const parsed = parseOnboardingRow(rawRow as Record<string, unknown>)

    // Hierarchy check
    let allowed = true
    if (user.nip && parsed.nip === user.nip) {
      allowed = true
    } else if (areaIds.size > 0) {
      allowed = Boolean(parsed.cover_area_id && areaIds.has(parsed.cover_area_id))
      if (!parsed.cover_area_id && parsed.cabang && user.cabang) {
        allowed = parsed.cabang
          .toLowerCase()
          .includes(user.cabang.toLowerCase().replace(/^cabang\s+/i, '').trim())
      }
    }

    if (!allowed) continue

    const dedupKey = `${parsed.namaUsaha.trim().toLowerCase()}|${parsed.namaPemohon.trim().toLowerCase()}`
    if (seen.has(dedupKey)) continue
    seen.add(dedupKey)
    eligible.push(parsed)
  }

  return eligible
}
