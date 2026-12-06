/**
 * Tipe data global & skema database Supabase Digi-Action.
 * Akan dilengkapi bertahap seiring migrasi Fase 1–3.
 */
export type UserRole = 'admin' | 'leader' | 'karyawan'

export interface EmployeeProfile {
  id: string
  nip: string | null
  nama: string
  email: string | null
  role: UserRole
  jabatan?: string | null
  area?: string | null
}
