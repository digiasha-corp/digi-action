export const SOP_CATEGORIES = [
  'SOP Operasional',
  'Kebijakan HR',
  'Surat Keputusan',
  'Regulasi Bisnis',
  'Panduan Sistem',
  'Lainnya',
] as const

export type SopCategory = (typeof SOP_CATEGORIES)[number]

export interface KetentuanDoc {
  id: string
  judul: string
  nomor_dokumen: string
  kategori: string
  tgl_berlaku: string
  pdf_url: string
  file_name: string
  file_size: number
  allowed_roles: string[]
  is_active: boolean
  uploaded_by: string
  created_at?: string | null
  updated_at?: string | null
}

export interface SaveKetentuanInput {
  id?: string
  judul: string
  nomor_dokumen: string
  kategori: string
  tgl_berlaku: string
  pdf_url: string
  file_name: string
  file_size: number
  allowed_roles: string[]
  is_active: boolean
  uploaded_by: string
}
