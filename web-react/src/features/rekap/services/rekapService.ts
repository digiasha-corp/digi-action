import type { AuthUser } from '@/features/auth/types'
import type {
  AbsenLogRow,
  CalendarDayEval,
  IzinLogRow,
  TeamPicOption,
  TeamSummaryCategory,
  TeamSummaryDetailRow,
  TeamSummaryResult,
} from '@/features/rekap/types'
import { supabase } from '@/lib/supabase'

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
]

export const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
]

export function formatIsoDateLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export async function fetchMonthlyAttendanceForNip(
  nip: string,
  year: number,
  monthZeroBased: number,
): Promise<{ absenLogs: AbsenLogRow[]; izinLogs: IzinLogRow[] }> {
  const cleanNip = nip.trim()
  if (!cleanNip) return { absenLogs: [], izinLogs: [] }

  const totalDays = new Date(year, monthZeroBased + 1, 0).getDate()
  const ym = `${year}-${String(monthZeroBased + 1).padStart(2, '0')}`
  const startDate = `${ym}-01`
  const endDate = `${ym}-${String(totalDays).padStart(2, '0')}`

  const [absenRes, izinRes] = await Promise.all([
    supabase
      .from('hr_absensi_log')
      .select('*')
      .eq('nip', cleanNip)
      .gte('timestamp', `${startDate}T00:00:00`)
      .lte('timestamp', `${endDate}T23:59:59`)
      .order('timestamp', { ascending: true }),
    supabase
      .from('hr_izin_log')
      .select('*')
      .eq('nip', cleanNip)
      .lte('tgl_mulai', endDate)
      .gte('tgl_selesai', startDate)
      .order('timestamp', { ascending: true }),
  ])

  return {
    absenLogs: (absenRes.data ?? []) as AbsenLogRow[],
    izinLogs: (izinRes.data ?? []) as IzinLogRow[],
  }
}

/**
 * Evaluasi Prioritas Status Tanggal Presensi — 100% identik dengan evaluateDateAttendance di v1.
 */
export function evaluateDateAttendance(
  dateStr: string,
  absenLogs: AbsenLogRow[],
  izinLogs: IzinLogRow[],
  isFuture: boolean,
  isSunday: boolean,
): CalendarDayEval {
  const datangLog = absenLogs.find((l) => {
    const j = String(l.jenis_absen || '').toLowerCase()
    return j.includes('datang') || j.includes('masuk')
  })

  const approvedIzins = izinLogs.filter(
    (i) => String(i.status_approval || '').toUpperCase() === 'APPROVED',
  )
  const unapprovedIzins = izinLogs.filter(
    (i) => String(i.status_approval || '').toUpperCase() !== 'APPROVED',
  )

  const approvedCuti = approvedIzins.find((i) =>
    String(i.jenis_izin || '').toLowerCase().includes('cuti'),
  )
  const approvedSakit = approvedIzins.find((i) =>
    String(i.jenis_izin || '').toLowerCase().includes('sakit'),
  )
  const approvedWfh = approvedIzins.find((i) => {
    const j = String(i.jenis_izin || '').toLowerCase()
    return j.includes('wfa') || j.includes('wfh') || j.includes('terlambat') || j.includes('dinas')
  })

  let isWfhBefore9 = false
  let wfhSubmitTimeStr = ''
  if (approvedWfh) {
    const submitTs = approvedWfh.timestamp || approvedWfh.created_at
    if (submitTs) {
      const submitDate = new Date(submitTs)
      const subDateStr = formatIsoDateLocal(submitDate)
      const hours = submitDate.getHours()
      const minutes = submitDate.getMinutes()
      wfhSubmitTimeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
      if (subDateStr < dateStr) {
        isWfhBefore9 = true
      } else if (subDateStr === dateStr) {
        isWfhBefore9 = hours < 9 || (hours === 9 && minutes === 0)
      } else {
        isWfhBefore9 = true
      }
    } else {
      isWfhBefore9 = true
    }
  }

  let isDatangTepatWaktu = false
  let datangTimeStr = ''
  let isDatangTerlambat = false

  if (datangLog) {
    const ts = new Date(datangLog.timestamp || datangLog.created_at || '')
    const h = ts.getHours()
    const m = ts.getMinutes()
    datangTimeStr = Number.isNaN(h)
      ? ''
      : `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    const statusKehadiran = String(datangLog.status_kehadiran || '').toUpperCase()
    const menitTerlambat = Number(datangLog.menit_terlambat) || 0

    if (statusKehadiran === 'TEPAT_WAKTU' || menitTerlambat <= 0 || h < 9 || (h === 9 && m === 0)) {
      isDatangTepatWaktu = true
    } else {
      isDatangTerlambat = true
    }
  }

  // Tanggal mendatang
  if (isFuture) {
    if (approvedCuti) {
      return {
        category: 'CUTI',
        name: 'Izin Cuti (Disetujui)',
        shortLabel: 'Cuti',
        subTime: '',
        bgClass: 'bg-blue-100/90 hover:bg-blue-200/90',
        borderClass: 'border-blue-300',
        numClass: 'text-blue-900',
        textClass: 'text-blue-800',
      }
    }
    if (approvedWfh) {
      return {
        category: 'WFH_ONTIME',
        name: 'Izin WFH Terencana',
        shortLabel: 'WFH Plan',
        subTime: '',
        bgClass: 'bg-amber-100/90 hover:bg-amber-200/90',
        borderClass: 'border-amber-300',
        numClass: 'text-amber-900',
        textClass: 'text-amber-800',
      }
    }
    return {
      category: 'FUTURE',
      name: isSunday ? 'Hari Libur (Minggu)' : 'Mendatang',
      shortLabel: isSunday ? 'Libur' : '-',
      subTime: '',
      bgClass: isSunday ? 'bg-red-50/30' : 'bg-slate-50/60',
      borderClass: 'border-slate-200/60',
      numClass: isSunday ? 'text-red-400' : 'text-slate-400',
      textClass: 'text-slate-400',
    }
  }

  // Prioritas 1: Absen Datang Tepat Waktu -> Hijau pastel
  if (isDatangTepatWaktu) {
    return {
      category: 'TEPAT_WAKTU',
      name: 'Hadir Tepat Waktu',
      shortLabel: 'Tepat Waktu',
      subTime: datangTimeStr,
      bgClass: 'bg-emerald-100/90 hover:bg-emerald-200/90',
      borderClass: 'border-emerald-300',
      numClass: 'text-emerald-950',
      textClass: 'text-emerald-800 font-extrabold',
    }
  }

  // Prioritas 2: WFH / Izin Terlambat <= 09:00 APPROVED -> Kuning pastel
  if (approvedWfh && isWfhBefore9) {
    const isLatePermit = String(approvedWfh.jenis_izin || '').toLowerCase().includes('terlambat')
    return {
      category: 'WFH_ONTIME',
      name: isLatePermit ? 'Izin Terlambat (≤ 09:00)' : 'WFH Tepat Waktu (≤ 09:00)',
      shortLabel: isLatePermit ? 'Izin Telat' : 'WFH (≤09)',
      subTime: wfhSubmitTimeStr ? `Diajukan ${wfhSubmitTimeStr}` : '',
      bgClass: 'bg-amber-100/90 hover:bg-amber-200/90',
      borderClass: 'border-amber-300',
      numClass: 'text-amber-950',
      textClass: 'text-amber-800 font-extrabold',
    }
  }

  // Prioritas 3: Cuti APPROVED -> Biru pastel
  if (approvedCuti) {
    return {
      category: 'CUTI',
      name: 'Izin Cuti Resmi (Disetujui)',
      shortLabel: 'Cuti',
      subTime: 'Disetujui',
      bgClass: 'bg-blue-100/90 hover:bg-blue-200/90',
      borderClass: 'border-blue-300',
      numClass: 'text-blue-950',
      textClass: 'text-blue-800 font-extrabold',
    }
  }

  // Prioritas 4: Sakit APPROVED -> Abu-abu muda
  if (approvedSakit) {
    return {
      category: 'SAKIT',
      name: 'Izin Sakit (Disetujui)',
      shortLabel: 'Sakit',
      subTime: 'Disetujui',
      bgClass: 'bg-slate-200/90 hover:bg-slate-300/90',
      borderClass: 'border-slate-300',
      numClass: 'text-slate-900',
      textClass: 'text-slate-800 font-extrabold',
    }
  }

  // Prioritas 5: Terlambat > 09:00 atau Izin WFH/Terlambat baru diajukan > 09:00 -> Rose
  if (isDatangTerlambat || (approvedWfh && !isWfhBefore9)) {
    const reasonLabel = isDatangTerlambat ? `Telat (${datangTimeStr})` : 'Izin (>09:00)'
    return {
      category: 'TERLAMBAT',
      name: isDatangTerlambat ? 'Hadir Terlambat (> 09:00)' : 'Izin WFH Baru Diajukan > 09:00',
      shortLabel: reasonLabel,
      subTime: isDatangTerlambat
        ? datangTimeStr
        : wfhSubmitTimeStr
          ? `Diajukan ${wfhSubmitTimeStr}`
          : '',
      bgClass: 'bg-rose-100/90 hover:bg-rose-200/90',
      borderClass: 'border-rose-300',
      numClass: 'text-rose-950',
      textClass: 'text-rose-800 font-extrabold',
    }
  }

  // Hari Minggu libur
  if (isSunday) {
    return {
      category: 'LIBUR',
      name: 'Hari Libur Mingguan',
      shortLabel: 'Libur',
      subTime: '',
      bgClass: 'bg-slate-50/80 hover:bg-slate-100/80',
      borderClass: 'border-slate-200',
      numClass: 'text-red-500 font-bold',
      textClass: 'text-slate-400',
    }
  }

  // Prioritas 6: Alpha / Belum Absen / Izin belum disetujui -> Merah pastel
  const hasUnapproved = unapprovedIzins.length > 0
  return {
    category: 'ALPHA',
    name: hasUnapproved ? 'Izin Belum Disetujui Atasan' : 'Belum Absensi (Alpha)',
    shortLabel: hasUnapproved ? 'Pending Izin' : 'Alpha',
    subTime: hasUnapproved ? 'Belum Diakui' : 'Tidak Hadir',
    bgClass: 'bg-red-100/90 hover:bg-red-200/90',
    borderClass: 'border-red-300',
    numClass: 'text-red-950',
    textClass: 'text-red-800 font-extrabold',
  }
}

/**
 * Ambil daftar PIC yang berhak dipantau pada Presensi Tim:
 * Diri sendiri + seluruh bawahan rekursif via supervisor_id.
 */
export async function fetchTeamPicOptions(currentUser: AuthUser): Promise<TeamPicOption[]> {
  const { data: rawList, error } = await supabase
    .from('hr_employees')
    .select(
      'id, nip, name, supervisor_id, status_kerja, deleted_at, hr_organization_units(nama_unit), hr_job_positions(nama_jabatan)',
    )
    .is('deleted_at', null)
    .order('name', { ascending: true })

  const fallbackSelf: TeamPicOption[] = currentUser.nip
    ? [
        {
          id: currentUser.id,
          nip: currentUser.nip,
          nama: currentUser.nama || currentUser.nip,
          jabatan: currentUser.jabatan || currentUser.role || 'Karyawan',
          cabang: currentUser.cabang || '-',
        },
      ]
    : []

  if (error || !Array.isArray(rawList)) return fallbackSelf

  const activeList = rawList.filter((e) => {
    const st = String(e.status_kerja || '').toUpperCase()
    const nip = String(e.nip || '')
    return st !== 'CALON' && !nip.startsWith('CAND-') && !['RESIGN', 'PHK', 'PENSIUN', 'NONAKTIF'].includes(st)
  })

  const myNip = String(currentUser.nip || '').trim()
  const me = activeList.find((e) => String(e.nip || '').trim() === myNip || String(e.id) === currentUser.id)
  if (!me) return fallbackSelf

  const visited = new Set<string>()
  const collectSubordinates = (supId: string): typeof activeList => {
    const direct = activeList.filter(
      (e) => String(e.supervisor_id || '') === supId && !visited.has(String(e.id)),
    )
    let out = [...direct]
    for (const sub of direct) {
      visited.add(String(sub.id))
      out = out.concat(collectSubordinates(String(sub.id)))
    }
    return out
  }

  visited.add(String(me.id))
  const combined = [me, ...collectSubordinates(String(me.id))]

  const seenNip = new Set<string>()
  const result: TeamPicOption[] = []
  for (const emp of combined) {
    const nip = String(emp.nip || '').trim()
    if (!nip || seenNip.has(nip)) continue
    seenNip.add(nip)
    const posRaw = emp.hr_job_positions as
      | { nama_jabatan?: string }
      | { nama_jabatan?: string }[]
      | null
    const unitRaw = emp.hr_organization_units as
      | { nama_unit?: string }
      | { nama_unit?: string }[]
      | null
    const pos = Array.isArray(posRaw) ? posRaw[0] : posRaw
    const unit = Array.isArray(unitRaw) ? unitRaw[0] : unitRaw
    result.push({
      id: String(emp.id),
      nip,
      nama: String(emp.name || nip),
      jabatan: String(pos?.nama_jabatan || 'Karyawan'),
      cabang: String(unit?.nama_unit || '-'),
    })
  }

  return result.length > 0 ? result : fallbackSelf
}

/**
 * Hitung Summary Presensi Tim untuk rentang tanggal startDate..endDate.
 */
export async function fetchTeamSummaryRange(
  pics: TeamPicOption[],
  startDate: string,
  endDate: string,
): Promise<TeamSummaryResult> {
  const empty: TeamSummaryResult = {
    counts: { TEPAT_WAKTU: 0, TERLAMBAT: 0, BELUM_ABSEN: 0, CUTI: 0, SAKIT: 0, WFH: 0 },
    details: { TEPAT_WAKTU: [], TERLAMBAT: [], BELUM_ABSEN: [], CUTI: [], SAKIT: [], WFH: [] },
  }
  if (pics.length === 0) return empty

  const effectiveEnd = startDate > endDate ? startDate : endDate
  const nips = pics.map((p) => p.nip)

  const [absenRes, izinRes] = await Promise.all([
    supabase
      .from('hr_absensi_log')
      .select('*')
      .in('nip', nips)
      .gte('timestamp', `${startDate}T00:00:00`)
      .lte('timestamp', `${effectiveEnd}T23:59:59`)
      .order('timestamp', { ascending: true }),
    supabase
      .from('hr_izin_log')
      .select('*')
      .in('nip', nips)
      .lte('tgl_mulai', effectiveEnd)
      .gte('tgl_selesai', startDate)
      .eq('status_approval', 'APPROVED'),
  ])

  const absenList = (absenRes.data ?? []) as AbsenLogRow[]
  const izinList = (izinRes.data ?? []) as IzinLogRow[]
  const todayStr = formatIsoDateLocal(new Date())

  // Bangun daftar tanggal
  const dates: string[] = []
  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = effectiveEnd.split('-').map(Number)
  if (sy && sm && sd && ey && em && ed) {
    const cur = new Date(sy, sm - 1, sd)
    const stop = new Date(ey, em - 1, ed)
    let guard = 0
    while (cur <= stop && guard < 180) {
      dates.push(formatIsoDateLocal(cur))
      cur.setDate(cur.getDate() + 1)
      guard++
    }
  }

  for (const pic of pics) {
    const picAbsens = absenList.filter((a) => String(a.nip || '') === pic.nip)
    const picIzins = izinList.filter((i) => String(i.nip || '') === pic.nip)

    for (const dStr of dates) {
      const [dy, dm, dd] = dStr.split('-').map(Number)
      const dayOfWeek = new Date(dy, dm - 1, dd).getDay()
      const isSunday = dayOfWeek === 0
      const isFuture = dStr > todayStr
      if (isFuture) continue

      const dayAbsens = picAbsens.filter((a) => String(a.timestamp || '').slice(0, 10) === dStr)
      const dayIzins = picIzins.filter((i) => {
        const s = String(i.tgl_mulai || '').slice(0, 10)
        const e = String(i.tgl_selesai || '').slice(0, 10) || s
        return s && dStr >= s && dStr <= e
      })

      const ev = evaluateDateAttendance(dStr, dayAbsens, dayIzins, false, isSunday)
      if (ev.category === 'LIBUR' || ev.category === 'FUTURE') continue

      const datangLog = dayAbsens.find((l) => {
        const j = String(l.jenis_absen || '').toLowerCase()
        return j.includes('datang') || j.includes('masuk')
      })
      const izinMatch = dayIzins[0]

      const catKey: TeamSummaryCategory =
        ev.category === 'WFH_ONTIME'
          ? 'WFH'
          : ev.category === 'ALPHA'
            ? 'BELUM_ABSEN'
            : (ev.category as TeamSummaryCategory)

      const row: TeamSummaryDetailRow = {
        tanggal: dStr,
        nip: pic.nip,
        nama: pic.nama,
        cabang: pic.cabang,
        catatan:
          ev.category === 'TEPAT_WAKTU'
            ? `Masuk ${ev.subTime || '-'}`
            : ev.category === 'TERLAMBAT'
              ? datangLog?.menit_terlambat
                ? `Telat ${datangLog.menit_terlambat} mnt (${ev.subTime})`
                : ev.name
              : izinMatch?.catatan
                ? `${izinMatch.jenis_izin}: ${izinMatch.catatan}`
                : ev.name,
        fotoUrl: String(datangLog?.selfie_url || datangLog?.foto_url || izinMatch?.selfie_url || ''),
      }

      empty.counts[catKey] += 1
      empty.details[catKey].push(row)
    }
  }

  for (const key of Object.keys(empty.details) as TeamSummaryCategory[]) {
    empty.details[key].sort(
      (a, b) => b.tanggal.localeCompare(a.tanggal) || a.nama.localeCompare(b.nama, 'id'),
    )
  }

  return empty
}
