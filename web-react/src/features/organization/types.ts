export type OrgUnitType = 'HO' | 'AREA' | 'CABANG'

export interface OrgUnit {
  id_unit: string
  tipe_unit: OrgUnitType
  nama_unit: string
  parent_unit_id: string | null
  work_location_id: string | null
  is_active: boolean
}

export interface MasterLevel {
  id_level: string
  nama_level: string
  bobot_level: number
  is_active: boolean
}

export interface JobPosition {
  id_position: string
  nama_jabatan: string
  level_id: string | null
  reports_to_unit_id: string | null
  coordination_to_unit_id: string | null
  unit_id: string | null
  is_active: boolean
}

export interface OrgWorkLocation {
  id_work_location: string
  nama_lokasi: string
  alamat_lengkap: string
  kota: string
  provinsi: string
  latitude: number
  longitude: number
  radius_meter: number
  is_active: boolean
}

export interface SsoClient {
  id?: string
  client_id: string
  client_name: string
  app_url: string
  description: string
  is_active: boolean
}
