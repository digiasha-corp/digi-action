export interface EmployeeDirectoryItem {
  id: string
  nip: string
  name: string
  email: string
  position_id: string | null
  jabatan: string
  location_id: string | null
  cabang: string
  supervisor_id: string | null
  status_kerja: string
  tanggal_masuk: string | null
  tanggal_selesai_kontrak: string | null
  is_active: boolean
}

export interface EmployeePersonalDetail {
  employee_id: string
  ktp_number: string
  pob: string
  dob: string
  gender: string
  religion: string
  marital_status: string
  phone: string
  address_ktp: string
  address_domicile: string
  emergency_contact_name: string
  emergency_contact_phone: string
  foto_profile_url: string
}

export interface EmployeeTransactionItem {
  id: string
  employee_id: string
  nip: string
  employee_name: string
  transaction_types: string[]
  effective_date: string
  status: string
  employment_status: string
  created_by_nip: string
  created_at: string
}

export interface MonthlyAttendanceSummary {
  nip: string
  nama: string
  cabang: string
  hadir: number
  tepatWaktu: number
  terlambat: number
  totalMenitTerlambat: number
  izinCount: number
}
