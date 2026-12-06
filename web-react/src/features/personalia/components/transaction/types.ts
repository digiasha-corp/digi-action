export interface TxBenefitSnapshot {
  basicSalary: number
  allowJabatan: number
  allowTransport: number
  allowKomunikasi: number
  allowTempatTinggal: number
  allowPenempatan: number
  allowKemahalan: number
  allowMakan: number
  allowKhusus: number
  allowInsentif: number
  periodType: string // '1-30' | '16-15' | ''
  pphScheme: string // 'Not Set' | 'Net' | 'Gross' | 'Gross Up' | ''
  applyBpjsKes: boolean
  applyBpjsTk: boolean
  hasBpjsInfo: boolean
  bankName: string
  bankHolder: string
  bankAccount: string
}

export interface TxBiodataState {
  nama: string
  nik: string
  npwp: string
  pob: string
  dob: string
  gender: string
  religion: string
  marital: string
  spouse: string
  childrenCount: number
  children: string[]
  alamatKtp: string
  alamatDom: string
  lat: string
  lng: string
  phone: string
  wa: string
  emergName: string
  emergRel: string
  emergPhone: string
  education: string
  major: string
}

export type TxDocKey = 'cv' | 'ktp' | 'kk' | 'npwp' | 'kontrak'

export interface TxDocEntry {
  url: string
  name: string
}

export type TxDocsMap = Partial<Record<TxDocKey, TxDocEntry>>

export interface EmployeeTxContext {
  dob: string
  workLocationId: string
  unitId: string
  positionId: string
  levelId: string
  benefit: TxBenefitSnapshot
  biodata: TxBiodataState
  docs: TxDocsMap
}

export const EMPTY_BENEFIT_SNAPSHOT: TxBenefitSnapshot = {
  basicSalary: 0,
  allowJabatan: 0,
  allowTransport: 0,
  allowKomunikasi: 0,
  allowTempatTinggal: 0,
  allowPenempatan: 0,
  allowKemahalan: 0,
  allowMakan: 0,
  allowKhusus: 0,
  allowInsentif: 0,
  periodType: '',
  pphScheme: '',
  applyBpjsKes: true,
  applyBpjsTk: true,
  hasBpjsInfo: false,
  bankName: '',
  bankHolder: '',
  bankAccount: '',
}

export const EMPTY_BIODATA_STATE: TxBiodataState = {
  nama: '',
  nik: '',
  npwp: '',
  pob: '',
  dob: '',
  gender: 'Laki-laki',
  religion: 'Islam',
  marital: 'Belum Kawin',
  spouse: '',
  childrenCount: 0,
  children: [],
  alamatKtp: '',
  alamatDom: '',
  lat: '',
  lng: '',
  phone: '',
  wa: '',
  emergName: '',
  emergRel: '',
  emergPhone: '',
  education: 'S1',
  major: '',
}

export function formatRupiahDisplay(val: number): string {
  const num = Number.isFinite(val) ? val : 0
  return `Rp ${num.toLocaleString('id-ID')}`
}

export function formatRupiahInputVal(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  return parseInt(digits, 10).toLocaleString('id-ID')
}

export function parseRupiahInput(raw: string): number {
  const digits = raw.replace(/\D/g, '')
  return digits ? parseInt(digits, 10) : 0
}

export function compute50thBirthday(dobStr: string): { date: string | null; label: string } {
  if (!dobStr) return { date: null, label: 'Ulang Tahun ke-50 (Menunggu DOB)' }
  const dob = new Date(dobStr)
  if (Number.isNaN(dob.getTime())) {
    return { date: null, label: 'Ulang Tahun ke-50 (Format DOB tidak valid)' }
  }
  const endYear = dob.getFullYear() + 50
  const endMonth = String(dob.getMonth() + 1).padStart(2, '0')
  const endDay = String(dob.getDate()).padStart(2, '0')
  const iso = `${endYear}-${endMonth}-${endDay}`
  return { date: iso, label: `${iso} (Tepat Ulang Tahun ke-50)` }
}
