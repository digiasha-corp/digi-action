import type { CoverArea, DealerItem, PicEmployee } from '@/features/cover-area/types'
import { supabase } from '@/lib/supabase'

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

export async function fetchCoverAreas(): Promise<{
  areas: CoverArea[]
  multiPicTableReady: boolean
}> {
  const [areaRes, picRes] = await Promise.all([
    supabase
      .from('m_cover_area')
      .select(
        'id_area, nama_area, unit_id, pic_fac_id, pic_marketing_id, is_active, hr_organization_units(id_unit, nama_unit)',
      )
      .eq('is_active', true)
      .order('nama_area', { ascending: true }),
    supabase.from('m_cover_area_pics').select('cover_area_id, employee_id'),
  ])

  const multiPicTableReady = !picRes.error
  const picMap = new Map<string, string[]>()
  if (multiPicTableReady && Array.isArray(picRes.data)) {
    for (const r of picRes.data) {
      const aid = String(r.cover_area_id || '')
      const eid = String(r.employee_id || '')
      if (!aid || !eid) continue
      const list = picMap.get(aid) ?? []
      if (!list.includes(eid)) list.push(eid)
      picMap.set(aid, list)
    }
  }

  if (areaRes.error || !Array.isArray(areaRes.data)) {
    return { areas: [], multiPicTableReady }
  }

  const areas = areaRes.data.map((row) => {
    const unit = unwrapSingle(
      row.hr_organization_units as
        | { id_unit?: string; nama_unit?: string }
        | { id_unit?: string; nama_unit?: string }[]
        | null,
    )
    const idArea = String(row.id_area)
    const picFacId = (row.pic_fac_id as string | null) ?? null
    const picMktId = (row.pic_marketing_id as string | null) ?? null

    // Jika tabel m_cover_area_pics sudah siap, gunakan datanya; fallback ke kolom lama jika belum migrasi
    let picIds: string[] = []
    if (multiPicTableReady) {
      picIds = picMap.get(idArea) ?? []
    } else {
      if (picFacId) picIds.push(picFacId)
      if (picMktId && !picIds.includes(picMktId)) picIds.push(picMktId)
    }

    return {
      id_area: idArea,
      nama_area: String(row.nama_area || ''),
      unit_id: String(row.unit_id || ''),
      unit_name: String(unit?.nama_unit || row.unit_id || '-'),
      pic_fac_id: picFacId,
      pic_marketing_id: picMktId,
      pic_ids: picIds,
      is_active: row.is_active !== false,
    }
  })

  return { areas, multiPicTableReady }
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

async function syncLegacyAreaColumns(
  idArea: string,
  picIds: string[],
  employees: PicEmployee[],
): Promise<void> {
  const empMap = new Map(employees.map((e) => [e.id, e]))
  let legacyFacId: string | null = null
  let legacyMktId: string | null = null

  for (const eid of picIds) {
    const jab = String(empMap.get(eid)?.jabatan || '').toUpperCase()
    if (!legacyFacId && (jab.includes('FAC') || jab.includes('FIELD') || jab.includes('COLLECTION'))) {
      legacyFacId = eid
    }
    if (!legacyMktId && (jab.includes('MD') || jab.includes('MARKETING') || jab.includes('SALES'))) {
      legacyMktId = eid
    }
  }

  await supabase
    .from('m_cover_area')
    .update({
      pic_fac_id: legacyFacId,
      pic_marketing_id: legacyMktId,
      updated_at: new Date().toISOString(),
    })
    .eq('id_area', idArea)
}

/**
 * Simpan daftar PIC (multi-PIC lintas jabatan) untuk 1 Cover Area.
 * Sekaligus auto-sync kolom legacy pic_fac_id / pic_marketing_id agar v1 tetap kompatibel.
 */
export async function saveAreaMultiPics(
  idArea: string,
  nextPicIds: string[],
  employees: PicEmployee[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(nextPicIds.filter(Boolean)))

  const { error: delErr } = await supabase
    .from('m_cover_area_pics')
    .delete()
    .eq('cover_area_id', idArea)
  if (delErr) {
    throw new Error(
      `Tabel m_cover_area_pics belum aktif (${delErr.message}). Jalankan SQL supabase/45_cover_area_multi_pic.sql terlebih dahulu.`,
    )
  }

  if (uniqueIds.length > 0) {
    const { error: insErr } = await supabase.from('m_cover_area_pics').insert(
      uniqueIds.map((employee_id) => ({
        cover_area_id: idArea,
        employee_id,
      })),
    )
    if (insErr) throw new Error(insErr.message)
  }

  await syncLegacyAreaColumns(idArea, uniqueIds, employees)
}

/**
 * Simpan daftar Cover Area yang dipegang oleh 1 PIC (mode "Atur per PIC").
 */
export async function savePicCoverAreas(
  employeeId: string,
  nextAreaIds: string[],
  allAreas: CoverArea[],
  employees: PicEmployee[],
): Promise<void> {
  const uniqueAreaIds = Array.from(new Set(nextAreaIds.filter(Boolean)))

  const { error: delErr } = await supabase
    .from('m_cover_area_pics')
    .delete()
    .eq('employee_id', employeeId)
  if (delErr) {
    throw new Error(
      `Tabel m_cover_area_pics belum aktif (${delErr.message}). Jalankan SQL supabase/45_cover_area_multi_pic.sql terlebih dahulu.`,
    )
  }

  if (uniqueAreaIds.length > 0) {
    const { error: insErr } = await supabase.from('m_cover_area_pics').insert(
      uniqueAreaIds.map((cover_area_id) => ({
        cover_area_id,
        employee_id: employeeId,
      })),
    )
    if (insErr) throw new Error(insErr.message)
  }

  // Sync kolom legacy hanya pada area yang berubah
  const nextSet = new Set(uniqueAreaIds)
  for (const area of allAreas) {
    const hadPic = area.pic_ids.includes(employeeId)
    const hasPic = nextSet.has(area.id_area)
    if (hadPic !== hasPic) {
      const updatedPicIds = hasPic
        ? [...area.pic_ids, employeeId]
        : area.pic_ids.filter((id) => id !== employeeId)
      await syncLegacyAreaColumns(area.id_area, updatedPicIds, employees)
    }
  }
}
