import type { AuthUser } from '@/features/auth/types'
import type { FacilityUnitItem } from '@/features/fac-visit/types'
import type {
  GpsActivityType,
  IdleGpsDevice,
  McEasyCheckData,
  McEasyCheckState,
} from '@/features/gps/types'
import { supabase } from '@/lib/supabase'

const MEDIA_BUCKET = 'digiasha-media'

export interface WorkLocationMeta {
  location_id: string
  name: string
}

export interface OrgUnitMeta {
  id_unit: string
  nama_unit: string
  work_location_id: string | null
  parent_unit_id: string | null
}

export function isUnitGpsInstalled(v: Pick<FacilityUnitItem, 'imei_gps' | 'gps_status'> | null | undefined): boolean {
  if (!v) return false
  const imei = String(v.imei_gps || '').replace(/\D/g, '').trim()
  const rawStatus = String(v.gps_status || '').trim().toLowerCase()

  if (
    rawStatus.includes('tidak pasang') ||
    rawStatus.includes('tidak dipasang') ||
    rawStatus.includes('belum pasang') ||
    rawStatus.includes('belum_pasang')
  ) {
    return false
  }
  if (imei.length >= 6) return true
  if (
    rawStatus === 'terpasang' ||
    rawStatus.includes('pelepasan') ||
    rawStatus.includes('belum lepas')
  ) {
    return true
  }
  return false
}

export function isUnitContractLive(v: Pick<FacilityUnitItem, 'contract_status'> | null | undefined): boolean {
  if (!v) return false
  const c = String(v.contract_status || '').trim().toUpperCase()
  return c === 'LIVE' || c.includes('LIVE')
}

export function isUnitContractInProcess(v: Pick<FacilityUnitItem, 'contract_status'> | null | undefined): boolean {
  if (!v) return false
  const c = String(v.contract_status || '').trim().toUpperCase()
  return (
    c.includes('ON PROCESS') ||
    c.includes('ON_PROCESS') ||
    c.includes('ON PROSES') ||
    c.includes('IN_PROCESS') ||
    c.includes('IN PROCESS')
  )
}

export function isVehicleEligibleForGpsActivity(
  v: FacilityUnitItem,
  actType: GpsActivityType,
): boolean {
  if (actType === 'Pasang GPS') {
    return (isUnitContractLive(v) || isUnitContractInProcess(v)) && !isUnitGpsInstalled(v)
  }
  return isUnitGpsInstalled(v)
}

export function normalizeStockWorkLocationName(
  rawName: string | null | undefined,
  workLocations: WorkLocationMeta[],
): string {
  const raw = String(rawName || '').trim()
  if (!raw) return ''
  const low = raw.toLowerCase()
  if (low === 'kantor pusat') return 'Head Office'
  if (low === 'kantor makassar') return 'Gowa Office'
  if (low === 'kantor balikpapan') return 'Balikpapan Office'
  const exact = workLocations.find((o) => o.name.trim().toLowerCase() === low)
  return exact ? exact.name : raw
}

export function getTargetGpsLocationForBranch(
  branchName: string | null | undefined,
  workLocations: WorkLocationMeta[],
  orgUnits: OrgUnitMeta[],
): string {
  const raw = String(branchName || '').trim()
  if (!raw) return ''
  const b = raw.toLowerCase()

  const directLoc = workLocations.find((o) => o.name.trim().toLowerCase() === b)
  if (directLoc) return directLoc.name

  if (orgUnits.length > 0) {
    const matchedUnit = orgUnits.find((u) => {
      const uName = u.nama_unit.trim().toLowerCase()
      const uId = u.id_unit.trim().toLowerCase()
      return uName === b || uId === b || (uName && b.includes(uName)) || (uName && uName.includes(b))
    })
    if (matchedUnit) {
      let wlId = matchedUnit.work_location_id
      if (!wlId && matchedUnit.parent_unit_id) {
        const parentUnit = orgUnits.find((p) => p.id_unit === matchedUnit.parent_unit_id)
        if (parentUnit?.work_location_id) wlId = parentUnit.work_location_id
      }
      if (wlId) {
        const linked = workLocations.find((o) => o.location_id === wlId)
        if (linked?.name) return linked.name
      }
    }
  }

  if (b.includes('makassar') || b.includes('mks') || b.includes('sulsel') || b.includes('gowa')) {
    const mks = workLocations.find((o) => /gowa|makassar/i.test(o.name))
    return mks ? mks.name : 'Gowa Office'
  }
  if (b.includes('balikpapan') || b.includes('bpp') || b.includes('kaltim')) {
    const bpp = workLocations.find((o) => /balikpapan/i.test(o.name))
    return bpp ? bpp.name : 'Balikpapan Office'
  }
  if (
    b.includes('tangerang') ||
    b.includes('tgr') ||
    b.includes('pusat') ||
    b.includes('ho') ||
    b.includes('jadetabek') ||
    b.includes('head office') ||
    b.includes('director')
  ) {
    const ho = workLocations.find((o) => /head office/i.test(o.name))
    return ho ? ho.name : 'Head Office'
  }
  return ''
}

export async function fetchGpsSupportMaster(): Promise<{
  idleGps: IdleGpsDevice[]
  workLocations: WorkLocationMeta[]
  orgUnits: OrgUnitMeta[]
}> {
  const [gpsRes, wlRes, unitRes] = await Promise.all([
    supabase
      .from('gps_devices')
      .select('imei, status_device, posisi_stock, tipe')
      .order('imei', { ascending: true }),
    supabase.from('hr_work_locations').select('id_work_location, nama_lokasi'),
    supabase.from('hr_organization_units').select('id_unit, nama_unit, work_location_id, parent_unit_id'),
  ])

  const idleGps: IdleGpsDevice[] = (gpsRes.data || [])
    .filter((g) => {
      const st = String(g.status_device || '').toUpperCase()
      return st === 'TERSEDIA' || st === 'IDLE' || st === 'READY' || st === ''
    })
    .map((g) => ({
      imei: String(g.imei || ''),
      status_device: String(g.status_device || 'TERSEDIA'),
      posisi_stock: String(g.posisi_stock || ''),
      tipe: String(g.tipe || ''),
    }))
    .filter((g) => g.imei !== '')

  const workLocations: WorkLocationMeta[] = (wlRes.data || []).map((w) => ({
    location_id: String(w.id_work_location || ''),
    name: String(w.nama_lokasi || ''),
  }))

  const orgUnits: OrgUnitMeta[] = (unitRes.data || []).map((u) => ({
    id_unit: String(u.id_unit || ''),
    nama_unit: String(u.nama_unit || ''),
    work_location_id: u.work_location_id ? String(u.work_location_id) : null,
    parent_unit_id: u.parent_unit_id ? String(u.parent_unit_id) : null,
  }))

  return { idleGps, workLocations, orgUnits }
}

export function calculateGpsDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return Math.round(R * c)
}

export function formatGpsDistanceLabel(meters: number | null | undefined): string {
  if (meters === null || meters === undefined || Number.isNaN(meters)) return '-'
  if (meters < 1000) return `${meters} m`
  return `${(meters / 1000).toFixed(2)} km (${meters.toLocaleString('id-ID')} m)`
}

export function formatGpsTimeWib(isoStr: string | null | undefined): string {
  if (!isoStr) return '-'
  try {
    const d = new Date(isoStr)
    if (Number.isNaN(d.getTime())) return isoStr
    return (
      d.toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB'
    )
  } catch {
    return isoStr
  }
}

export async function checkGpsRealtimeMcEasy(
  imeiRaw: string,
  userCoords: { lat: number; lng: number } | null,
): Promise<McEasyCheckState> {
  const imei = imeiRaw.replace(/\s+/g, '').trim()
  try {
    const apiRes = await fetch(`/api/mceasy?action=check_imei&imei=${encodeURIComponent(imei)}`)
    const json = (await apiRes.json()) as {
      success?: boolean
      found?: boolean
      message?: string
      data?: McEasyCheckData
    }
    if (!apiRes.ok || !json.success) {
      throw new Error(json.message || `Server McEasy merespons HTTP ${apiRes.status}`)
    }

    const warnings: string[] = []
    let distanceMeters: number | null = null

    if (!json.found || !json.data) {
      warnings.push(`IMEI ${imei} tidak terdaftar / tidak ditemukan di server McEasy.`)
      return { imei, checked: true, passed: false, warnings, data: null, distanceMeters: null }
    }

    const d = json.data
    if (
      userCoords &&
      typeof d.latitude === 'number' &&
      typeof d.longitude === 'number' &&
      (d.latitude !== 0 || d.longitude !== 0)
    ) {
      distanceMeters = calculateGpsDistanceMeters(
        userCoords.lat,
        userCoords.lng,
        d.latitude,
        d.longitude,
      )
      if (distanceMeters > 100) {
        warnings.push(
          `Posisi GPS berada ${formatGpsDistanceLabel(distanceMeters)} dari lokasi pemasangan (melebihi batas 100m).`,
        )
      }
    } else if (!userCoords) {
      warnings.push(
        'Lokasi GPS HP Anda tidak terdeteksi, sehingga jarak pemasangan (< 100m) tidak dapat diverifikasi.',
      )
    } else {
      warnings.push('Koordinat lokasi GPS di McEasy belum valid (0, 0).')
    }

    if (d.is_offline) {
      warnings.push(`Status GPS OFFLINE (${d.offline_reason || 'Alert McEasy'}).`)
    }

    if (d.battery === null || d.battery === undefined || Number.isNaN(d.battery)) {
      warnings.push('Persentase baterai GPS tidak terbaca dari server McEasy.')
    } else if (d.battery < 30) {
      warnings.push(`Baterai GPS lemah (${d.battery}%, batas aman minimal 30%).`)
    }

    return {
      imei,
      checked: true,
      passed: warnings.length === 0,
      warnings,
      data: d,
      distanceMeters,
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Gagal memeriksa status GPS ke McEasy.'
    return {
      imei,
      checked: true,
      passed: false,
      warnings: [`Gagal verifikasi real-time McEasy: ${errMsg}`],
      data: null,
      distanceMeters: null,
      errorMessage: errMsg,
    }
  }
}

async function uploadDataUrlPhoto(dataUrl: string, prefix: string): Promise<string> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_')
  const filePath = `gps/${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(filePath, blob, {
    contentType: blob.type || 'image/jpeg',
    upsert: true,
  })
  if (error) throw new Error(`Gagal upload foto ${prefix}: ${error.message}`)

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(filePath)
  return data.publicUrl
}

export interface SubmitGpsMaintenanceInput {
  user: AuthUser
  actType: GpsActivityType
  dealerName: string
  dealerCabang: string
  noFasilitas: string
  nopol: string
  unitDesc: string
  imeiLama: string
  imeiBaru: string
  fotoOldDataUrl: string | null
  fotoNewImeiDataUrl: string | null
  fotoPositionDataUrl: string | null
  catatanTeknis: string
  lat: number | null
  lng: number | null
  realtimeState: McEasyCheckState
  workLocations: WorkLocationMeta[]
  orgUnits: OrgUnitMeta[]
}

export async function submitGpsMaintenance(
  input: SubmitGpsMaintenanceInput,
): Promise<{ maintId: string; waText: string }> {
  const maintId = `GPSM-${Date.now()}-${Math.floor(Math.random() * 1000)}`

  const [fotoOldUrl, fotoNewUrl, fotoPosUrl] = await Promise.all([
    input.fotoOldDataUrl ? uploadDataUrlPhoto(input.fotoOldDataUrl, `GPS-OLD-${input.imeiLama}`) : Promise.resolve(''),
    input.fotoNewImeiDataUrl ? uploadDataUrlPhoto(input.fotoNewImeiDataUrl, `GPS-NEW-${input.imeiBaru}`) : Promise.resolve(''),
    input.fotoPositionDataUrl ? uploadDataUrlPhoto(input.fotoPositionDataUrl, `GPS-POS-${input.nopol}`) : Promise.resolve(''),
  ])

  const { error: maintErr } = await supabase.from('gps_maintenance').insert([
    {
      maint_id: maintId,
      nip: input.user.nip || null,
      dealer_name: input.dealerName,
      no_fasilitas: input.noFasilitas,
      nopol: input.nopol,
      act_type: input.actType,
      imei_lama: input.imeiLama || '',
      imei_baru: input.imeiBaru || '',
      foto_imei_lama_url: fotoOldUrl,
      foto_imei_baru_url: fotoNewUrl,
      foto_posisi_gps_url: fotoPosUrl,
      catatan_teknis: input.catatanTeknis,
      lat: input.lat,
      long: input.lng,
    },
  ])
  if (maintErr) throw new Error(`Gagal menyimpan log maintenance GPS: ${maintErr.message}`)

  if (input.noFasilitas) {
    const todayWib = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)
    if (input.actType === 'Ganti GPS' || input.actType === 'Pasang GPS') {
      const { error: unitErr } = await supabase
        .from('m_facility_unit')
        .update({
          imei_gps: input.imeiBaru,
          gps_status: 'Normal',
          aging_gps_maint: 0,
          last_visit_date: todayWib,
          updated_at: new Date().toISOString(),
        })
        .eq('no_fasilitas', input.noFasilitas)
      if (unitErr) throw new Error(`Gagal memperbarui data unit fasilitas: ${unitErr.message}`)
    } else if (input.actType === 'Cabut GPS') {
      const { error: unitErr } = await supabase
        .from('m_facility_unit')
        .update({
          imei_gps: '',
          gps_status: 'Tidak Pasang',
          aging_gps_maint: 0,
          last_visit_date: todayWib,
          updated_at: new Date().toISOString(),
        })
        .eq('no_fasilitas', input.noFasilitas)
      if (unitErr) throw new Error(`Gagal memperbarui data unit fasilitas: ${unitErr.message}`)
    }
  }

  const fallbackBranch = input.dealerCabang || input.user.cabang || ''
  const officeStockLoc =
    getTargetGpsLocationForBranch(fallbackBranch, input.workLocations, input.orgUnits) ||
    'Head Office'
  const installedPos = input.nopol
    ? `Terpasang di ${input.nopol}`
    : input.dealerName || 'Armada Mitra'

  if (input.actType === 'Ganti GPS') {
    if (input.imeiLama && input.imeiLama !== '-') {
      await supabase.from('gps_devices').upsert({
        imei: input.imeiLama,
        status_device: 'TERSEDIA',
        posisi_stock: officeStockLoc,
        last_updated: new Date().toISOString(),
      })
    }
    if (input.imeiBaru) {
      await supabase.from('gps_devices').upsert({
        imei: input.imeiBaru,
        status_device: 'TERPASANG',
        posisi_stock: installedPos,
        last_updated: new Date().toISOString(),
      })
    }
  } else if (input.actType === 'Cabut GPS') {
    if (input.imeiLama && input.imeiLama !== '-') {
      await supabase.from('gps_devices').upsert({
        imei: input.imeiLama,
        status_device: 'TERSEDIA',
        posisi_stock: officeStockLoc,
        last_updated: new Date().toISOString(),
      })
    }
  } else if (input.actType === 'Pasang GPS') {
    if (input.imeiBaru) {
      await supabase.from('gps_devices').upsert({
        imei: input.imeiBaru,
        status_device: 'TERPASANG',
        posisi_stock: installedPos,
        last_updated: new Date().toISOString(),
      })
    }
  }

  // Background sync gps_realtime
  fetch('/api/sync-gps-v2', { method: 'POST' }).catch(() => {})

  const maintGmapsUrl =
    input.realtimeState.data?.gmaps_url ||
    (input.lat !== null && input.lng !== null
      ? `https://www.google.com/maps?q=${input.lat},${input.lng}`
      : '')

  let waText = `*LAPORAN AKTIVITAS GPS MAINTENANCE*\n------------------------------------\n*Aktivitas:* ${input.actType}\n*Mitra:* ${input.dealerName}\n*No Fasilitas:* ${input.noFasilitas || '-'}\n*Kendaraan:* ${input.nopol} - ${input.unitDesc}\n`
  if (input.actType === 'Ganti GPS') {
    waText += `• IMEI Dicabut: ${input.imeiLama} [Foto OK]\n• IMEI Baru: ${input.imeiBaru} [Foto IMEI & Posisi OK]\n`
  } else if (input.actType === 'Cabut GPS') {
    waText += `• IMEI Dicabut: ${input.imeiLama} [Foto IMEI Dicabut OK]\n`
  } else if (input.actType === 'Pasang GPS') {
    waText += `• IMEI Terpasang: ${input.imeiBaru} [Foto IMEI & Posisi OK]\n`
  }
  if (fotoOldUrl) waText += `• Foto IMEI Dicabut: ${fotoOldUrl}\n`
  if (fotoNewUrl) waText += `• Foto IMEI Baru: ${fotoNewUrl}\n`
  if (fotoPosUrl) waText += `• Foto Posisi GPS: ${fotoPosUrl}\n`
  waText += `• Catatan Teknis: ${input.catatanTeknis}${maintGmapsUrl ? `\n• Link GMaps: ${maintGmapsUrl}` : ''}\n------------------------------------\n_Dikirim via Digiasha Field App_`

  return { maintId, waText }
}
