import type { AuthUser } from '@/features/auth/types'
import { supabase } from '@/lib/supabase'

const ALL_MODULES = [
  'priority',
  'priority_md',
  'assignment',
  'visit',
  'visit_md',
  'visit_dynamic',
  'visit_form_builder',
  'onboarding',
  'pipeline',
  'gps',
  'fac',
  'history',
  'laporan_activity',
  'cover_area_management',
  'izin',
  'persetujuan',
  'attendance_summary',
  'rekap_tim',
  'slip_gaji',
  'personalia',
  'expense_claim',
  'internal_memo',
  'employee_loan',
  'helpdesk_support',
  'ketentuan',
  'sop_management',
  'organization_setting',
  'banner_info',
  'stok_gps',
  'settings',
]

function expandSettingsPerms(perms: string[]): string[] {
  const set = new Set(perms)
  if (set.has('settings')) {
    set.add('banner_info')
    set.add('stok_gps')
  }
  return Array.from(set)
}

/**
 * Ambil daftar permission_code terbaru langsung dari hr_job_position_permissions
 * berdasarkan position_id jabatan user.
 */
export async function fetchJobPositionPermissions(
  positionId: string | null,
): Promise<string[] | null> {
  if (!positionId) return null
  try {
    const { data, error } = await supabase
      .from('hr_job_position_permissions')
      .select('permission_code')
      .eq('position_id', positionId)

    if (error || !Array.isArray(data)) return null
    return data.map((row) => row.permission_code as string).filter(Boolean)
  } catch {
    return null
  }
}

/**
 * Resolusi hak akses modul Digi-Action secara STRICT sesuai setting jabatan
 * di hr_job_position_permissions (format: digi_active:<module_key>:view).
 *
 * Hanya menu yang memang di-setting untuk jabatan user yang akan tampil
 * di halaman Menu maupun di modal "Atur Menu" Home.
 */
export function getPermissionsForUser(user: AuthUser | null): string[] {
  if (!user) return []

  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    // 1. Prioritas utama: permission resmi Digi-Action per jabatan
    const digiActivePerms = user.permissions
      .filter((p) => typeof p === 'string' && p.startsWith('digi_active:') && p.endsWith(':view'))
      .map((p) => p.replace('digi_active:', '').replace(':view', ''))

    if (digiActivePerms.length > 0) {
      return expandSettingsPerms(digiActivePerms)
    }

    // 2. Fallback untuk format permission legacy (non digi_active)
    const nonHomePerms = user.permissions.filter((p) => p && p !== 'app.home.view')
    if (nonHomePerms.length > 0) {
      const extracted = new Set<string>()
      nonHomePerms.forEach((p) => {
        const parts = p.split(':')
        extracted.add(parts.length >= 2 ? parts[1] : p)
      })
      const permStr = nonHomePerms.join(' ')
      if (permStr.includes('payslip')) extracted.add('slip_gaji')
      if (permStr.includes('leave_permit')) extracted.add('izin')
      if (permStr.includes('visit_dealer')) extracted.add('visit')
      if (permStr.includes('task_assignment')) extracted.add('assignment')
      if (extracted.size > 0) {
        return Array.from(extracted)
      }
    }
  }

  // 3. Fallback khusus Super Admin (R-01) hanya jika belum ada row di hr_job_position_permissions
  const roleId = String(user.role_id || '').toLowerCase()
  if (roleId === 'r-01' || roleId.includes('admin')) {
    return ALL_MODULES
  }

  return []
}
