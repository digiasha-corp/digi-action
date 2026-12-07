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

export interface EmployeeDossierDocument {
  label: string
  url: string
}

export interface EmployeePersonalDetail {
  employee_id: string
  ktp_number: string
  npwp: string
  pob: string
  dob: string
  gender: string
  religion: string
  marital_status: string
  spouse_name: string
  children_count: number
  children_names: string[]
  phone: string
  whatsapp: string
  address_ktp: string
  address_domicile: string
  domicile_lat: string
  domicile_lng: string
  emergency_contact_name: string
  emergency_contact_relation: string
  emergency_contact_phone: string
  foto_profile_url: string
  documents: EmployeeDossierDocument[]
}

export interface EmployeePayrollInfo {
  basic_salary: number
  allowance_jabatan: number
  allowance_transport: number
  allowance_komunikasi: number
  allowance_tempat_tinggal: number
  bank_name: string
  bank_account_no: string
  bank_account_holder: string
  effective_date: string
}

export interface EmployeeTransactionItem {
  id: string
  employee_id: string
  nip: string
  employee_name: string
  jabatan: string
  cabang: string
  transaction_types: string[]
  effective_date: string
  status: string
  is_applied: boolean
  employment_status: string
  created_by_nip: string
  created_at: string
  rawTx: Record<string, unknown>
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
