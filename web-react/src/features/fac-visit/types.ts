export type UrgencyLevel = 'Sangat Penting' | 'Penting' | 'Moderat' | 'Normal'

export interface ConcernInfo {
  urgency: string
  note: string
  assignment_id?: string
  created_at?: string
}

export interface FacilityUnitItem {
  no_fasilitas: string
  dealer_name: string
  nopol: string
  unit: string
  contract_status: string
  jto_date: string | null
  overdue_days: number
  lifetime_days: number
  imei_gps: string
  gps_status: string
  last_visit_date: string | null
  aging_visit_unit: number
  aging_gps_maint: number
  priority_level: string
  priority_score: number
  priority_reason: string
  unit_concern: ConcernInfo | null
}

export interface DealerMasterItem {
  dealer_id: string
  dealer_name: string
  cabang: string
  area_cover: string
  productivity: string
  aging_visit_mitra: number
  last_visit_date: string | null
  urgent_units_count: number
  priority_level: string
  priority_score: number
  priority_reason: string
  created_at?: string | null
  dealer_concern: ConcernInfo | null
  units: FacilityUnitItem[]
}

export interface UnitUrgencyTrigger {
  level: UrgencyLevel
  score: number
  type: 'CONCERN_SUPERVISOR' | 'DB_PRIORITY'
  reason: string
}

export interface UnitUrgencyEval {
  level: UrgencyLevel
  score: number
  reason: string
  triggers: UnitUrgencyTrigger[]
}

export interface ComputedDealerPriority extends DealerMasterItem {
  level: UrgencyLevel
  score: number
  mitraLevel: UrgencyLevel
  mitraScore: number
  mitraReason: string
  urgentUnitsCount: number
  visitedToday: boolean
  isFullyDone: boolean
  hasUnresolvedUnits: boolean
  liveUnitsCount: number
}

export interface UserCoverAreaInfo {
  id: string
  nama_area: string
  dealer_names: string[]
}

export interface UnitCheckFormState extends FacilityUnitItem {
  is_ovd: boolean
  is_h3_jto: boolean
  is_expired_gps: boolean
  is_checked: boolean
  terlihat: 'Ya' | 'Tidak'
  foto_unit_data_url: string | null
  indikasi: string
  gps_match: 'Ya' | 'Tidak'
  info_unit: string[]
  komitmen: string
  tgl_komitmen: string
  ovd_plan: string
}

export interface OnboardingValidationState {
  visitRumah: boolean
  visitShowroom: boolean
  prevRumahValidated: boolean
  prevShowroomValidated: boolean
  domisiliStatus: string
  domisiliLat: number | null
  domisiliLng: number | null
  domisiliPhotoDataUrl: string | null
  domisiliNote: string
  showroomStatus: string
  showroomLat: number | null
  showroomLng: number | null
  showroomNote: string
}

export interface StockMediaItem {
  id: string
  type: 'image' | 'video'
  file?: File
  previewUrl: string
  dataUrl?: string
}
