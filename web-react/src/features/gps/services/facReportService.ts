import type { AuthUser } from '@/features/auth/types'
import { fetchFacMasterDealers } from '@/features/fac-visit/services/facMasterService'
import type { FacilityUnitItem } from '@/features/fac-visit/types'
import { isUnitGpsInstalled } from '@/features/gps/services/gpsMaintainService'
import {
  FAC_COOLDOWN_DAYS,
  STATUS_MAP,
  type FacMonitoringItem,
  type FacStatusCode,
  type GpsDailyResponseRow,
  type GpsTelemetryRow,
} from '@/features/gps/types'
import { supabase } from '@/lib/supabase'

export function getTodayWibDateStr(): string {
  const now = new Date()
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000)
  return wib.toISOString().slice(0, 10)
}

function diffDaysBetweenYmd(olderYmd: string, newerYmd: string): number {
  if (!olderYmd || !newerYmd) return 9999
  const d1 = new Date(`${olderYmd}T00:00:00Z`).getTime()
  const d2 = new Date(`${newerYmd}T00:00:00Z`).getTime()
  if (Number.isNaN(d1) || Number.isNaN(d2)) return 9999
  return Math.floor((d2 - d1) / (1000 * 60 * 60 * 24))
}

function addDaysYmd(ymd: string, days: number): string {
  if (!ymd) return ''
  const d = new Date(`${ymd}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function isUnitEligibleForFacMonitoring(u: FacilityUnitItem): boolean {
  const cStatus = String(u.contract_status || '').trim().toUpperCase()
  const gpsStatusRaw = String(u.gps_status || '').trim().toLowerCase()

  if (gpsStatusRaw.includes('tidak pasang')) return false

  const gpsInstalled = isUnitGpsInstalled(u)
  if (cStatus.includes('LIVE') || cStatus.includes('EXTEND')) return true
  if (cStatus.includes('EXPIRED')) return gpsInstalled
  return false
}

export function evaluateFacItemStatusAndCooldown(
  item: FacMonitoringItem,
  telemetryMap: Map<string, GpsTelemetryRow>,
  responsesMap: Map<string, GpsDailyResponseRow>,
  assignedAreaIds: Set<string>,
  assignedAreaNames: Set<string>,
): FacMonitoringItem {
  const cleanImei = String(item.imei || '').replace(/\s+/g, '').trim()
  const t = cleanImei ? telemetryMap.get(cleanImei) ?? null : null

  const cabang = (!item.cabang || item.cabang === '-') && t?.cabang ? t.cabang : item.cabang
  const coverAreaId = item.cover_area_id || t?.cover_area_id || null
  const areaCover = item.area_cover || t?.area_cover || ''

  const canRespondAsFac =
    (Boolean(coverAreaId) && assignedAreaIds.has(String(coverAreaId))) ||
    (Boolean(areaCover) && assignedAreaNames.has(areaCover.trim().toLowerCase()))

  const autoCodes: FacStatusCode[] = []
  if (item.status_kontrak === 'LIVE' && !item.gps_installed) {
    autoCodes.push('3')
  }
  if (item.status_kontrak === 'EXPIRED' && item.gps_installed) {
    autoCodes.push('2')
  }
  if (t) {
    const tCodes = Array.isArray(t.auto_status_codes) ? t.auto_status_codes : []
    if (t.is_low_battery || tCodes.includes('4')) autoCodes.push('4')
    if (t.is_out_of_geofence || tCodes.includes('5')) autoCodes.push('5')
    if (t.has_removal_alert || tCodes.includes('6')) autoCodes.push('6')
    if (t.is_offline || tCodes.includes('7')) autoCodes.push('7')
  }
  const statusCodes = Array.from(new Set(autoCodes))

  const todayStr = getTodayWibDateStr()
  const key = String(item.no_fasilitas || item.nopol || '').trim().toUpperCase()
  const latestResp = responsesMap.get(key) ?? null

  if (statusCodes.length === 0) {
    return {
      ...item,
      cabang,
      cover_area_id: coverAreaId,
      area_cover: areaCover,
      can_respond_as_fac: canRespondAsFac,
      telemetry: t,
      status_codes: [],
      latest_response: latestResp,
      needs_response_today: false,
      responded_valid: false,
      next_due_date: null,
      required_cooldown_days: 3,
      catatan: '',
      plan_date: '',
      action_choice: '',
    }
  }

  let minCooldown = 999
  statusCodes.forEach((c) => {
    const cd = FAC_COOLDOWN_DAYS[c] || 3
    if (cd < minCooldown) minCooldown = cd
  })
  if (minCooldown === 999) minCooldown = 3

  if (latestResp && latestResp.response_date) {
    const daysAgo = diffDaysBetweenYmd(latestResp.response_date, todayStr)
    const respCodes = Array.isArray(latestResp.concern_codes) ? latestResp.concern_codes : []
    const hasNewConcern = statusCodes.some((c) => !respCodes.includes(c))
    const isWithinCooldown = daysAgo < minCooldown && !hasNewConcern

    return {
      ...item,
      cabang,
      cover_area_id: coverAreaId,
      area_cover: areaCover,
      can_respond_as_fac: canRespondAsFac,
      telemetry: t,
      status_codes: statusCodes,
      latest_response: latestResp,
      required_cooldown_days: minCooldown,
      responded_valid: isWithinCooldown,
      needs_response_today: !isWithinCooldown,
      next_due_date: addDaysYmd(latestResp.response_date, minCooldown),
      catatan: latestResp.keterangan || '',
      plan_date: latestResp.plan_date || '',
      action_choice: latestResp.action_choice || '',
    }
  }

  return {
    ...item,
    cabang,
    cover_area_id: coverAreaId,
    area_cover: areaCover,
    can_respond_as_fac: canRespondAsFac,
    telemetry: t,
    status_codes: statusCodes,
    latest_response: latestResp,
    required_cooldown_days: minCooldown,
    responded_valid: false,
    needs_response_today: true,
    next_due_date: todayStr,
    catatan: '',
    plan_date: '',
    action_choice: '',
  }
}

export interface FacMonitoringBundle {
  items: FacMonitoringItem[]
  lastSyncedAt: string | null
}

export async function fetchFacGpsMonitoringBundle(
  user: AuthUser | null,
): Promise<FacMonitoringBundle> {
  if (!user) return { items: [], lastSyncedAt: null }
  const masterBundle = await fetchFacMasterDealers(user)

  // Resolve employee ID for pic_fac_id check
  let employeeId: string | null = user?.id ?? null
  if (!employeeId && user?.nip) {
    const { data: empData } = await supabase
      .from('hr_employees')
      .select('id')
      .eq('nip', user.nip)
      .limit(1)
    if (empData && empData.length > 0) {
      employeeId = String(empData[0].id)
    }
  }

  const [trackRes, respRes, facAreaRes] = await Promise.all([
    supabase
      .from('gps_realtime')
      .select(
        'imei,vehicle_id,license_plate_mceasy,last_packet,last_receive,last_motion,last_status_chg,latitude,longitude,speed,motion_status,battery,signal_strength,gsm_alarm_set,sum_distance,no_fasilitas,nopol,unit_desc,contract_status,dealer_name,cabang,cover_area_id,area_cover,is_offline,offline_reason,is_low_battery,has_removal_alert,removal_alert_at,is_out_of_geofence,nearest_geofence_label,distance_from_geofence_m,km_today,km_daily_avg,gmaps_url,auto_status_codes,synced_at',
      )
      .limit(500),
    supabase
      .from('tr_gps_daily_responses')
      .select('*')
      .order('response_date', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1000),
    employeeId
      ? supabase
          .from('m_cover_area')
          .select('id_area, nama_area, pic_fac_id')
          .eq('pic_fac_id', employeeId)
          .eq('is_active', true)
      : Promise.resolve({ data: [], error: null }),
  ])

  const assignedAreaIds = new Set<string>()
  const assignedAreaNames = new Set<string>()
  if (!facAreaRes.error && Array.isArray(facAreaRes.data)) {
    facAreaRes.data.forEach((a) => {
      if (a.id_area) assignedAreaIds.add(String(a.id_area))
      if (a.nama_area) assignedAreaNames.add(String(a.nama_area).trim().toLowerCase())
    })
  }

  const telemetryMap = new Map<string, GpsTelemetryRow>()
  let lastSyncedAt: string | null = null
  if (!trackRes.error && Array.isArray(trackRes.data)) {
    trackRes.data.forEach((row) => {
      const t = row as GpsTelemetryRow
      const cleanImei = String(t.imei || '').replace(/\s+/g, '').trim()
      if (cleanImei) telemetryMap.set(cleanImei, t)
      if (t.synced_at && (!lastSyncedAt || new Date(t.synced_at) > new Date(lastSyncedAt))) {
        lastSyncedAt = t.synced_at
      }
    })
  }

  const responsesMap = new Map<string, GpsDailyResponseRow>()
  if (!respRes.error && Array.isArray(respRes.data)) {
    respRes.data.forEach((r) => {
      const row = r as GpsDailyResponseRow
      const key = String(row.no_fasilitas || row.nopol || '').trim().toUpperCase()
      if (key && !responsesMap.has(key)) {
        responsesMap.set(key, row)
      }
    })
  }

  const items: FacMonitoringItem[] = []
  let idx = 0
  masterBundle.dealers.forEach((dealer) => {
    dealer.units.forEach((u) => {
      if (!isUnitEligibleForFacMonitoring(u)) return
      idx += 1
      const cStatus = String(u.contract_status || 'LIVE').toUpperCase()
      const baseItem: FacMonitoringItem = {
        id: `U-${String(idx).padStart(3, '0')}`,
        no_fasilitas: u.no_fasilitas || '',
        dealer: dealer.dealer_name,
        cabang: dealer.cabang || '-',
        cover_area_id: null,
        area_cover: dealer.area_cover || '',
        can_respond_as_fac: false,
        asset_desc: `${u.unit} (${u.nopol})`,
        unit_name: u.unit || '',
        nopol: u.nopol || '',
        imei: u.imei_gps || '',
        status_kontrak: cStatus.includes('EXPIRED') ? 'EXPIRED' : 'LIVE',
        gps_installed: isUnitGpsInstalled(u),
        status_codes: [],
        catatan: '',
        plan_date: '',
        action_choice: '',
        needs_response_today: false,
        responded_valid: false,
        next_due_date: null,
        required_cooldown_days: 3,
        latest_response: null,
        telemetry: null,
      }
      items.push(
        evaluateFacItemStatusAndCooldown(
          baseItem,
          telemetryMap,
          responsesMap,
          assignedAreaIds,
          assignedAreaNames,
        ),
      )
    })
  })

  return { items, lastSyncedAt }
}

export async function triggerMcEasySyncV2(): Promise<{
  total_vehicles: number
  offline_count: number
  out_of_geofence_count: number
  low_battery_count: number
}> {
  const res = await fetch('/api/sync-gps-v2', { method: 'POST' })
  const json = (await res.json()) as {
    success?: boolean
    message?: string
    summary?: {
      total_vehicles?: number
      offline_count?: number
      out_of_geofence_count?: number
      low_battery_count?: number
    }
  }
  if (!res.ok || !json.success) {
    throw new Error(json.message || `HTTP ${res.status}`)
  }
  return {
    total_vehicles: json.summary?.total_vehicles ?? 0,
    offline_count: json.summary?.offline_count ?? 0,
    out_of_geofence_count: json.summary?.out_of_geofence_count ?? 0,
    low_battery_count: json.summary?.low_battery_count ?? 0,
  }
}

export async function saveFacDailyResponse(input: {
  item: FacMonitoringItem
  user: AuthUser
  actionChoice: string | null
  planDate: string | null
  keterangan: string
}): Promise<{ isTidakPasang: boolean }> {
  const { item, user, actionChoice, planDate, keterangan } = input
  const isTidakPasang = actionChoice === 'Tidak Dipasang'
  const todayStr = getTodayWibDateStr()
  const concernLabels = item.status_codes.map((c) => STATUS_MAP[c]?.name || c).join(', ')

  const payload = {
    response_date: todayStr,
    no_fasilitas: item.no_fasilitas || item.nopol,
    nopol: item.nopol || '',
    dealer_name: item.dealer || '',
    imei: item.imei || '',
    concern_codes: item.status_codes,
    concern_labels: isTidakPasang ? 'Tidak Pasang' : concernLabels,
    action_choice: actionChoice,
    plan_date: isTidakPasang ? null : planDate,
    keterangan: isTidakPasang ? 'Tidak diwajibkan pemasangan GPS' : keterangan,
    pic_nip: user.nip || null,
    pic_name: user.nama || user.email || null,
    updated_at: new Date().toISOString(),
  }

  const { error: upsertErr } = await supabase
    .from('tr_gps_daily_responses')
    .upsert([payload], { onConflict: 'response_date,no_fasilitas' })
  if (upsertErr) throw new Error(upsertErr.message)

  if (isTidakPasang && item.no_fasilitas) {
    await supabase
      .from('m_facility_unit')
      .update({ gps_status: 'Tidak Pasang' })
      .eq('no_fasilitas', item.no_fasilitas)
  }

  return { isTidakPasang }
}

export async function submitFacDailyGpsReport(
  myFacUnits: FacMonitoringItem[],
  user: AuthUser,
): Promise<{ waText: string }> {
  const now = new Date()
  const todayStr = getTodayWibDateStr()
  const tglFormatted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`

  let waText = `LAPORAN MONITORING GPS TANGGAL ${tglFormatted}\n\n`
  waText += `Summary Penggunaan GPS\n`
  waText += `GPS Terpasang : ${myFacUnits.filter((u) => u.status_kontrak === 'LIVE' && u.gps_installed).length}\n`
  waText += `GPS Belum Terpasang : ${myFacUnits.filter((u) => u.status_kontrak === 'LIVE' && !u.gps_installed).length}\n`
  waText += `GPS Belum Diambil : ${myFacUnits.filter((u) => u.status_kontrak === 'EXPIRED' && u.gps_installed).length}\n\n`

  const formatList = (arr: FacMonitoringItem[], includeGmaps = false) =>
    arr.length === 0
      ? '-\n'
      : arr
          .map((item) => {
            const planStr = item.plan_date ? ` [Plan: ${item.plan_date}]` : ''
            const ketStr = item.catatan ? ` (${item.catatan})` : ''
            const gmapsStr =
              includeGmaps && item.telemetry?.gmaps_url
                ? `\n  Maps: ${item.telemetry.gmaps_url}`
                : ''
            return `- ${item.dealer} - ${item.asset_desc.split(' (')[0]}${planStr}${ketStr}${gmapsStr}`
          })
          .join('\n') + '\n'

  waText += `GPS Belum Terpasang\n${formatList(myFacUnits.filter((u) => u.status_codes.includes('3')), false)}\n`
  waText += `GPS Belum Ambil\n${formatList(myFacUnits.filter((u) => u.status_codes.includes('2')), true)}\n`
  waText += `*Concern Notif GPS*\n`
  waText += `*GPS Offline*\n${formatList(myFacUnits.filter((u) => u.status_codes.includes('7')), true)}\n`
  waText += `*GPS Lepas*\n${formatList(myFacUnits.filter((u) => u.status_codes.includes('6')), true)}\n`
  waText += `*Baterai GPS Lemah*\n${formatList(myFacUnits.filter((u) => u.status_codes.includes('4')), true)}\n`
  waText += `*Unit Tidak Dishowroom*\n${formatList(myFacUnits.filter((u) => u.status_codes.includes('5')), true)}`

  const totalConcerns = myFacUnits.filter((u) => u.status_codes.length > 0).length
  const { error: subErr } = await supabase.from('tr_gps_daily_submissions').upsert(
    [
      {
        submission_date: todayStr,
        pic_nip: user.nip || user.email || 'UNKNOWN',
        pic_name: user.nama || user.email || null,
        total_monitored: myFacUnits.length,
        total_concerns: totalConcerns,
        total_responded: totalConcerns,
        submitted_at: new Date().toISOString(),
      },
    ],
    { onConflict: 'submission_date,pic_nip' },
  )
  if (subErr) throw new Error(subErr.message)

  try {
    await supabase.rpc('recalculate_all_priorities')
  } catch {
    // Non-blocking RPC
  }

  return { waText }
}
