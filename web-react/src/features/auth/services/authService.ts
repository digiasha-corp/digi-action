import { supabase } from '@/lib/supabase'
import type { AuthUser, LoginResult } from '@/features/auth/types'

const STORAGE_KEY = 'DIGIASHA_AUTH_USER'

interface EmployeeRelationRow {
  id: string
  nip: string | null
  email: string | null
  name: string | null
  position_id: string | null
  location_id: string | null
  status_kerja: string | null
  deleted_at: string | null
  must_change_password: boolean | null
  hr_job_positions: { nama_jabatan: string | null } | { nama_jabatan: string | null }[] | null
  hr_organization_units:
    | { id_unit: string | null; nama_unit: string | null; tipe_unit: string | null }
    | { id_unit: string | null; nama_unit: string | null; tipe_unit: string | null }[]
    | null
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

export function getStoredAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function saveStoredAuthUser(user: AuthUser): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  } catch {
    // ignore storage quota errors
  }
}

export function clearStoredAuthUser(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

/**
 * Autentikasi menggunakan Supabase Auth + lookup NIP/Email di hr_employees,
 * identik dengan fungsi supabaseLogin() pada Digi-Action v1.
 */
export async function loginWithEmailOrNip(
  identifier: string,
  password: string,
): Promise<LoginResult> {
  const idTrim = identifier.trim()
  const passTrim = password.trim()

  if (!idTrim || !passTrim) {
    return {
      success: false,
      message: 'Mohon isi Email/NIP dan Kata Sandi terlebih dahulu.',
    }
  }

  // Proteksi calon karyawan (NIP sementara CAND-xxxx)
  if (idTrim.toUpperCase().startsWith('CAND-')) {
    return {
      success: false,
      message:
        'Akun Anda masih dalam tahap proses penerimaan karyawan dan belum dapat digunakan untuk masuk.',
    }
  }

  // 1. Resolve email dari hr_employees berdasarkan NIP atau Email
  let emailToLogin = idTrim
  try {
    const { data: empLookup, error: lookupError } = await supabase
      .from('hr_employees')
      .select('email, nip')
      .or(`nip.eq.${idTrim},email.eq.${idTrim}`)
      .single()

    if (!lookupError && empLookup) {
      if (empLookup.email && empLookup.email.includes('@')) {
        emailToLogin = empLookup.email
      } else if (empLookup.nip) {
        emailToLogin = `${empLookup.nip.toLowerCase()}@digiasha.com`
      }
    } else if (!emailToLogin.includes('@')) {
      emailToLogin = `${emailToLogin.toLowerCase()}@digiasha.com`
    }
  } catch {
    if (!emailToLogin.includes('@')) {
      emailToLogin = `${emailToLogin.toLowerCase()}@digiasha.com`
    }
  }

  // 2. Autentikasi Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
    email: emailToLogin,
    password: passTrim,
  })

  if (authError || !authData.user) {
    return {
      success: false,
      message:
        'Email/NIP atau kata sandi yang Anda masukkan belum sesuai. Silakan periksa kembali.',
    }
  }

  // 3. Ambil data profil karyawan + relasi jabatan & unit organisasi
  const { data: employees, error: empError } = await supabase
    .from('hr_employees')
    .select(
      `
      id, nip, email, name, position_id, location_id, status_kerja, deleted_at, must_change_password,
      hr_job_positions ( nama_jabatan ),
      hr_organization_units ( id_unit, nama_unit, tipe_unit, parent_unit_id )
    `,
    )
    .eq('user_id', authData.user.id)
    .limit(1)

  if (empError || !employees || employees.length === 0) {
    return {
      success: false,
      message: 'Data profil Anda belum terhubung. Silakan hubungi tim HR atau Administrator.',
    }
  }

  const emp = employees[0] as unknown as EmployeeRelationRow

  if (emp.status_kerja === 'NONAKTIF' || emp.deleted_at !== null) {
    return {
      success: false,
      message: 'Akun Anda saat ini sedang tidak aktif. Silakan hubungi tim HR atau Administrator.',
    }
  }

  // 4. Ambil Job Permissions
  let permissions: string[] = []
  if (emp.position_id) {
    try {
      const { data: jobPerms } = await supabase
        .from('hr_job_position_permissions')
        .select('permission_code')
        .eq('position_id', emp.position_id)

      if (jobPerms && jobPerms.length > 0) {
        permissions = jobPerms
          .map((p) => p.permission_code as string)
          .filter(Boolean)
      }
    } catch {
      // fallback below
    }
  }

  if (permissions.length === 0) {
    permissions = ['app.home.view']
  }

  const pos = unwrapSingle(emp.hr_job_positions)
  const unit = unwrapSingle(emp.hr_organization_units)

  const jabatanName = pos?.nama_jabatan || 'Karyawan'
  const unitName = unit?.nama_unit || 'Pusat'
  const unitId = emp.location_id || unit?.id_unit || ''
  const tipeUnit = unit?.tipe_unit || ''

  const authUser: AuthUser = {
    id: emp.id,
    employee_id: emp.id,
    nip: emp.nip,
    email: emp.email || emailToLogin,
    nama: emp.name || emailToLogin,
    jabatan: jabatanName,
    cabang: unitName,
    unit_id: unitId,
    tipe_unit: tipeUnit,
    area_cover: '',
    role: jabatanName,
    role_id: emp.position_id,
    status_ganti_pass: emp.must_change_password === true,
    permissions,
    user_id: authData.user.id,
  }

  saveStoredAuthUser(authUser)
  return { success: true, user: authUser }
}

export async function logoutSession(): Promise<void> {
  clearStoredAuthUser()
  try {
    await supabase.auth.signOut()
  } catch {
    // ignore signOut network error
  }
}

export async function changeOwnPassword(user: AuthUser, newPassword: string): Promise<void> {
  const clean = newPassword.trim()
  if (clean.length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.')
  }

  const { error: authErr } = await supabase.auth.updateUser({ password: clean })
  if (authErr) {
    throw new Error(authErr.message || 'Gagal memperbarui kata sandi.')
  }

  if (user.nip) {
    await supabase
      .from('hr_employees')
      .update({ must_change_password: false })
      .eq('nip', user.nip)
  } else if (user.id) {
    await supabase
      .from('hr_employees')
      .update({ must_change_password: false })
      .eq('id', user.id)
  }
}
