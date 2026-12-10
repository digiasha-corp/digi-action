export type ActivityItemType =
  | 'VISIT'
  | 'VISIT_MD_MAINTAIN'
  | 'VISIT_MD_ONBOARDING'
  | 'ONBOARDING'
  | 'GPS'

export type HistoryTypeFilter = 'ALL' | 'VISIT' | 'VISIT_MD_MAINTAIN' | 'ONBOARDING' | 'GPS'

export type ActivityDivisionFilter = 'ALL' | 'FAC' | 'MD'
export type ActivityListTab = 'ALL' | 'VISIT' | 'MD_MAINT' | 'ONB' | 'GPS'
export type PicStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE'

export interface ActivityPhoto {
  label: string
  url: string
}

export interface ActivityHistoryItem {
  id: string
  type: ActivityItemType
  typeLabel: string
  title: string
  subtitle: string
  notes: string
  createdAt: string
  dateStrWib: string
  isToday: boolean
  nip: string
  cabang: string
  lat: number | null
  lng: number | null
  photos: ActivityPhoto[]
  raw: Record<string, unknown>
  // Enriched in Laporan Activity
  picName?: string
  picNip?: string
  picCabang?: string
  picIsActive?: boolean
}

export interface VisitUnitCheckRow {
  id: string
  visit_id: string
  no_fasilitas: string
  nopol: string
  unit: string
  status_keberadaan: string
  gps_match: string
  catatan: string
  foto_unit_url: string
}

export interface ActivityEmployeeMeta {
  id: string
  nip: string
  nama: string
  cabang: string
  isActive: boolean
}
