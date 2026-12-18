import type { AuthUser } from '@/features/auth/types'
import type {
  ComputedDealerPriority,
  ConcernInfo,
  DealerMasterItem,
  FacilityUnitItem,
  UnitUrgencyEval,
  UnitUrgencyTrigger,
  UrgencyLevel,
  UserCoverAreaInfo,
} from '@/features/fac-visit/types'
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

function isHeadOfficeScopeUser(user: AuthUser): boolean {
  const tipe = String(user.tipe_unit || '').toUpperCase()
  const cabang = String(user.cabang || '').toUpperCase()
  const jabatan = String(user.jabatan || user.role || '').toUpperCase()
  if (
    tipe.includes('HO') ||
    tipe.includes('PUSAT') ||
    tipe.includes('HEAD') ||
    tipe.includes('DIREKSI') ||
    tipe.includes('BOD')
  ) {
    return true
  }
  if (
    cabang === '' ||
    cabang === 'PUSAT' ||
    cabang.includes('HEAD OFFICE') ||
    cabang.includes('KANTOR PUSAT') ||
    cabang === 'HO'
  ) {
    return true
  }
  if (
    jabatan.includes('CHIEF') ||
    jabatan.includes('DIRECTOR') ||
    jabatan.includes('DIREKTUR') ||
    jabatan.includes('CEO') ||
    jabatan.includes('COO') ||
    jabatan.includes('CFO') ||
    jabatan.includes('HEAD') ||
    jabatan.includes('ADMIN')
  ) {
    return true
  }
  return false
}

function normalizeBranchToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(kantor|cabang|office|branch|unit|area)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeDealerKey(str: string | null | undefined): string {
  return String(str || '')
    .replace(/\s*\([^)]*\)\s*$/, '')
    .trim()
    .toUpperCase()
}

function cleanFas(str: string | null | undefined): string {
  return String(str || '')
    .replace(/[\s\-_.]/g, '')
    .toUpperCase()
}

export function hasValidImei(imei: string | null | undefined): boolean {
  return String(imei || '').replace(/\D/g, '').length >= 6
}

export function getTodayWibIso(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

export function isDateToday(dateVal: string | null | undefined): boolean {
  if (!dateVal) return false
  const todayIso = getTodayWibIso()
  const [y, m, d] = todayIso.split('-')
  const todaySlash = `${d}/${m}/${y}`
  const v = String(dateVal).trim()
  return v.startsWith(todayIso) || v.startsWith(todaySlash)
}

export function isUnitNearJTO(u: Pick<FacilityUnitItem, 'jto_date' | 'overdue_days'>): boolean {
  if (Number(u.overdue_days || 0) > 0 || !u.jto_date) return false
  const jto = new Date(u.jto_date)
  if (Number.isNaN(jto.getTime())) return false
  const now = new Date()
  const diffDays = Math.ceil((jto.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
  return diffDays >= 0 && diffDays <= 3
}

export function isDealerNewMitra(d: DealerMasterItem | null | undefined): boolean {
  if (!d) return false
  const reason = String(d.priority_reason || '').toLowerCase()
  return reason.includes('new mitra') || (!d.last_visit_date && Number(d.aging_visit_mitra || 0) === 0 && reason.includes('belum ada visit'))
}

export function calculateUnitUrgency(u: FacilityUnitItem): UnitUrgencyEval {
  const concernUrgency = u.unit_concern?.urgency || ''
  const concernNote = u.unit_concern?.note || ''

  if (isDateToday(u.last_visit_date) && !concernUrgency) {
    return { level: 'Normal', score: 0, reason: 'Sudah Dikunjungi Hari Ini', triggers: [] }
  }

  const isExpired = String(u.contract_status || '').toUpperCase().includes('EXPIRED')
  const hasImei = hasValidImei(u.imei_gps)
  if (isExpired && !hasImei && !concernUrgency) {
    return { level: 'Normal', score: 0, reason: 'Kondisi Normal / Terjadwal Baik', triggers: [] }
  }

  const rawDbLevel =
    u.priority_level && u.priority_level !== 'undefined' ? u.priority_level.trim() : 'Normal'
  const dbScore = Number.isFinite(Number(u.priority_score))
    ? Number(u.priority_score)
    : (SCORE_MAP[rawDbLevel] ?? 0)
  const dbReason =
    u.priority_reason && u.priority_reason !== 'Normal' ? u.priority_reason.trim() : ''

  const triggers: UnitUrgencyTrigger[] = []

  if (concernUrgency) {
    const cScore = SCORE_MAP[concernUrgency] ?? 1
    triggers.push({
      level: SCORE_TO_LEVEL[cScore] ?? 'Moderat',
      score: cScore,
      type: 'CONCERN_SUPERVISOR',
      reason: concernNote
        ? `Concern Atasan: "${concernNote}"`
        : `Concern Atasan (${concernUrgency})`,
    })
  }

  if (dbScore > 0) {
    const isDuplicateConcern = Boolean(concernUrgency && dbReason.toLowerCase().startsWith('concern'))
    const isInvalidExpired = isExpired && !dbReason.toLowerCase().includes('gps belum dilepas')
    if (!isDuplicateConcern && !isInvalidExpired) {
      triggers.push({
        level: SCORE_TO_LEVEL[dbScore] ?? 'Moderat',
        score: dbScore,
        type: 'DB_PRIORITY',
        reason: dbReason || `Prioritas Sistem (${SCORE_TO_LEVEL[dbScore] ?? rawDbLevel})`,
      })
    }
  }

  if (triggers.length === 0) {
    return { level: 'Normal', score: 0, reason: 'Kondisi Normal / Terjadwal Baik', triggers: [] }
  }

  triggers.sort((a, b) => b.score - a.score)
  const highestScore = triggers[0].score
  return {
    level: SCORE_TO_LEVEL[highestScore] ?? triggers[0].level,
    score: highestScore,
    reason: triggers.map((t) => t.reason).join(' • '),
    triggers,
  }
}

export function computeDealerPriority(dealer: DealerMasterItem): ComputedDealerPriority {
  const concernUrgency = dealer.dealer_concern?.urgency || ''
  const concernNote = dealer.dealer_concern?.note || ''
  const visitedToday = isDateToday(dealer.last_visit_date)

  let highestUnitScore = 0
  let urgentUnitsCount = 0
  for (const u of dealer.units) {
    const uEval = calculateUnitUrgency(u)
    if (uEval.score > 0 && !isDateToday(u.last_visit_date)) {
      urgentUnitsCount++
      if (uEval.score > highestUnitScore) highestUnitScore = uEval.score
    }
  }

  const rawDbLevel =
    dealer.priority_level && dealer.priority_level !== 'undefined'
      ? dealer.priority_level.trim()
      : 'Normal'
  const dbScore = Number.isFinite(Number(dealer.priority_score))
    ? Number(dealer.priority_score)
    : (SCORE_MAP[rawDbLevel] ?? 0)
  const dbReason = String(dealer.priority_reason || 'Normal').trim()
  const isDbUnitOnly = dbReason.toLowerCase().startsWith('pemicu unit:')

  let mitraScore = 0
  let mitraReason = 'Kondisi Normal'
  if (concernUrgency) {
    mitraScore = SCORE_MAP[concernUrgency] ?? 1
    mitraReason = `Concern Mitra: '${concernNote || concernUrgency}'`
  } else if (dbScore > 0 && !isDbUnitOnly) {
    mitraScore = dbScore
    mitraReason = dbReason
  }

  const prodLower = String(dealer.productivity || '').trim().toLowerCase()
  const isClosedOrDormant = prodLower.includes('closed') || prodLower.includes('dormant')
  const hasAnyConcern = Boolean(dealer.dealer_concern) || dealer.units.some((u) => Boolean(u.unit_concern))

  let level: UrgencyLevel = 'Normal'
  let score = 0
  let reason = 'Kondisi Normal / Terjadwal Baik'
  let finalUrgentUnits = visitedToday
    ? urgentUnitsCount
    : Math.max(urgentUnitsCount, Number(dealer.urgent_units_count || 0))

  if (isClosedOrDormant && !hasAnyConcern) {
    level = 'Normal'
    score = 0
    reason = 'Normal (Mitra Closed / Dormant)'
    finalUrgentUnits = 0
  } else if (visitedToday && finalUrgentUnits === 0 && !dealer.dealer_concern && mitraScore === 0) {
    level = 'Normal'
    score = 0
    reason = 'Selesai Dikunjungi Hari Ini'
  } else {
    const clientScore = Math.max(mitraScore, highestUnitScore)
    score = visitedToday ? clientScore : Math.max(dbScore, clientScore)
    level = SCORE_TO_LEVEL[score] ?? 'Normal'
    reason = concernUrgency ? mitraReason : dbReason && dbReason !== 'Normal' ? dbReason : mitraReason
  }

  const isFullyDone = visitedToday && finalUrgentUnits === 0
  const hasUnresolvedUnits = visitedToday && finalUrgentUnits > 0
  const liveUnitsCount = dealer.units.filter((u) =>
    String(u.contract_status || '').toUpperCase().includes('LIVE'),
  ).length

  return {
    ...dealer,
    level,
    score,
    priority_level: level,
    priority_score: score,
    priority_reason: reason,
    mitraLevel: SCORE_TO_LEVEL[mitraScore] ?? (score > 0 && finalUrgentUnits === 0 ? level : 'Normal'),
    mitraScore: mitraScore > 0 || dealer.dealer_concern ? (mitraScore || score) : score > 0 && finalUrgentUnits === 0 ? score : 0,
    mitraReason: reason,
    urgentUnitsCount: finalUrgentUnits,
    visitedToday,
    isFullyDone,
    hasUnresolvedUnits,
    liveUnitsCount,
  }
}

export async function fetchUserFacCoverAreas(user: AuthUser): Promise<UserCoverAreaInfo[]> {
  const empId = String(user.employee_id || user.id || '').trim()
  if (!empId) return []

  const areaIdSet = new Set<string>()

  // 1. Cek tabel Multi-PIC baru (m_cover_area_pics) — mendukung semua jabatan
  const { data: multiRows, error: multiErr } = await supabase
    .from('m_cover_area_pics')
    .select('cover_area_id')
    .eq('employee_id', empId)

  if (!multiErr && Array.isArray(multiRows)) {
    for (const r of multiRows) {
      if (r.cover_area_id) areaIdSet.add(String(r.cover_area_id))
    }
  }

  // 2. Fallback kompatibilitas kolom lama m_cover_area (pic_fac_id / pic_marketing_id)
  if (areaIdSet.size === 0) {
    const { data: legacyAreas } = await supabase
      .from('m_cover_area')
      .select('id_area')
      .eq('is_active', true)
      .or(`pic_fac_id.eq.${empId},pic_marketing_id.eq.${empId}`)

    if (Array.isArray(legacyAreas)) {
      for (const a of legacyAreas) {
        if (a.id_area) areaIdSet.add(String(a.id_area))
      }
    }
  }

  const areaIds = Array.from(areaIdSet)
  if (areaIds.length === 0) return []

  const [areaMetaRes, dealerRes] = await Promise.all([
    supabase
      .from('m_cover_area')
      .select('id_area, nama_area')
      .eq('is_active', true)
      .in('id_area', areaIds),
    supabase
      .from('m_dealer')
      .select('dealer_name, cover_area_id')
      .in('cover_area_id', areaIds),
  ])

  const dealersByAreaId = new Map<string, string[]>()
  if (Array.isArray(dealerRes.data)) {
    for (const d of dealerRes.data) {
      const aid = String(d.cover_area_id || '')
      const name = String(d.dealer_name || '').trim()
      if (!aid || !name) continue
      const list = dealersByAreaId.get(aid) ?? []
      list.push(name)
      dealersByAreaId.set(aid, list)
    }
  }

  return (areaMetaRes.data ?? []).map((a) => {
    const aid = String(a.id_area)
    return {
      id: aid,
      nama_area: String(a.nama_area || ''),
      dealer_names: dealersByAreaId.get(aid) ?? [],
    }
  })
}

export async function fetchFacMasterDealers(
  user: AuthUser,
): Promise<{ dealers: ComputedDealerPriority[]; coverAreas: UserCoverAreaInfo[] }> {
  const [resDealers, resUnits, resAsg, coverAreas] = await Promise.all([
    supabase.from('m_dealer').select('*').order('dealer_name', { ascending: true }),
    supabase.from('m_facility_unit').select('*'),
    supabase
      .from('t_priority_action')
      .select('*')
      .eq('status', 'OPEN')
      .order('created_at', { ascending: false }),
    fetchUserFacCoverAreas(user),
  ])

  const rawDealers = (resDealers.data ?? []) as Record<string, unknown>[]
  const rawUnits = (resUnits.data ?? []) as Record<string, unknown>[]
  const rawAsg = (resAsg.data ?? []) as Record<string, unknown>[]

  const isFacTarget = (a: Record<string, unknown>) => {
    const div = String(a.target_division || 'FAC').toUpperCase()
    if (a.notes && String(a.notes).includes('[TARGET:MD]')) return false
    return div === 'FAC' || div === 'BOTH'
  }

  const asgByDealer = new Map<string, Record<string, unknown>[]>()
  const asgByFas = new Map<string, Record<string, unknown>>()
  for (const a of rawAsg) {
    if (!isFacTarget(a)) continue
    const normD = normalizeDealerKey(String(a.dealer_name || ''))
    if (normD) {
      const list = asgByDealer.get(normD) ?? []
      list.push(a)
      asgByDealer.set(normD, list)
    }
    const fas = cleanFas(String(a.unit_fasilitas || ''))
    if (fas && fas !== 'UMUM' && fas !== '-') {
      asgByFas.set(fas, a)
    }
  }

  const nowMs = Date.now()
  const unitsByDealer = new Map<string, FacilityUnitItem[]>()
  for (const u of rawUnits) {
    const normD = normalizeDealerKey(String(u.dealer_name || ''))
    const fas = cleanFas(String(u.no_fasilitas || ''))
    const uAsg = fas ? asgByFas.get(fas) : undefined
    let agingUnit = Number(u.aging_visit_unit || 0)
    if (u.last_visit_date) {
      const diff = Math.floor((nowMs - new Date(String(u.last_visit_date)).getTime()) / 86400000)
      if (Number.isFinite(diff)) agingUnit = Math.max(0, diff)
    }
    const unitItem: FacilityUnitItem = {
      no_fasilitas: String(u.no_fasilitas || ''),
      dealer_name: String(u.dealer_name || ''),
      nopol: String(u.nopol || '-'),
      unit: String(u.unit || '-'),
      contract_status: String(u.contract_status || 'LIVE'),
      jto_date: (u.jto_date as string | null) ?? null,
      overdue_days: Number(u.overdue_days || 0),
      lifetime_days: Number(u.lifetime_days || 0),
      imei_gps: String(u.imei_gps || u.imei || ''),
      gps_status: String(u.gps_status || 'Normal'),
      last_visit_date: (u.last_visit_date as string | null) ?? null,
      aging_visit_unit: agingUnit,
      aging_gps_maint: Number(u.aging_gps_maint || 0),
      priority_level: String(u.priority_level || 'Normal'),
      priority_score: Number(u.priority_score || 0),
      priority_reason: String(u.priority_reason || ''),
      unit_concern: uAsg
        ? {
            urgency: String(uAsg.urgency_level || 'Penting'),
            note: String(uAsg.instruksi || ''),
            assignment_id: String(uAsg.assignment_id || uAsg.id || ''),
            created_at: String(uAsg.created_at || ''),
          }
        : null,
    }
    const list = unitsByDealer.get(normD) ?? []
    list.push(unitItem)
    unitsByDealer.set(normD, list)
  }

  // Cover Area filtering: jika user di-assign sebagai PIC FAC di m_cover_area, tampilkan dealer cover area tsb
  const coveredDealerNormSet = new Set<string>()
  const dealerAreaLabelMap = new Map<string, string>()
  for (const area of coverAreas) {
    for (const dName of area.dealer_names) {
      const norm = normalizeDealerKey(dName)
      coveredDealerNormSet.add(norm)
      dealerAreaLabelMap.set(norm, area.nama_area)
    }
  }

  let dealers = rawDealers.map((d): ComputedDealerPriority => {
    const dealerName = String(d.dealer_name || '')
    const normD = normalizeDealerKey(dealerName)
    const dAsgs = asgByDealer.get(normD) ?? []
    const generalConcern = dAsgs.find((a) => {
      const f = cleanFas(String(a.unit_fasilitas || ''))
      return !f || f === 'UMUM' || f === '-'
    })
    let agingMitra = Number(d.aging_visit_mitra || 0)
    if (d.last_visit_date) {
      const diff = Math.floor((nowMs - new Date(String(d.last_visit_date)).getTime()) / 86400000)
      if (Number.isFinite(diff)) agingMitra = Math.max(0, diff)
    }

    const concernInfo: ConcernInfo | null = generalConcern
      ? {
          urgency: String(generalConcern.urgency_level || 'Penting'),
          note: String(generalConcern.instruksi || ''),
          assignment_id: String(generalConcern.assignment_id || generalConcern.id || ''),
          created_at: String(generalConcern.created_at || ''),
        }
      : null

    const master: DealerMasterItem = {
      dealer_id: String(d.dealer_id || d.id || dealerName),
      dealer_name: dealerName,
      cabang: String(d.cabang || '-'),
      area_cover: dealerAreaLabelMap.get(normD) || String(d.area_cover || ''),
      productivity: String(d.productivity || ''),
      aging_visit_mitra: agingMitra,
      last_visit_date: (d.last_visit_date as string | null) ?? null,
      urgent_units_count: Number(d.urgent_units_count || 0),
      priority_level: String(d.priority_level || 'Normal'),
      priority_score: Number(d.priority_score || 0),
      priority_reason: String(d.priority_reason || ''),
      created_at: (d.created_at as string | null) ?? null,
      dealer_concern: concernInfo,
      units: unitsByDealer.get(normD) ?? [],
    }
    return computeDealerPriority(master)
  })

  // Lapis 1 (Otomatis): Cover Area -> Cabang User -> HO (Semua)
  if (coveredDealerNormSet.size > 0) {
    dealers = dealers.filter((d) => coveredDealerNormSet.has(normalizeDealerKey(d.dealer_name)))
  } else if (!isHeadOfficeScopeUser(user) && user.cabang) {
    const userBranchTok = normalizeBranchToken(user.cabang)
    if (userBranchTok) {
      const branchFiltered = dealers.filter((d) => {
        const dBranchTok = normalizeBranchToken(d.cabang || '')
        if (!dBranchTok) return false
        return (
          dBranchTok === userBranchTok ||
          dBranchTok.includes(userBranchTok) ||
          userBranchTok.includes(dBranchTok)
        )
      })
      if (branchFiltered.length > 0) {
        dealers = branchFiltered
      }
    }
  }

  return { dealers, coverAreas }
}

export async function recalculatePrioritiesRpc(): Promise<void> {
  try {
    await supabase.rpc('recalculate_all_priorities')
  } catch {
    // ignore if RPC is not deployed
  }
}
