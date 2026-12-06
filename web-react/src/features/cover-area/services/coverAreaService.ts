import type { CoverArea, DealerItem, PicEmployee } from '@/features/cover-area/types'
import { supabase } from '@/lib/supabase'

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

export async function fetchCoverAreas(): Promise<CoverArea[]> {
  const { data, error } = await supabase
    .from('m_cover_area')
    .select(
      'id_area, nama_area, unit_id, pic_fac_id, pic_marketing_id, is_active, hr_organization_units(id_unit, nama_unit)',
    )
    .eq('is_active', true)
    .order('nama_area', { ascending: true })

  if (error || !Array.isArray(data)) return []

  return data.map((row) => {
    const unit = unwrapSingle(
      row.hr_organization_units as
        | { id_unit?: string; nama_unit?: string }
        | { id_unit?: string; nama_unit?: string }[]
        | null,
    )
    return {
      id_area: String(row.id_area),
      nama_area: String(row.nama_area || ''),
      unit_id: String(row.unit_id || ''),
      unit_name: String(unit?.nama_unit || row.unit_id || '-'),
      pic_fac_id: (row.pic_fac_id as string | null) ?? null,
      pic_marketing_id: (row.pic_marketing_id as string | null) ?? null,
      is_active: row.is_active !== false,
    }
  })
}

export async function fetchDealersForCoverArea(): Promise<DealerItem[]> {
  const { data, error } = await supabase
    .from('m_dealer')
    .select('dealer_id, dealer_name, cabang, area_cover, cover_area_id, status')
    .order('dealer_name', { ascending: true })

  if (error || !Array.isArray(data)) return []

  return data.map((row) => ({
    dealer_id: String(row.dealer_id),
    dealer_name: String(row.dealer_name || ''),
    cabang: String(row.cabang || '-'),
    area_cover: String(row.area_cover || ''),
    cover_area_id: (row.cover_area_id as string | null) ?? null,
    status: String(row.status || 'AKTIF'),
  }))
}

export async function fetchPicEmployees(): Promise<PicEmployee[]> {
  const { data, error } = await supabase
    .from('hr_employees')
    .select(
      'id, nip, name, location_id, status_kerja, deleted_at, hr_job_positions(nama_jabatan), hr_organization_units(nama_unit)',
    )
    .is('deleted_at', null)
    .order('name', { ascending: true })

  if (error || !Array.isArray(data)) return []

  return data
    .filter((row) => String(row.status_kerja || '').toUpperCase() !== 'NONAKTIF')
    .map((row) => {
      const pos = unwrapSingle(
        row.hr_job_positions as { nama_jabatan?: string } | { nama_jabatan?: string }[] | null,
      )
      const unit = unwrapSingle(
        row.hr_organization_units as { nama_unit?: string } | { nama_unit?: string }[] | null,
      )
      return {
        id: String(row.id),
        nip: String(row.nip || '-'),
        name: String(row.name || 'Karyawan'),
        jabatan: String(pos?.nama_jabatan || 'Staff'),
        cabang: String(unit?.nama_unit || '-'),
        location_id: (row.location_id as string | null) ?? null,
      }
    })
}

export async function createCoverArea(namaArea: string, unitId: string): Promise<void> {
  const { error } = await supabase.from('m_cover_area').insert([
    {
      nama_area: namaArea.trim(),
      unit_id: unitId,
      is_active: true,
    },
  ])
  if (error) throw new Error(error.message)
}

export async function updateCoverArea(
  idArea: string,
  namaArea: string,
  unitId: string,
): Promise<void> {
  const { error } = await supabase
    .from('m_cover_area')
    .update({
      nama_area: namaArea.trim(),
      unit_id: unitId,
      updated_at: new Date().toISOString(),
    })
    .eq('id_area', idArea)
  if (error) throw new Error(error.message)
}

export async function deactivateCoverArea(idArea: string): Promise<void> {
  // Lepaskan mitra dari area ini terlebih dahulu
  await supabase.from('m_dealer').update({ cover_area_id: null }).eq('cover_area_id', idArea)

  const { error } = await supabase
    .from('m_cover_area')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id_area', idArea)
  if (error) throw new Error(error.message)
}

export async function updateAreaDealers(
  idArea: string,
  previousDealerIds: string[],
  nextDealerIds: string[],
): Promise<void> {
  const nextSet = new Set(nextDealerIds)
  const prevSet = new Set(previousDealerIds)

  const toRemove = previousDealerIds.filter((id) => !nextSet.has(id))
  const toAdd = nextDealerIds.filter((id) => !prevSet.has(id))

  if (toRemove.length > 0) {
    const { error } = await supabase
      .from('m_dealer')
      .update({ cover_area_id: null })
      .in('dealer_id', toRemove)
    if (error) throw new Error(error.message)
  }

  if (toAdd.length > 0) {
    const { error } = await supabase
      .from('m_dealer')
      .update({ cover_area_id: idArea })
      .in('dealer_id', toAdd)
    if (error) throw new Error(error.message)
  }
}

export async function updateAreaPics(
  idArea: string,
  picFacId: string | null,
  picMarketingId: string | null,
): Promise<void> {
  const { error } = await supabase
    .from('m_cover_area')
    .update({
      pic_fac_id: picFacId || null,
      pic_marketing_id: picMarketingId || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id_area', idArea)
  if (error) throw new Error(error.message)
}
