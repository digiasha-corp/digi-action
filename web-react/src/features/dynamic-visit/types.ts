export type SegmentType = 'CORE' | 'CUSTOM'

export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'multiselect'
  | 'tags'
  | 'checkbox'
  | 'photo'
  | 'geotag'
  | 'section_header'
  | 'info_box'

export type FieldColSpan = 'full' | 'half' | 'third'

export type FieldDisplayStyle =
  | 'default'
  | 'radio_cards'
  | 'segmented'
  | 'toggle'
  | 'stepper'
  | 'rating'

export type FieldAccentColor = 'indigo' | 'teal' | 'emerald' | 'amber' | 'rose' | 'slate'

export interface CustomFieldDef {
  key: string
  label: string
  type: CustomFieldType
  required: boolean
  placeholder?: string
  helperText?: string
  options?: string[] // untuk select & multiselect
  colSpan?: FieldColSpan
  displayStyle?: FieldDisplayStyle
  accentColor?: FieldAccentColor
}

export interface VisitSegment {
  segment_code: string
  title: string
  description: string
  segment_type: SegmentType
  icon_name: string
  fields_schema: CustomFieldDef[]
  is_active: boolean
}

export type VisibilityOperator =
  | 'eq'
  | 'neq'
  | 'contains'
  | 'gt'
  | 'is_true'
  | 'is_false'
  | 'not_empty'

export interface VisibilityCondition {
  field: string
  op: VisibilityOperator
  value?: string | number | boolean
}

export interface VisibilityRule {
  match: 'ALL' | 'ANY'
  conditions: VisibilityCondition[]
}

export interface PositionSegmentConfig {
  id?: string
  position_id: string
  segment_code: string
  sort_order: number
  is_required: boolean
  visibility_rule: VisibilityRule | null
}

export interface ResolvedPositionSegment extends PositionSegmentConfig {
  segment: VisitSegment
}

export interface DynamicFormContext {
  form: {
    lokasi: string
    bertemu: string
    dealer_id: string
  }
  dealer: {
    is_new_mitra: boolean
    live_units_count: number
    has_concern: boolean
    urgency_level: string
  }
  answers: Record<string, Record<string, unknown>>
}

export interface VisitSubmissionAnswerRecord {
  id: string
  submission_id: string
  segment_code: string
  segment_title: string
  payload: Record<string, unknown>
  created_at: string
}

export interface VisitSubmissionRecord {
  id: string
  visit_code: string
  employee_id: string | null
  nip: string
  employee_name: string | null
  position_id: string | null
  position_name: string | null
  dealer_id: string | null
  dealer_name: string | null
  lokasi: string | null
  bertemu: string | null
  lat: number | null
  lng: number | null
  selfie_url: string | null
  submitted_at: string
  answers: VisitSubmissionAnswerRecord[]
}

export const CORE_SEGMENTS_FALLBACK: VisitSegment[] = [
  {
    segment_code: 'IDENTITAS_KUNJUNGAN',
    title: 'Identitas Kunjungan & Pertemuan',
    description: 'Pilih Mitra (terhubung m_dealer & cover area), Lokasi Kunjungan, dan Bertemu Siapa.',
    segment_type: 'CORE',
    icon_name: 'Handshake',
    fields_schema: [],
    is_active: true,
  },
  {
    segment_code: 'CONCERN_PRIORITAS',
    title: 'Instruksi & Pemicu Prioritas',
    description: 'Menampilkan otomatis instruksi khusus supervisor & pemicu urgensi mitra/unit terpilih.',
    segment_type: 'CORE',
    icon_name: 'AlertTriangle',
    fields_schema: [],
    is_active: true,
  },
  {
    segment_code: 'VALIDASI_ONBOARDING',
    title: 'Validasi Onboarding (New Mitra)',
    description: 'Verifikasi Lokasi Rumah & Showroom lengkap dengan status kepemilikan, geotag, dan foto.',
    segment_type: 'CORE',
    icon_name: 'UserCheck',
    fields_schema: [],
    is_active: true,
  },
  {
    segment_code: 'KONDISI_SHOWROOM',
    title: 'Kondisi Showroom',
    description: 'Jumlah stock, penjualan bulan ini, issue Digiasha, internal mitra, dan kompetitor.',
    segment_type: 'CORE',
    icon_name: 'Store',
    fields_schema: [],
    is_active: true,
  },
  {
    segment_code: 'FASILITAS_AKTIF',
    title: 'Pemeriksaan Fasilitas Aktif',
    description: 'Checklist fisik seluruh unit LIVE / EXPIRED ber-GPS lengkap dengan foto unit & komitmen OVD.',
    segment_type: 'CORE',
    icon_name: 'Car',
    fields_schema: [],
    is_active: true,
  },
  {
    segment_code: 'BUKTI_LAPANGAN',
    title: 'Bukti Lapangan (GPS & Selfie)',
    description: 'Penguncian titik koordinat GPS wajib, Selfie Kunjungan kamera, dan Multi-Upload Foto/Video.',
    segment_type: 'CORE',
    icon_name: 'Camera',
    fields_schema: [],
    is_active: true,
  },
]
