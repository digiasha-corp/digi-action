import type {
  JobPosition,
  MasterLevel,
  OrgUnit,
  OrgUnitType,
  OrgWorkLocation,
  SsoClient,
} from '@/features/organization/types'
import { supabase } from '@/lib/supabase'

// ======================== 1. UNIT ORGANISASI ========================

export async function fetchOrgUnits(): Promise<OrgUnit[]> {
  const { data, error } = await supabase
    .from('hr_organization_units')
    .select('*')
    .order('tipe_unit', { ascending: true })
    .order('nama_unit', { ascending: true })

  if (error || !Array.isArray(data)) return []
  return data.map((row) => ({
    id_unit: String(row.id_unit || ''),
    tipe_unit: (row.tipe_unit as OrgUnitType) || 'CABANG',
    nama_unit: String(row.nama_unit || ''),
    parent_unit_id: (row.parent_unit_id as string | null) ?? null,
    work_location_id: (row.work_location_id as string | null) ?? null,
    is_active: row.is_active !== false,
  }))
}

export async function upsertOrgUnit(unit: OrgUnit): Promise<void> {
  const payload = {
    id_unit: unit.id_unit.trim().toUpperCase(),
    tipe_unit: unit.tipe_unit,
    nama_unit: unit.nama_unit.trim(),
    parent_unit_id: unit.parent_unit_id || null,
    work_location_id: unit.work_location_id || null,
    is_active: unit.is_active,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase
    .from('hr_organization_units')
    .upsert(payload, { onConflict: 'id_unit' })
  if (error) throw new Error(error.message)
}

export async function deleteOrgUnit(idUnit: string): Promise<void> {
  const { error } = await supabase.from('hr_organization_units').delete().eq('id_unit', idUnit)
  if (error) throw new Error(error.message)
}

// ======================== 2. MASTER LEVEL (GRADE) ========================

export async function fetchMasterLevels(): Promise<MasterLevel[]> {
  const { data, error } = await supabase
    .from('hr_master_levels')
    .select('*')
    .order('bobot_level', { ascending: true })

  if (error || !Array.isArray(data)) return []
  return data.map((row) => ({
    id_level: String(row.id_level || ''),
    nama_level: String(row.nama_level || ''),
    bobot_level: Number(row.bobot_level || 1),
    is_active: row.is_active !== false,
  }))
}

export async function upsertMasterLevel(level: MasterLevel): Promise<void> {
  const payload = {
    id_level: level.id_level.trim().toUpperCase(),
    nama_level: level.nama_level.trim(),
    bobot_level: Number(level.bobot_level || 1),
    is_active: level.is_active,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase
    .from('hr_master_levels')
    .upsert(payload, { onConflict: 'id_level' })
  if (error) throw new Error(error.message)
}

export async function deleteMasterLevel(idLevel: string): Promise<void> {
  const { error } = await supabase.from('hr_master_levels').delete().eq('id_level', idLevel)
  if (error) throw new Error(error.message)
}

// ======================== 3. MASTER JABATAN & RBAC ========================

export async function fetchJobPositions(): Promise<JobPosition[]> {
  const { data, error } = await supabase
    .from('hr_job_positions')
    .select('*')
    .order('nama_jabatan', { ascending: true })

  if (error || !Array.isArray(data)) return []
  return data.map((row) => ({
    id_position: String(row.id_position || ''),
    nama_jabatan: String(row.nama_jabatan || ''),
    level_id: (row.level_id as string | null) ?? null,
    reports_to_unit_id: (row.reports_to_unit_id as string | null) ?? null,
    coordination_to_unit_id: (row.coordination_to_unit_id as string | null) ?? null,
    unit_id: (row.unit_id as string | null) ?? null,
    is_active: row.is_active !== false,
  }))
}

export async function upsertJobPosition(pos: JobPosition): Promise<void> {
  const payload = {
    id_position: pos.id_position.trim().toUpperCase(),
    nama_jabatan: pos.nama_jabatan.trim(),
    level_id: pos.level_id || null,
    reports_to_unit_id: pos.reports_to_unit_id || null,
    coordination_to_unit_id: pos.coordination_to_unit_id || null,
    unit_id: pos.unit_id || null,
    is_active: pos.is_active,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase
    .from('hr_job_positions')
    .upsert(payload, { onConflict: 'id_position' })
  if (error) throw new Error(error.message)
}

export async function deleteJobPosition(idPosition: string): Promise<void> {
  const { error } = await supabase
    .from('hr_job_positions')
    .delete()
    .eq('id_position', idPosition)
  if (error) throw new Error(error.message)
}

/**
 * Ambil seluruh mapping permission per position_id dalam bentuk Record<position_id, moduleKey[]>.
 */
export async function fetchAllPositionPermissions(): Promise<Record<string, string[]>> {
  const { data, error } = await supabase
    .from('hr_job_position_permissions')
    .select('position_id, permission_code')

  if (error || !Array.isArray(data)) return {}

  const map: Record<string, string[]> = {}
  for (const row of data) {
    const posId = String(row.position_id || '')
    const code = String(row.permission_code || '')
    if (!posId || !code.startsWith('digi_active:') || !code.endsWith(':view')) continue
    const moduleKey = code.replace('digi_active:', '').replace(':view', '')
    if (!map[posId]) map[posId] = []
    if (!map[posId].includes(moduleKey)) map[posId].push(moduleKey)
  }
  return map
}

/**
 * Simpan hak akses seluruh modul untuk 1 jabatan (digunakan di Modal Atur Akses Jabatan).
 */
export async function savePositionPermissions(
  positionId: string,
  moduleKeys: string[],
): Promise<void> {
  // Hapus permission digi_active lama milik jabatan ini
  const { error: delError } = await supabase
    .from('hr_job_position_permissions')
    .delete()
    .eq('position_id', positionId)
    .like('permission_code', 'digi_active:%:view')

  if (delError) throw new Error(delError.message)

  if (moduleKeys.length === 0) return

  const rows = Array.from(new Set(moduleKeys)).map((key) => ({
    position_id: positionId,
    permission_code: `digi_active:${key}:view`,
  }))

  const { error: insError } = await supabase
    .from('hr_job_position_permissions')
    .upsert(rows, { onConflict: 'position_id,permission_code' })

  if (insError) throw new Error(insError.message)
}

/**
 * Simpan hak akses 1 modul untuk banyak jabatan sekaligus (digunakan di Modal Atur per Modul).
 */
export async function saveModulePermissions(
  moduleKey: string,
  allowedPositionIds: string[],
): Promise<void> {
  const permCode = `digi_active:${moduleKey}:view`

  const { error: delError } = await supabase
    .from('hr_job_position_permissions')
    .delete()
    .eq('permission_code', permCode)

  if (delError) throw new Error(delError.message)

  if (allowedPositionIds.length === 0) return

  const rows = Array.from(new Set(allowedPositionIds)).map((positionId) => ({
    position_id: positionId,
    permission_code: permCode,
  }))

  const { error: insError } = await supabase
    .from('hr_job_position_permissions')
    .upsert(rows, { onConflict: 'position_id,permission_code' })

  if (insError) throw new Error(insError.message)
}

// ======================== 4. WORK LOCATION (GEOFENCE) ========================

export async function fetchOrgWorkLocations(): Promise<OrgWorkLocation[]> {
  const { data, error } = await supabase
    .from('hr_work_locations')
    .select('*')
    .order('nama_lokasi', { ascending: true })

  if (error || !Array.isArray(data)) return []
  return data.map((row) => ({
    id_work_location: String(row.id_work_location || row.id || ''),
    nama_lokasi: String(row.nama_lokasi || row.name || ''),
    alamat_lengkap: String(row.alamat_lengkap || ''),
    kota: String(row.kota || ''),
    provinsi: String(row.provinsi || ''),
    latitude: Number(row.latitude ?? row.lat ?? 0),
    longitude: Number(row.longitude ?? row.long ?? 0),
    radius_meter: Number(row.radius_meter || 100),
    is_active: row.is_active !== false,
  }))
}

export async function upsertOrgWorkLocation(loc: OrgWorkLocation): Promise<void> {
  const payload = {
    id_work_location: loc.id_work_location.trim().toUpperCase(),
    nama_lokasi: loc.nama_lokasi.trim(),
    alamat_lengkap: loc.alamat_lengkap.trim(),
    kota: loc.kota.trim(),
    provinsi: loc.provinsi.trim(),
    latitude: Number(loc.latitude),
    longitude: Number(loc.longitude),
    radius_meter: Number(loc.radius_meter || 100),
    is_active: loc.is_active,
    updated_at: new Date().toISOString(),
  }
  const { error } = await supabase
    .from('hr_work_locations')
    .upsert(payload, { onConflict: 'id_work_location' })
  if (error) throw new Error(error.message)
}

export async function deleteOrgWorkLocation(idWorkLocation: string): Promise<void> {
  const { error } = await supabase
    .from('hr_work_locations')
    .delete()
    .eq('id_work_location', idWorkLocation)
  if (error) throw new Error(error.message)
}

// ======================== 5. INTEGRASI SSO ========================

export async function fetchSsoClients(): Promise<SsoClient[]> {
  const { data, error } = await supabase.from('sso_clients').select('*').order('client_name')
  if (error || !Array.isArray(data)) return []
  return data.map((row) => ({
    id: row.id ? String(row.id) : undefined,
    client_id: String(row.client_id || ''),
    client_name: String(row.client_name || ''),
    app_url: String(row.app_url || row.redirect_uri || ''),
    description: String(row.description || ''),
    is_active: row.is_active !== false,
  }))
}

export async function toggleSsoClientStatus(clientId: string, isActive: boolean): Promise<void> {
  const { error } = await supabase
    .from('sso_clients')
    .update({ is_active: isActive })
    .eq('client_id', clientId)
  if (error) throw new Error(error.message)
}

export interface OrgEmployeeHolder {
  nip: string
  name: string
  position_id: string | null
}

export async function fetchOrgEmployeeHolders(): Promise<OrgEmployeeHolder[]> {
  const { data, error } = await supabase
    .from('hr_employees')
    .select('nip, name, position_id, status_kerja, deleted_at')
    .is('deleted_at', null)

  if (error || !Array.isArray(data)) return []
  return data
    .filter((row) => String(row.status_kerja || '').toUpperCase() !== 'NONAKTIF')
    .map((row) => ({
      nip: String(row.nip || '-'),
      name: String(row.name || 'Karyawan'),
      position_id: (row.position_id as string | null) ?? null,
    }))
}
