export type AbsenType = 'Absen Datang' | 'Absen Pulang'

export interface WorkLocation {
  id: string
  name: string
  lat: number
  long: number
  maxRadiusMeter: number
}

export interface NearestOfficeResult {
  office: WorkLocation
  distanceMeter: number
  isInsideRadius: boolean
}

export interface SubmitAbsensiInput {
  nip: string
  nama: string
  cabang: string
  jenisAbsen: AbsenType
  lat: number
  long: number
  nearestOfficeName: string
  distanceMeter: number
  maxRadiusMeter: number
  selfieFile: File
}

export interface SubmitAbsensiResult {
  success: boolean
  message: string
  absenId?: string
  statusKehadiran?: 'TEPAT_WAKTU' | 'TERLAMBAT' | 'PULANG'
}
