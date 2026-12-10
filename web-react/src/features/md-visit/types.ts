import type { FacilityUnitItem, UrgencyLevel } from '@/features/fac-visit/types'

export type MdJenisAktivitas = 'Maintain' | 'Onboarding'
export type MdJenisCalonMitra = 'New' | 'Existing Database'

export interface MdCoverAreaInfo {
  id_area: string
  nama_area: string
  cabang: string
}

export interface MdConcernInfo {
  urgency: string
  note: string
  assignment_id: string
  created_at: string
}

export interface MdDealerPriorityItem {
  dealer_id: string
  dealer_name: string
  cabang: string
  area_cover: string
  productivity: string
  last_visit_md_date: string | null
  aging_visit_md: number
  is_md_visited_today: boolean
  dealer_md_concern: MdConcernInfo | null
  units: FacilityUnitItem[]
  // Computed MD urgency
  mdLevel: UrgencyLevel
  mdScore: number
  mdReason: string
  agingMd: number
  isMdFullyDone: boolean
}

export interface ExistingOnboardingItem {
  id: string
  nip: string
  namaUsaha: string
  namaPemohon: string
  statusPipeline: 'Penawaran' | 'Coll Doc' | 'Survey'
  statusDb: string
  cabang: string
  cover_area_id: string | null
  alamat: string
  fotoShowroom: string
  stages: string[]
  documents: unknown[]
  fromVisitMd: boolean
  createdAt: string
}

export interface MdContractStatusEntry {
  no_fasilitas: string
  nopol: string
  unit: string
  contract_status: string
  statuses: string[]
}

export const MD_BERTEMU_OPTIONS = [
  'Owner',
  'Penanggung Jawab',
  'Keluarga',
  'Pekerja',
  'Tidak ada',
] as const

export const MD_TUJUAN_OPTIONS = ['Penawaran', 'Coll Doc', 'Survey'] as const

export const MD_POTENSI_SALES_OPTIONS = [
  'Tidak ada plan',
  'Tidak ada stock ready',
  'Tunggu info unit',
  'Akan di infokan',
  'Ada Plan pencairan',
  'Lainnya',
] as const

export const MD_UNIT_STATUS_OPTIONS = [
  'Ada Calon Pembeli',
  'Proses Kredit',
  'Sudah di DP',
  'Plan Pelunasan',
  'Plan Switch',
  'Plan Perpanjangan',
] as const
