export interface AuthUser {
  id: string
  employee_id: string
  nip: string | null
  email: string
  nama: string
  jabatan: string
  cabang: string
  unit_id: string
  tipe_unit: string
  area_cover: string
  role: string
  role_id: string | null
  status_ganti_pass: boolean
  permissions: string[]
  user_id: string
}

export interface LoginResult {
  success: boolean
  user?: AuthUser
  message?: string
}
