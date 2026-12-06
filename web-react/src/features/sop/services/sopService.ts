import type { AuthUser } from '@/features/auth/types'
import type { KetentuanDoc, SaveKetentuanInput } from '@/features/sop/types'
import { SUPABASE_MEDIA_BUCKET, supabase } from '@/lib/supabase'

function parseAllowedRoles(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((r) => String(r)).filter(Boolean)
  }
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.map((r) => String(r)).filter(Boolean)
    } catch {
      return raw ? [raw] : ['ALL']
    }
  }
  return ['ALL']
}

export async function fetchKetentuanDocs(onlyActive = false): Promise<KetentuanDoc[]> {
  let query = supabase
    .from('m_ketentuan')
    .select('*')
    .order('tgl_berlaku', { ascending: false })
    .order('created_at', { ascending: false })

  if (onlyActive) {
    query = query.eq('is_active', true)
  }

  const { data, error } = await query
  if (error || !Array.isArray(data)) return []

  return data.map((row) => ({
    id: String(row.id),
    judul: String(row.judul || ''),
    nomor_dokumen: String(row.nomor_dokumen || ''),
    kategori: String(row.kategori || 'SOP Operasional'),
    tgl_berlaku: String(row.tgl_berlaku || ''),
    pdf_url: String(row.pdf_url || ''),
    file_name: String(row.file_name || ''),
    file_size: Number(row.file_size || 0),
    allowed_roles: parseAllowedRoles(row.allowed_roles),
    is_active: row.is_active !== false,
    uploaded_by: String(row.uploaded_by || '-'),
    created_at: (row.created_at as string | null) ?? null,
    updated_at: (row.updated_at as string | null) ?? null,
  }))
}

export async function uploadKetentuanPdf(file: File): Promise<{
  publicUrl: string
  fileName: string
  fileSize: number
}> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const filePath = `ketentuan/SOP_${Date.now()}_${safeName}`

  const { error } = await supabase.storage.from(SUPABASE_MEDIA_BUCKET).upload(filePath, file, {
    contentType: file.type || 'application/pdf',
    upsert: false,
  })
  if (error) {
    throw new Error(`Gagal mengunggah PDF: ${error.message}`)
  }

  const { data } = supabase.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(filePath)
  return {
    publicUrl: data.publicUrl,
    fileName: file.name,
    fileSize: file.size,
  }
}

export async function saveKetentuanDoc(input: SaveKetentuanInput): Promise<void> {
  const payload = {
    judul: input.judul.trim(),
    nomor_dokumen: input.nomor_dokumen.trim() || null,
    kategori: input.kategori,
    tgl_berlaku: input.tgl_berlaku,
    pdf_url: input.pdf_url.trim(),
    file_name: input.file_name || 'dokumen.pdf',
    file_size: input.file_size || 0,
    allowed_roles: input.allowed_roles.length > 0 ? input.allowed_roles : ['ALL'],
    is_active: input.is_active,
    uploaded_by: input.uploaded_by,
    updated_at: new Date().toISOString(),
  }

  if (input.id) {
    const { error } = await supabase.from('m_ketentuan').update(payload).eq('id', input.id)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase.from('m_ketentuan').insert([payload])
    if (error) throw new Error(error.message)
  }
}

export async function deleteKetentuanDoc(id: string): Promise<void> {
  const { error } = await supabase.from('m_ketentuan').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export function canUserReadKetentuan(doc: KetentuanDoc, user: AuthUser | null): boolean {
  if (!user) return false
  const roles = doc.allowed_roles
  if (roles.length === 0 || roles.includes('ALL')) return true

  const userTokens = [user.role_id, user.jabatan, user.role]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase().trim())

  return roles.some((r) => userTokens.includes(r.toLowerCase().trim()))
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}
