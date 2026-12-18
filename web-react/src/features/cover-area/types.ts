export interface CoverArea {
  id_area: string
  nama_area: string
  unit_id: string
  unit_name: string
  pic_fac_id: string | null
  pic_marketing_id: string | null
  /** Multi-PIC (N:M) — semua employee_id yang ditugaskan ke cover area ini (lintas jabatan) */
  pic_ids: string[]
  is_active: boolean
}

export interface DealerItem {
  dealer_id: string
  dealer_name: string
  cabang: string
  area_cover: string
  cover_area_id: string | null
  status: string
}

export interface PicEmployee {
  id: string
  nip: string
  name: string
  jabatan: string
  cabang: string
  location_id: string | null
}
