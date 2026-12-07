import type { OrgUnit } from '@/features/organization/types'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'
import { supabase } from '@/lib/supabase'

export type AttCategory = 'TEPAT_WAKTU' | 'TERLAMBAT' | 'WFH' | 'CUTI' | 'SAKIT' | 'BELUM_ABSEN'

export const ATT_STATUS_OPTIONS: {
  value: AttCategory
  label: string
  badgeCls: string
}[] = [
  { value: 'TEPAT_WAKTU', label: 'Tepat Waktu', badgeCls: 'bg-emerald-100 text-emerald-800' },
  { value: 'TERLAMBAT', label: 'Terlambat', badgeCls: 'bg-rose-100 text-rose-800' },
  { value: 'WFH', label: 'WFH / Dinas', badgeCls: 'bg-sky-100 text-sky-800' },
  { value: 'CUTI', label: 'Cuti', badgeCls: 'bg-violet-100 text-violet-800' },
  { value: 'SAKIT', label: 'Sakit', badgeCls: 'bg-amber-100 text-amber-800' },
  { value: 'BELUM_ABSEN', label: 'Belum Absen', badgeCls: 'bg-slate-200 text-slate-700' },
]

export interface AttRawLogs {
  absensiLogs: Record<string, unknown>[]
  izinLogs: Record<string, unknown>[]
}

export interface AttEmployeeSummaryRow {
  nip: string
  nama: string
  jabatan: string
  cabang: string
  TEPAT_WAKTU: number
  TERLAMBAT: number
  WFH: number
  CUTI: number
  SAKIT: number
  BELUM_ABSEN: number
}

export interface AttDailyRow {
  tanggal: string
  nip: string
  nama: string
  jabatan: string
  cabang: string
  kategori: AttCategory
  jamMasuk: string
  jamPulang: string
  keterangan: string
}

export interface AttRecapComputed {
  totals: Record<AttCategory, number>
  summaryRows: AttEmployeeSummaryRow[]
  dailyRows: AttDailyRow[]
  dayCount: number
}

export function formatLocalIsoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export async function fetchAttendanceRawLogs(
  startDate: string,
  endDate: string,
): Promise<AttRawLogs> {
  const [absenRes, izinRes] = await Promise.all([
    supabase
      .from('hr_absensi_log')
      .select('*')
      .gte('timestamp', `${startDate}T00:00:00`)
      .lte('timestamp', `${endDate}T23:59:59`)
      .order('timestamp', { ascending: true }),
    supabase
      .from('hr_izin_log')
      .select('*')
      .lte('tgl_mulai', endDate)
      .gte('tgl_selesai', startDate)
      .not('status_approval', 'in', '("REJECTED","CANCELLED")')
      .order('timestamp', { ascending: true }),
  ])

  return {
    absensiLogs: Array.isArray(absenRes.data) ? (absenRes.data as Record<string, unknown>[]) : [],
    izinLogs: Array.isArray(izinRes.data) ? (izinRes.data as Record<string, unknown>[]) : [],
  }
}

function getUnitAncestors(unitId: string | null, unitMap: Map<string, OrgUnit>): Set<string> {
  const ancestors = new Set<string>()
  let curId = unitId
  let guard = 0
  while (curId && guard < 10) {
    ancestors.add(curId)
    const u = unitMap.get(curId)
    curId = u?.parent_unit_id ?? null
    guard++
  }
  return ancestors
}

export function computeAttendanceRecap(params: {
  startDate: string
  endDate: string
  employees: EmployeeDirectoryItem[]
  units: OrgUnit[]
  logs: AttRawLogs
  selectedHo: string[]
  selectedArea: string[]
  selectedCabang: string[]
  selectedEmployees: string[]
  selectedStatuses: AttCategory[]
}): AttRecapComputed {
  const {
    startDate,
    endDate,
    employees,
    units,
    logs,
    selectedHo,
    selectedArea,
    selectedCabang,
    selectedEmployees,
    selectedStatuses,
  } = params

  const todayStr = formatLocalIsoDate(new Date())
  const unitMap = new Map(units.map((u) => [u.id_unit, u]))
  const hoSet = new Set(selectedHo)
  const areaSet = new Set(selectedArea)
  const cabangSet = new Set(selectedCabang)
  const empSet = new Set(selectedEmployees)
  const statusSet = new Set<AttCategory>(selectedStatuses)

  // Hanya karyawan aktif (bukan calon / resign / phk / pensiun)
  const activeEmployees = employees.filter(
    (e) => e.is_active && e.status_kerja.toUpperCase() !== 'CALON' && !e.nip.startsWith('CAND-'),
  )

  const filteredEmployees = activeEmployees.filter((emp) => {
    if (empSet.size > 0 && !empSet.has(emp.nip)) return false
    if (hoSet.size > 0 || areaSet.size > 0 || cabangSet.size > 0) {
      const ancestors = getUnitAncestors(emp.location_id, unitMap)
      const matchHo = hoSet.size === 0 || Array.from(hoSet).some((id) => ancestors.has(id))
      const matchArea = areaSet.size === 0 || Array.from(areaSet).some((id) => ancestors.has(id))
      const matchCab = cabangSet.size === 0 || Array.from(cabangSet).some((id) => ancestors.has(id))
      if (!matchHo || !matchArea || !matchCab) return false
    }
    return true
  })

  // Build date range
  const dates: string[] = []
  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  if (sy && sm && sd && ey && em && ed) {
    const cur = new Date(sy, sm - 1, sd)
    const stop = new Date(ey, em - 1, ed)
    let guard = 0
    while (cur <= stop && guard < 366) {
      dates.push(formatLocalIsoDate(cur))
      cur.setDate(cur.getDate() + 1)
      guard++
    }
  }

  // Index logs by NIP
  const absenByNip = new Map<string, Record<string, unknown>[]>()
  for (const ab of logs.absensiLogs) {
    const k = String(ab.nip || '')
    const list = absenByNip.get(k) ?? []
    list.push(ab)
    absenByNip.set(k, list)
  }

  const izinByNip = new Map<string, Record<string, unknown>[]>()
  for (const iz of logs.izinLogs) {
    const k = String(iz.nip || '')
    const list = izinByNip.get(k) ?? []
    list.push(iz)
    izinByNip.set(k, list)
  }

  const totals: Record<AttCategory, number> = {
    TEPAT_WAKTU: 0,
    TERLAMBAT: 0,
    WFH: 0,
    CUTI: 0,
    SAKIT: 0,
    BELUM_ABSEN: 0,
  }
  const dailyRows: AttDailyRow[] = []
  const summaryRows: AttEmployeeSummaryRow[] = []

  for (const emp of filteredEmployees) {
    const empAbsens = absenByNip.get(emp.nip) ?? []
    const empIzins = izinByNip.get(emp.nip) ?? []

    const stat: AttEmployeeSummaryRow = {
      nip: emp.nip,
      nama: emp.name,
      jabatan: emp.jabatan || '-',
      cabang: emp.cabang || '-',
      TEPAT_WAKTU: 0,
      TERLAMBAT: 0,
      WFH: 0,
      CUTI: 0,
      SAKIT: 0,
      BELUM_ABSEN: 0,
    }

    for (const dStr of dates) {
      const [dy, dm, dd] = dStr.split('-').map(Number)
      const dObj = new Date(dy, dm - 1, dd)
      const isWeekend = dObj.getDay() === 0 || dObj.getDay() === 6
      const isFuture = dStr > todayStr

      const izin = empIzins.find((iz) => {
        const s = String(iz.tgl_mulai || '').split('T')[0]
        const e = String(iz.tgl_selesai || '').split('T')[0] || s
        return dStr >= s && dStr <= e
      })

      const absenMasuk = empAbsens.find((ab) => {
        const abDate = String(ab.timestamp || ab.created_at || '').split('T')[0]
        return abDate === dStr && String(ab.jenis_absen || '').toLowerCase().includes('datang')
      })

      const absenPulang = empAbsens.find((ab) => {
        const abDate = String(ab.timestamp || ab.created_at || '').split('T')[0]
        return abDate === dStr && String(ab.jenis_absen || '').toLowerCase().includes('pulang')
      })

      const jamMasuk = absenMasuk?.timestamp
        ? new Date(String(absenMasuk.timestamp)).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '-'
      const jamPulang = absenPulang?.timestamp
        ? new Date(String(absenPulang.timestamp)).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '-'

      let kategori: AttCategory | null = null
      let keterangan = ''

      if (izin) {
        const jenis = String(izin.jenis_izin || '').toLowerCase()
        if (jenis.includes('cuti')) {
          kategori = 'CUTI'
          keterangan = `Cuti (${String(izin.status_approval || 'Disetujui')}): ${String(izin.catatan || '-')}`
        } else if (jenis.includes('sakit')) {
          kategori = 'SAKIT'
          keterangan = `Sakit: ${String(izin.catatan || '-')}`
        } else if (jenis.includes('wfa') || jenis.includes('wfh') || jenis.includes('dinas')) {
          kategori = 'WFH'
          keterangan = `${String(izin.jenis_izin || 'WFH')}: ${String(izin.catatan || '-')}`
        }
      }

      if (!kategori && absenMasuk) {
        const isTerlambat =
          String(absenMasuk.status_kehadiran || '').toUpperCase() === 'TERLAMBAT' ||
          Number(absenMasuk.menit_terlambat || 0) > 0
        if (isTerlambat) {
          kategori = 'TERLAMBAT'
          keterangan = `Terlambat ${Number(absenMasuk.menit_terlambat || 0)} menit`
        } else {
          kategori = 'TEPAT_WAKTU'
          keterangan = 'Hadir tepat waktu'
        }
      } else if (!kategori && !isWeekend && !isFuture) {
        kategori = 'BELUM_ABSEN'
        keterangan = 'Belum absen / tidak ada perizinan'
      }

      if (kategori) {
        stat[kategori]++
        totals[kategori]++

        if (statusSet.size === 0 || statusSet.has(kategori)) {
          dailyRows.push({
            tanggal: dStr,
            nip: emp.nip,
            nama: stat.nama,
            jabatan: stat.jabatan,
            cabang: stat.cabang,
            kategori,
            jamMasuk,
            jamPulang,
            keterangan,
          })
        }
      }
    }

    const matchesStatus =
      statusSet.size === 0 || Array.from(statusSet).some((st) => stat[st] > 0)
    if (matchesStatus) {
      summaryRows.push(stat)
    }
  }

  dailyRows.sort((a, b) => b.tanggal.localeCompare(a.tanggal) || a.nama.localeCompare(b.nama, 'id'))

  return { totals, summaryRows, dailyRows, dayCount: dates.length }
}

export function exportAttendanceCsv(
  viewMode: 'summary' | 'daily',
  summaryRows: AttEmployeeSummaryRow[],
  dailyRows: AttDailyRow[],
): void {
  const isSummary = viewMode === 'summary'
  const rows = isSummary ? summaryRows : dailyRows
  if (rows.length === 0) {
    alert('Tidak ada data untuk diexport.')
    return
  }

  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const lines: string[] = []

  if (isSummary) {
    lines.push(
      [
        'NIP',
        'Nama',
        'Jabatan',
        'Unit/Cabang',
        'Tepat Waktu',
        'Terlambat',
        'WFH/Dinas',
        'Cuti',
        'Sakit',
        'Belum Absen',
      ]
        .map(esc)
        .join(','),
    )
    for (const r of summaryRows) {
      lines.push(
        [
          r.nip,
          r.nama,
          r.jabatan,
          r.cabang,
          r.TEPAT_WAKTU,
          r.TERLAMBAT,
          r.WFH,
          r.CUTI,
          r.SAKIT,
          r.BELUM_ABSEN,
        ]
          .map(esc)
          .join(','),
      )
    }
  } else {
    lines.push(
      ['Tanggal', 'NIP', 'Nama', 'Unit/Cabang', 'Status', 'Jam Masuk', 'Jam Pulang', 'Keterangan']
        .map(esc)
        .join(','),
    )
    for (const r of dailyRows) {
      lines.push(
        [r.tanggal, r.nip, r.nama, r.cabang, r.kategori, r.jamMasuk, r.jamPulang, r.keterangan]
          .map(esc)
          .join(','),
      )
    }
  }

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `rekap-absensi-${isSummary ? 'ringkasan' : 'harian'}-${formatLocalIsoDate(new Date())}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
