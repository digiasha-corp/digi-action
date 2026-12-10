import type {
  ActivityHistoryItem,
  ActivityPhoto,
  VisitUnitCheckRow,
} from '@/features/activity/types'
import { getTodayWibIso } from '@/features/fac-visit/services/facMasterService'
import { supabase } from '@/lib/supabase'

export function toWibDateStr(isoStr: string | null | undefined): string {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return ''
  return new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10)
}

export function formatDisplayDateTime(isoStr: string | null | undefined): string {
  if (!isoStr) return '-'
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return isoStr
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function mapVisitToActivityItem(row: Record<string, unknown>): ActivityHistoryItem {
  const createdAt = String(row.created_at || '')
  const dateStrWib = toWibDateStr(createdAt)
  const photos: ActivityPhoto[] = []
  if (row.selfie_photo_url) {
    photos.push({ label: 'Selfie Kunjungan', url: String(row.selfie_photo_url) })
  }
  if (row.onb_rumah_foto_url) {
    photos.push({ label: 'Foto Rumah (Onboarding)', url: String(row.onb_rumah_foto_url) })
  }
  if (row.onb_showroom_foto_url) {
    photos.push({ label: 'Foto Showroom (Onboarding)', url: String(row.onb_showroom_foto_url) })
  }
  if (Array.isArray(row.extra_photos)) {
    row.extra_photos.forEach((p, idx) => {
      const url = typeof p === 'string' ? p : String((p as Record<string, unknown>)?.url || '')
      if (url) photos.push({ label: `Foto Tambahan #${idx + 1}`, url })
    })
  }

  const issueParts = [
    row.issue_digiasha && row.issue_digiasha !== '-' ? `Digiasha: ${row.issue_digiasha}` : '',
    row.issue_internal && row.issue_internal !== '-' ? `Internal: ${row.issue_internal}` : '',
    row.issue_kompetitor && row.issue_kompetitor !== '-' ? `Kompetitor: ${row.issue_kompetitor}` : '',
  ].filter(Boolean)

  return {
    id: String(row.visit_id || row.id || ''),
    type: 'VISIT',
    typeLabel: 'Visit FAC',
    title: String(row.dealer_name || 'Mitra Dealer'),
    subtitle: `Lokasi: ${String(row.lokasi || '-')} • Bertemu: ${String(row.bertemu || '-')}`,
    notes:
      issueParts.length > 0
        ? issueParts.join(' | ')
        : `Stock: ${row.jumlah_stock ?? 0} • Penjualan: ${row.penjualan_bulan_ini ?? 0}`,
    createdAt,
    dateStrWib,
    isToday: dateStrWib === getTodayWibIso(),
    nip: String(row.nip || ''),
    cabang: String(row.cabang || ''),
    lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
    lng: row.long !== null && row.long !== undefined ? Number(row.long) : null,
    photos,
    raw: row,
  }
}

export function mapVisitMdToActivityItem(row: Record<string, unknown>): ActivityHistoryItem {
  const createdAt = String(row.created_at || '')
  const dateStrWib = toWibDateStr(createdAt)
  const isOnb = row.jenis_aktivitas === 'Onboarding'
  const photos: ActivityPhoto[] = []
  if (row.selfie_photo_url) {
    photos.push({ label: 'Selfie Kunjungan', url: String(row.selfie_photo_url) })
  }
  if (row.foto_tempat_usaha_url) {
    photos.push({ label: 'Foto Tempat Usaha', url: String(row.foto_tempat_usaha_url) })
  }

  if (isOnb) {
    return {
      id: String(row.visit_md_id || row.id || ''),
      type: 'VISIT_MD_ONBOARDING',
      typeLabel: 'Onboarding MD',
      title: String(row.dealer_name || 'Calon Mitra'),
      subtitle: `${String(row.jenis_calon_mitra || 'New')} • Tujuan: ${String(row.tujuan_kunjungan || '-')} • Bertemu: ${String(row.bertemu_dengan || '-')}`,
      notes: `Progres: ${String(row.status_proses_onboarding || '-')} | Plan: ${String(row.plan_selanjutnya || '-')}`,
      createdAt,
      dateStrWib,
      isToday: dateStrWib === getTodayWibIso(),
      nip: String(row.nip || ''),
      cabang: String(row.cabang || ''),
      lat: row.visit_lat !== null && row.visit_lat !== undefined ? Number(row.visit_lat) : null,
      lng: row.visit_long !== null && row.visit_long !== undefined ? Number(row.visit_long) : null,
      photos,
      raw: row,
    }
  }

  const seg4NoInfo = Boolean(row.segmen4_no_info)
  return {
    id: String(row.visit_md_id || row.id || ''),
    type: 'VISIT_MD_MAINTAIN',
    typeLabel: 'Maintain MD',
    title: String(row.dealer_name || 'Mitra'),
    subtitle: `Bertemu: ${String(row.bertemu_dengan || '-')} • ${
      seg4NoInfo
        ? 'Tanpa Info Stok'
        : `Cash: ${row.penjualan_cash ?? 0} / Credit: ${row.penjualan_credit_po ?? 0}`
    }`,
    notes: seg4NoInfo
      ? 'Kondisi Mitra: Tidak ada info'
      : `Stock: ${row.stock_kunjungan ?? 0} (Idle BPKB: ${row.stock_idle_bpkb ?? 0}) • Potensi: ${String(row.potensi_sales || '-')}`,
    createdAt,
    dateStrWib,
    isToday: dateStrWib === getTodayWibIso(),
    nip: String(row.nip || ''),
    cabang: String(row.cabang || ''),
    lat: row.visit_lat !== null && row.visit_lat !== undefined ? Number(row.visit_lat) : null,
    lng: row.visit_long !== null && row.visit_long !== undefined ? Number(row.visit_long) : null,
    photos,
    raw: row,
  }
}

export function mapOnboardingToActivityItem(row: Record<string, unknown>): ActivityHistoryItem {
  const createdAt = String(row.created_at || '')
  const dateStrWib = toWibDateStr(createdAt)
  const photos: ActivityPhoto[] = []
  if (row.foto_showroom_url) {
    photos.push({ label: 'Foto Tempat Usaha', url: String(row.foto_showroom_url) })
  }
  if (row.foto_ktp_url && row.foto_ktp_url !== row.foto_showroom_url) {
    photos.push({ label: 'Foto Selfie / KTP', url: String(row.foto_ktp_url) })
  }

  let parsedNotes = String(row.catatan_survey || '-')
  if (parsedNotes.trim().startsWith('{')) {
    try {
      const m = JSON.parse(parsedNotes) as Record<string, unknown>
      parsedNotes = String(m.catatan || m.status_proses || '-')
    } catch {
      // keep raw
    }
  }

  return {
    id: String(row.onboarding_id || row.id || ''),
    type: 'ONBOARDING',
    typeLabel: 'Onboarding',
    title: String(row.dealer_name || 'Calon Mitra'),
    subtitle: `Owner: ${String(row.owner_name || '-')} • Tahap: ${String(row.status_pipeline || row.survei_kelayakan || 'Penawaran')}`,
    notes: parsedNotes,
    createdAt,
    dateStrWib,
    isToday: dateStrWib === getTodayWibIso(),
    nip: String(row.nip || ''),
    cabang: String(row.cabang || ''),
    lat: row.lokasi_lat !== null && row.lokasi_lat !== undefined ? Number(row.lokasi_lat) : null,
    lng: row.lokasi_long !== null && row.lokasi_long !== undefined ? Number(row.lokasi_long) : null,
    photos,
    raw: row,
  }
}

export function mapGpsToActivityItem(row: Record<string, unknown>): ActivityHistoryItem {
  const createdAt = String(row.created_at || '')
  const dateStrWib = toWibDateStr(createdAt)
  const photos: ActivityPhoto[] = []
  if (row.foto_imei_lama_url) {
    photos.push({ label: 'Foto IMEI Dicabut', url: String(row.foto_imei_lama_url) })
  }
  if (row.foto_imei_baru_url) {
    photos.push({ label: 'Foto IMEI Baru', url: String(row.foto_imei_baru_url) })
  }
  if (row.foto_posisi_gps_url) {
    photos.push({ label: 'Foto Posisi GPS', url: String(row.foto_posisi_gps_url) })
  }

  return {
    id: String(row.maint_id || row.id || ''),
    type: 'GPS',
    typeLabel: 'GPS Maint.',
    title: `${String(row.act_type || 'GPS')} — ${String(row.dealer_name || '-')}`,
    subtitle: `Nopol: ${String(row.nopol || '-')} • Fas: ${String(row.no_fasilitas || '-')} • IMEI: ${String(row.imei_baru || row.imei_lama || '-')}`,
    notes: String(row.catatan_teknis || '-'),
    createdAt,
    dateStrWib,
    isToday: dateStrWib === getTodayWibIso(),
    nip: String(row.nip || ''),
    cabang: '',
    lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
    lng: row.long !== null && row.long !== undefined ? Number(row.long) : null,
    photos,
    raw: row,
  }
}

export async function fetchPersonalActivityHistory(
  userNip: string | null,
): Promise<ActivityHistoryItem[]> {
  let qVisit = supabase
    .from('tr_laporan_visit')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)
  let qOnb = supabase
    .from('tr_onboarding_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)
  let qGps = supabase
    .from('gps_maintenance')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)
  let qVisitMd = supabase
    .from('tr_visit_md')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)

  if (userNip) {
    qVisit = qVisit.eq('nip', userNip)
    qOnb = qOnb.eq('nip', userNip)
    qGps = qGps.eq('nip', userNip)
    qVisitMd = qVisitMd.eq('nip', userNip)
  }

  const [resVisit, resOnb, resGps, resVisitMd] = await Promise.all([
    qVisit,
    qOnb,
    qGps,
    qVisitMd,
  ])

  const visitLogs = (resVisit.data || []).map((r) =>
    mapVisitToActivityItem(r as Record<string, unknown>),
  )
  const mdRawRows = (!resVisitMd.error && Array.isArray(resVisitMd.data) ? resVisitMd.data : []) as Record<
    string,
    unknown
  >[]
  const mdLogs = mdRawRows.map(mapVisitMdToActivityItem)

  const mdLinkedOnbIds = new Set(mdRawRows.map((r) => String(r.onboarding_id || '')).filter(Boolean))
  const onbLogs = (resOnb.data || [])
    .filter((o) => {
      if (mdLinkedOnbIds.has(String(o.onboarding_id || ''))) return false
      if (String(o.catatan_survey || '').includes('"from_visit_md":true')) return false
      return true
    })
    .map((r) => mapOnboardingToActivityItem(r as Record<string, unknown>))

  const gpsLogs = (resGps.data || []).map((r) =>
    mapGpsToActivityItem(r as Record<string, unknown>),
  )

  return [...visitLogs, ...mdLogs, ...onbLogs, ...gpsLogs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export async function fetchVisitUnitChecks(visitId: string): Promise<VisitUnitCheckRow[]> {
  if (!visitId) return []
  const { data, error } = await supabase
    .from('tr_visit_unit_check')
    .select('*')
    .eq('visit_id', visitId)
    .order('created_at', { ascending: true })

  if (error || !Array.isArray(data)) return []
  return data.map((r) => ({
    id: String(r.id || ''),
    visit_id: String(r.visit_id || ''),
    no_fasilitas: String(r.no_fasilitas || ''),
    nopol: String(r.nopol || ''),
    unit: String(r.unit || ''),
    status_keberadaan: String(r.status_keberadaan || '-'),
    gps_match: String(r.gps_match || '-'),
    catatan: String(r.catatan || '-'),
    foto_unit_url: String(r.foto_unit_url || ''),
  }))
}

export async function saveActivitySameDayEdit(
  item: ActivityHistoryItem,
  updates: Record<string, unknown>,
): Promise<void> {
  if (!item.isToday) {
    throw new Error('Transaksi hari sebelumnya bersifat FINAL dan tidak dapat diedit.')
  }

  if (item.type === 'VISIT') {
    const { error } = await supabase
      .from('tr_laporan_visit')
      .update(updates)
      .eq('visit_id', item.id)
    if (error) throw new Error(error.message)
    return
  }

  if (item.type === 'VISIT_MD_MAINTAIN' || item.type === 'VISIT_MD_ONBOARDING') {
    const { error } = await supabase
      .from('tr_visit_md')
      .update(updates)
      .eq('visit_md_id', item.id)
    if (error) throw new Error(error.message)
    return
  }

  if (item.type === 'GPS') {
    const { error } = await supabase
      .from('gps_maintenance')
      .update(updates)
      .eq('maint_id', item.id)
    if (error) throw new Error(error.message)
    return
  }

  if (item.type === 'ONBOARDING') {
    const { error } = await supabase
      .from('tr_onboarding_log')
      .update(updates)
      .eq('onboarding_id', item.id)
    if (error) throw new Error(error.message)
  }
}
