export type CalendarCategory =
  | 'TEPAT_WAKTU'
  | 'TERLAMBAT'
  | 'WFH_ONTIME'
  | 'CUTI'
  | 'SAKIT'
  | 'ALPHA'
  | 'LIBUR'
  | 'FUTURE'

export interface AbsenLogRow {
  id?: string
  nip?: string
  nama_karyawan?: string
  cabang?: string
  jenis_absen?: string
  status_kehadiran?: string
  menit_terlambat?: number
  lokasi_absen?: string
  jarak_meter?: number
  selfie_url?: string
  foto_url?: string
  timestamp?: string
  created_at?: string
}

export interface IzinLogRow {
  izin_id?: string
  id?: string
  nip?: string
  nama?: string
  cabang?: string
  jenis_izin?: string
  tgl_mulai?: string
  tgl_selesai?: string
  catatan?: string
  selfie_url?: string
  status_approval?: string
  catatan_approval?: string
  pic_approval_nama?: string
  timestamp?: string
  created_at?: string
}

export interface CalendarDayEval {
  category: CalendarCategory
  name: string
  shortLabel: string
  subTime: string
  bgClass: string
  borderClass: string
  numClass: string
  textClass: string
}

export interface CalendarDayRecord {
  dateStr: string
  dayNum: number
  dayOfWeek: number
  isToday: boolean
  isSunday: boolean
  isSaturday: boolean
  isFuture: boolean
  evalResult: CalendarDayEval
  absenLogs: AbsenLogRow[]
  izinLogs: IzinLogRow[]
}

export interface TeamPicOption {
  id: string
  nip: string
  nama: string
  jabatan: string
  cabang: string
}

export type TeamSummaryCategory =
  | 'TEPAT_WAKTU'
  | 'TERLAMBAT'
  | 'BELUM_ABSEN'
  | 'CUTI'
  | 'SAKIT'
  | 'WFH'

export interface TeamSummaryDetailRow {
  tanggal: string
  nip: string
  nama: string
  cabang: string
  catatan: string
  fotoUrl: string
}

export interface TeamSummaryResult {
  counts: Record<TeamSummaryCategory, number>
  details: Record<TeamSummaryCategory, TeamSummaryDetailRow[]>
}
