export type IzinCategory = 'WFA' | 'Datang Terlambat' | 'Cuti' | 'Sakit'

export interface SupervisorInfo {
  nip: string
  nama: string
}

export interface SubmitIzinInput {
  nip: string
  nama: string
  cabang: string
  jenisIzin: IzinCategory
  tglMulai: string
  tglSelesai: string
  catatan: string
  jamTiba?: string
  lat: number
  long: number
  picApprovalNip: string
  picApprovalNama: string
  selfieFile?: File | null
}

export interface SubmitIzinResult {
  success: boolean
  izinId?: string
  message: string
}
