import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  Layers,
  Loader2,
  Lock,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CustomFacilitySegmentRenderer } from '@/features/dynamic-visit/components/CustomFacilitySegmentRenderer'
import { CustomSegmentRenderer } from '@/features/dynamic-visit/components/CustomSegmentRenderer'
import { DynamicOptionsFilterBox } from '@/features/dynamic-visit/components/DynamicOptionsFilterBox'
import {
  FieldRuleEditorBox,
  PlaceholderChipBar,
} from '@/features/dynamic-visit/components/FieldRuleEditorBox'
import { SegmentPreviewModal } from '@/features/dynamic-visit/components/SegmentPreviewModal'
import { WaTemplateEditorBox } from '@/features/dynamic-visit/components/WaTemplateEditorBox'
import {
  deleteCustomVisitSegment,
  upsertVisitSegment,
} from '@/features/dynamic-visit/services/dynamicVisitService'
import type {
  CustomFieldDef,
  CustomFieldType,
  FacilitySegmentConfig,
  FacilityUnitFilterMode,
  FieldAccentColor,
  FieldColSpan,
  FieldDataSource,
  FieldDisplayStyle,
  MasterInfoFieldKey,
  SegmentDisplayMode,
  UnitContractFilter,
  UnitRepeaterSubField,
  UnitRepeaterSubFieldType,
  VisitSegment,
} from '@/features/dynamic-visit/types'

interface SegmentBuilderTabProps {
  segments: VisitSegment[]
  tableReady: boolean
}

const FIELD_TYPES: { value: CustomFieldType; label: string }[] = [
  { value: 'text', label: 'Teks Singkat' },
  { value: 'textarea', label: 'Teks Panjang (Paragraf)' },
  { value: 'number', label: 'Angka / Stepper / Rating' },
  { value: 'date', label: 'Tanggal' },
  { value: 'select', label: 'Pilih 1 (Dropdown / Kartu / Tab)' },
  { value: 'multiselect', label: 'Multi-Pilih (Tag)' },
  { value: 'tags', label: 'Daftar Poin / Multi-Chip (Ketik + Enter)' },
  { value: 'checkbox', label: 'Ya/Tidak (Checkbox / Switch)' },
  { value: 'photo', label: 'Foto Kamera' },
  { value: 'video', label: 'Video Kamera' },
  { value: 'media', label: 'Foto / Video Kamera' },
  { value: 'geotag', label: 'Tag Lokasi GPS' },
  { value: 'gps_check', label: 'Cek Status GPS Real-Time (McEasy)' },
  { value: 'master_info', label: 'Info Master Otomatis (m_dealer / Priority)' },
  { value: 'unit_repeater', label: 'Checklist / Form Per-Unit (m_facility_unit)' },
  { value: 'section_header', label: '— Sub-Judul / Pemisah Blok —' },
  { value: 'info_box', label: '— Kotak Info / Panduan —' },
]

const DATA_SOURCE_OPTIONS: { value: FieldDataSource; label: string }[] = [
  { value: 'manual', label: 'Input Manual (Ketik Opsi)' },
  { value: 'm_dealer', label: 'Master Mitra (m_dealer)' },
  { value: 'm_facility_unit', label: 'Unit Aktif Mitra (m_facility_unit)' },
]

const DEALER_FIELD_OPTIONS: { value: string; label: string }[] = [
  { value: 'dealer_name', label: 'Nama Mitra (Default)' },
  { value: 'cabang', label: 'Cabang (Unik)' },
  { value: 'area_cover', label: 'Cover Area (Unik)' },
  { value: 'productivity', label: 'Status Produktivitas' },
  { value: 'priority_level', label: 'Level Urgensi Priority' },
]

const FACILITY_FIELD_OPTIONS: { value: string; label: string }[] = [
  { value: 'nopol_unit', label: 'Nopol — Nama Unit (Default)' },
  { value: 'no_fasilitas', label: 'No. Fasilitas' },
  { value: 'nopol', label: 'No. Polisi (Nopol)' },
  { value: 'unit', label: 'Nama / Tipe Kendaraan' },
  { value: 'imei_gps', label: 'IMEI GPS Terpasang' },
  { value: 'contract_status', label: 'Status Kontrak' },
  { value: 'gps_status', label: 'Status GPS' },
]

const CONTRACT_FILTER_OPTIONS: { value: UnitContractFilter; label: string }[] = [
  { value: 'LIVE', label: 'LIVE / Extend saja' },
  { value: 'LIVE_EXPIRED', label: 'LIVE + EXPIRED' },
  { value: 'ON_PROCESS', label: 'ON PROCESS saja' },
  { value: 'ALL', label: 'Semua Status Kontrak' },
]

const MASTER_INFO_OPTIONS: { key: MasterInfoFieldKey; label: string }[] = [
  { key: 'cabang', label: 'Cabang' },
  { key: 'area_cover', label: 'Cover Area' },
  { key: 'live_units_count', label: 'Jumlah Kontrak Aktif' },
  { key: 'urgency_level', label: 'Urgensi Priority' },
  { key: 'aging_visit', label: 'Aging Visit' },
  { key: 'concern', label: 'Catatan Concern' },
]

const UNIT_SUBFIELD_TYPES: { value: UnitRepeaterSubFieldType; label: string }[] = [
  { value: 'select', label: 'Pilih 1' },
  { value: 'multiselect', label: 'Multi-Pilih' },
  { value: 'text', label: 'Teks Singkat' },
  { value: 'textarea', label: 'Paragraf' },
  { value: 'checkbox', label: 'Checkbox' },
  { value: 'photo', label: 'Foto Kamera' },
]

const COL_SPAN_OPTIONS: { value: FieldColSpan; label: string }[] = [
  { value: 'full', label: 'Penuh (1/1)' },
  { value: 'two_thirds', label: 'Dua Pertiga (2/3)' },
  { value: 'half', label: 'Setengah (1/2)' },
  { value: 'third', label: 'Sepertiga (1/3)' },
]

const ACCENT_OPTIONS: { value: FieldAccentColor; label: string }[] = [
  { value: 'indigo', label: 'Indigo' },
  { value: 'teal', label: 'Teal' },
  { value: 'emerald', label: 'Hijau' },
  { value: 'amber', label: 'Kuning / Amber' },
  { value: 'rose', label: 'Merah / Rose' },
  { value: 'slate', label: 'Abu-abu' },
]

function getStyleOptionsForType(
  type: CustomFieldType,
): { value: FieldDisplayStyle; label: string }[] | null {
  if (type === 'select') {
    return [
      { value: 'default', label: 'Dropdown Normal' },
      { value: 'searchable_dropdown', label: 'Searchable Dropdown' },
      { value: 'popup', label: 'Popup Pilihan (Modal)' },
      { value: 'radio_cards', label: 'Kartu Pilihan (Cards)' },
      { value: 'segmented', label: 'Segmented Bar (Tab)' },
    ]
  }
  if (type === 'checkbox') {
    return [
      { value: 'default', label: 'Checkbox Standar' },
      { value: 'toggle', label: 'Switch Toggle Modern' },
    ]
  }
  if (type === 'number') {
    return [
      { value: 'default', label: 'Input Angka Standar' },
      { value: 'stepper', label: 'Stepper Tombol (− / +)' },
      { value: 'rating', label: 'Rating Bintang (1–5)' },
    ]
  }
  return null
}

function createEmptyField(index: number): CustomFieldDef {
  return {
    key: `field_${index}`,
    label: '',
    type: 'text',
    required: false,
    placeholder: '',
    helperText: '',
    options: [],
    colSpan: 'full',
    displayStyle: 'default',
    accentColor: 'indigo',
  }
}

export function SegmentBuilderTab({ segments, tableReady }: SegmentBuilderTabProps) {
  const queryClient = useQueryClient()
  const [editingSeg, setEditingSeg] = useState<VisitSegment | null>(null)
  const [previewSeg, setPreviewSeg] = useState<VisitSegment | null>(null)
  const [isNew, setIsNew] = useState(false)

  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [fields, setFields] = useState<CustomFieldDef[]>([])
  const [modalMode, setModalMode] = useState<'editor' | 'preview'>('editor')
  const [livePreviewVals, setLivePreviewVals] = useState<Record<string, unknown>>({})
  const [waTemplate, setWaTemplate] = useState('')
  const [segmentMode, setSegmentMode] = useState<SegmentDisplayMode>('standard')
  const [facilityConfig, setFacilityConfig] = useState<FacilitySegmentConfig>({
    contractFilter: 'LIVE_EXPIRED_GPS',
    onlyOverdue: false,
    onlyWithGps: false,
    onlyNearJto: false,
    requireAllUnits: true,
    itemButtonLabel: 'Periksa',
  })

  function openCreateModal() {
    setIsNew(true)
    setModalMode('editor')
    setLivePreviewVals({})
    setCode('')
    setTitle('')
    setDescription('')
    setWaTemplate('')
    setSegmentMode('standard')
    setFacilityConfig({
      contractFilter: 'LIVE_EXPIRED_GPS',
      onlyOverdue: false,
      onlyWithGps: false,
      onlyNearJto: false,
      requireAllUnits: true,
      itemButtonLabel: 'Periksa',
    })
    setFields([createEmptyField(1)])
    setEditingSeg({
      segment_code: '',
      title: '',
      description: '',
      segment_type: 'CUSTOM',
      icon_name: 'Layers',
      fields_schema: [],
      allow_no_info: false,
      segment_mode: 'standard',
      facility_config: null,
      is_active: true,
    })
  }

  function openEditModal(seg: VisitSegment) {
    setIsNew(false)
    setModalMode('editor')
    setLivePreviewVals({})
    setCode(seg.segment_code)
    setTitle(seg.title)
    setDescription(seg.description)
    setWaTemplate(seg.wa_template || '')
    setSegmentMode(seg.segment_mode || 'standard')
    setFacilityConfig(
      seg.facility_config ?? {
        contractFilter: 'LIVE_EXPIRED_GPS',
        onlyOverdue: false,
        onlyWithGps: false,
        onlyNearJto: false,
        requireAllUnits: true,
        itemButtonLabel: 'Periksa',
      },
    )
    setFields(
      seg.fields_schema.length > 0 ? seg.fields_schema.map((f) => ({ ...f })) : [createEmptyField(1)],
    )
    setEditingSeg(seg)
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const cleanedFields = fields
        .filter((f) => f.label.trim() !== '')
        .map((f, idx) => ({
          ...f,
          key:
            f.key
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, '_') || `field_${idx + 1}`,
          label: f.label.trim(),
          options:
            (f.type === 'select' || f.type === 'multiselect') && (!f.dataSource || f.dataSource === 'manual')
              ? (f.options ?? []).map((o) => o.trim()).filter(Boolean)
              : undefined,
          unitSubFields:
            f.type === 'unit_repeater'
              ? (f.unitSubFields ?? [])
                  .filter((sf) => sf.label.trim() !== '')
                  .map((sf, sIdx) => ({
                    ...sf,
                    key:
                      sf.key
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9_]/g, '_') || `sub_${sIdx + 1}`,
                    label: sf.label.trim(),
                    options:
                      sf.type === 'select' || sf.type === 'multiselect'
                        ? (sf.options ?? []).map((o) => o.trim()).filter(Boolean)
                        : undefined,
                  }))
              : undefined,
        }))

      if (cleanedFields.length === 0) {
        throw new Error('Tambahkan minimal 1 field pertanyaan pada segmen kustom ini!')
      }

      await upsertVisitSegment({
        segment_code: code,
        title,
        description,
        segment_type: 'CUSTOM',
        icon_name: segmentMode === 'facility_list' ? 'Car' : 'Layers',
        fields_schema: cleanedFields,
        allow_no_info: false,
        segment_mode: segmentMode,
        facility_config: segmentMode === 'facility_list' ? facilityConfig : null,
        wa_template: waTemplate.trim() || undefined,
        is_active: true,
      })
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dynamic-visit-segments'] }),
        queryClient.invalidateQueries({ queryKey: ['dynamic-visit-resolved'] }),
      ])
      setEditingSeg(null)
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan segmen'),
  })

  const deleteMutation = useMutation({
    mutationFn: (segCode: string) => deleteCustomVisitSegment(segCode),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['dynamic-visit-segments'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus segmen'),
  })

  function handleSaveSubmit(e: FormEvent) {
    e.preventDefault()
    saveMutation.mutate()
  }

  function moveField(idx: number, dir: -1 | 1) {
    const target = idx + dir
    if (target < 0 || target >= fields.length) return
    const next = [...fields]
    const [moved] = next.splice(idx, 1)
    next.splice(target, 0, moved)
    setFields(next)
  }

  const coreSegments = segments.filter((s) => s.segment_type === 'CORE')
  const customSegments = segments.filter((s) => s.segment_type === 'CUSTOM')

  return (
    <div className="space-y-4">
      {/* Header Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
            Katalog Segmen Form Kunjungan (Hybrid)
          </h4>
          <p className="text-[11px] text-slate-500">
            Kombinasikan <strong>Segmen Inti (Core)</strong> dan buat{' '}
            <strong>Segmen Kustom (No-Code)</strong> sesuai kebutuhan jabatan baru.
          </p>
        </div>
        <button
          type="button"
          disabled={!tableReady}
          onClick={openCreateModal}
          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Buat Segmen Kustom</span>
        </button>
      </div>

      {/* Bagian 1: Segmen Inti (CORE) */}
      <div className="space-y-2">
        <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider px-1 flex items-center gap-1.5">
          <Lock className="h-3 w-3 text-slate-400" />
          Segmen Inti Sistem (Core Segments — {coreSegments.length})
        </span>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {coreSegments.map((seg) => (
            <button
              key={seg.segment_code}
              type="button"
              onClick={() => setPreviewSeg(seg)}
              className="text-left bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-teal-400 hover:shadow-sm transition shadow-2xs flex items-start justify-between gap-3 cursor-pointer group"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white uppercase">
                    CORE
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{seg.segment_code}</span>
                </div>
                <h5 className="font-bold text-xs text-slate-900 group-hover:text-teal-700 transition mt-1">
                  {seg.title}
                </h5>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  {seg.description}
                </p>
              </div>
              <span
                className="p-2 rounded-xl bg-slate-100 group-hover:bg-teal-50 text-slate-500 group-hover:text-teal-700 shrink-0 transition"
                title="Preview Model Form"
              >
                <Eye className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Bagian 2: Segmen Kustom (CUSTOM No-Code) */}
      <div className="space-y-2">
        <span className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-wider px-1 flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-indigo-500" />
          Segmen Kustom Buatan Admin (No-Code — {customSegments.length})
        </span>

        {customSegments.length === 0 ? (
          <div className="bg-white p-6 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-400 space-y-2">
            <Layers className="h-6 w-6 mx-auto text-slate-300" />
            <p>
              Belum ada segmen kustom. Klik <strong>Buat Segmen Kustom</strong> untuk membuat blok
              pertanyaan baru tanpa coding (misal: Audit Dokumen, Survey Lingkungan, dll.).
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {customSegments.map((seg) => (
              <div
                key={seg.segment_code}
                onClick={() => setPreviewSeg(seg)}
                className="bg-white p-3.5 rounded-2xl border border-indigo-200 hover:border-indigo-400 hover:shadow-sm transition shadow-2xs flex items-start justify-between gap-3 cursor-pointer group"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 uppercase">
                      CUSTOM • {seg.fields_schema.length} Field
                    </span>
                    {seg.segment_mode === 'facility_list' && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-slate-900 text-white uppercase">
                        PER-FASILITAS (POPUP)
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-slate-400">{seg.segment_code}</span>
                  </div>
                  <h5 className="font-bold text-xs text-slate-900 group-hover:text-indigo-700 transition mt-1">
                    {seg.title}
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-0.5">{seg.description || '-'}</p>
                </div>
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewSeg(seg)}
                    className="p-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-700 cursor-pointer"
                    title="Preview Model Form"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(seg)}
                    className="p-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                    title="Edit Segmen"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Hapus segmen kustom "${seg.title}"?`)) {
                        deleteMutation.mutate(seg.segment_code)
                      }
                    }}
                    className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                    title="Hapus Segmen"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL BUILDER SEGMEN KUSTOM */}
      {editingSeg && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-3"
          onClick={() => setEditingSeg(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <h4 className="font-bold text-sm truncate">
                  {isNew ? 'Buat Segmen Kustom Baru' : `Edit Segmen: ${editingSeg.title}`}
                </h4>
                <p className="text-[10px] text-indigo-200 truncate">
                  Atur posisi kolom (1/1, 2/3, 1/2, 1/3), model input, dan lihat Live Preview
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex bg-white/10 p-0.5 rounded-xl text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setModalMode('editor')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      modalMode === 'editor' ? 'bg-white text-slate-900' : 'text-indigo-100'
                    }`}
                  >
                    Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalMode('preview')}
                    className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1 cursor-pointer ${
                      modalMode === 'preview' ? 'bg-teal-400 text-slate-950' : 'text-indigo-100'
                    }`}
                  >
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSeg(null)}
                  className="text-white/75 hover:text-white cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {modalMode === 'preview' ? (
              <div className="p-4 sm:p-5 flex-1 overflow-y-auto bg-slate-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-[11px] text-slate-600">
                  <span>
                    <strong>Live Preview:</strong> Uji tampilan form sebelum disimpan. Status Wajib
                    / Opsional diatur per jabatan di tab <strong>Aturan per Jabatan &amp; Rule</strong>.
                  </span>
                </div>
                {segmentMode === 'facility_list' ? (
                  <CustomFacilitySegmentRenderer
                    segment={{
                      segment_code: code || 'PREVIEW',
                      title: title || 'Fasilitas Aktif (Contoh)',
                      description,
                      segment_type: 'CUSTOM',
                      icon_name: 'Car',
                      fields_schema: fields.filter((f) => f.label.trim() !== ''),
                      segment_mode: 'facility_list',
                      facility_config: facilityConfig,
                      is_active: true,
                    }}
                    values={livePreviewVals}
                    onChange={setLivePreviewVals}
                  />
                ) : (
                  <CustomSegmentRenderer
                    segment={{
                      segment_code: code || 'PREVIEW',
                      title: title || 'Judul Segmen Kustom',
                      description,
                      segment_type: 'CUSTOM',
                      icon_name: 'Layers',
                      fields_schema: fields.filter((f) => f.label.trim() !== ''),
                      segment_mode: 'standard',
                      is_active: true,
                    }}
                    values={livePreviewVals}
                    onChange={setLivePreviewVals}
                  />
                )}
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setModalMode('editor')}
                    className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Kembali ke Editor
                  </button>
                </div>
              </div>
            ) : (
            <form
              onSubmit={handleSaveSubmit}
              className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kode Segmen (Unik) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!isNew}
                    value={code}
                    onChange={(e) =>
                      setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))
                    }
                    placeholder="CONTOH: AUDIT_DOKUMEN"
                    className="w-full bg-slate-50 disabled:opacity-60 border border-slate-300 rounded-xl p-2.5 font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Judul Segmen <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Audit Kelengkapan Dokumen"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Penjelasan fungsi segmen ini..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                />
              </div>

              {/* Pilihan Tipe Segmen: Form Standar vs Daftar Fasilitas (Popup) */}
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700">Tipe Tampilan Segmen</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSegmentMode('standard')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      segmentMode === 'standard'
                        ? 'bg-indigo-50 border-indigo-500 ring-1 ring-indigo-500'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p className="font-bold text-slate-900">Form Standar</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Seluruh field tampil langsung di dalam kartu segmen.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSegmentMode('facility_list')}
                    className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                      segmentMode === 'facility_list'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <p
                      className={`font-bold ${
                        segmentMode === 'facility_list' ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      Daftar Fasilitas (Per-Unit Popup)
                    </p>
                    <p
                      className={`text-[10px] mt-0.5 ${
                        segmentMode === 'facility_list' ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      Halaman utama menampilkan list unit fasilitas; klik &ldquo;Periksa&rdquo;
                      untuk buka popup form per unit.
                    </p>
                  </button>
                </div>
              </div>

              {segmentMode === 'facility_list' && (
                <div className="p-3.5 rounded-2xl bg-slate-900/5 border border-slate-300 space-y-2.5">
                  <span className="text-[10px] font-extrabold text-slate-800 uppercase tracking-wide block">
                    Filter &amp; Aturan Daftar Fasilitas (m_facility_unit)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                        Filter Status Kontrak Unit
                      </label>
                      <select
                        value={facilityConfig.contractFilter}
                        onChange={(e) =>
                          setFacilityConfig((prev) => ({
                            ...prev,
                            contractFilter: e.target.value as FacilityUnitFilterMode,
                          }))
                        }
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold"
                      >
                        <option value="LIVE_EXPIRED_GPS">LIVE + EXPIRED (ber-GPS)</option>
                        <option value="LIVE">LIVE / Extend saja</option>
                        <option value="LIVE_EXPIRED">LIVE + Semua EXPIRED</option>
                        <option value="ON_PROCESS">ON PROCESS saja</option>
                        <option value="ALL">Semua Status Kontrak</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                        Label Tombol per Unit
                      </label>
                      <input
                        type="text"
                        value={facilityConfig.itemButtonLabel || 'Periksa'}
                        onChange={(e) =>
                          setFacilityConfig((prev) => ({
                            ...prev,
                            itemButtonLabel: e.target.value,
                          }))
                        }
                        placeholder="Periksa"
                        className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(facilityConfig.onlyOverdue)}
                        onChange={(e) =>
                          setFacilityConfig((prev) => ({ ...prev, onlyOverdue: e.target.checked }))
                        }
                        className="accent-rose-600 rounded"
                      />
                      <span>Hanya Unit Overdue (OVD &gt; 0)</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(facilityConfig.onlyWithGps)}
                        onChange={(e) =>
                          setFacilityConfig((prev) => ({ ...prev, onlyWithGps: e.target.checked }))
                        }
                        className="accent-indigo-600 rounded"
                      />
                      <span>Hanya Unit Terpasang GPS</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(facilityConfig.onlyNearJto)}
                        onChange={(e) =>
                          setFacilityConfig((prev) => ({ ...prev, onlyNearJto: e.target.checked }))
                        }
                        className="accent-amber-600 rounded"
                      />
                      <span>Hanya H-3 Jatuh Tempo</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-emerald-800">
                      <input
                        type="checkbox"
                        checked={facilityConfig.requireAllUnits !== false}
                        onChange={(e) =>
                          setFacilityConfig((prev) => ({
                            ...prev,
                            requireAllUnits: e.target.checked,
                          }))
                        }
                        className="accent-emerald-600 rounded"
                      />
                      <span>Wajib Periksa Semua Unit di List</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Daftar Field Pertanyaan */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    Daftar Field / Pertanyaan ({fields.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setFields((prev) => [...prev, createEmptyField(prev.length + 1)])}
                    className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Tambah Field
                  </button>
                </div>

                {fields.map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold text-indigo-700 uppercase">
                        Field #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveField(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(idx, 1)}
                          disabled={idx === fields.length - 1}
                          className="p-1 rounded bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        {fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 rounded bg-rose-50 text-rose-600 border border-rose-200 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                          Label Pertanyaan *
                        </label>
                        <input
                          type="text"
                          required
                          value={f.label}
                          onChange={(e) => {
                            const lbl = e.target.value
                            const autoKey = lbl
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '_')
                              .replace(/^_|_$/g, '')
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, label: lbl, key: autoKey || item.key } : item,
                              ),
                            )
                          }}
                          placeholder="Contoh: Status Ketersediaan BPKB"
                          className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                          Tipe Input
                        </label>
                        <select
                          value={f.type}
                          onChange={(e) => {
                            const nextType = e.target.value as CustomFieldType
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      type: nextType,
                                      displayStyle: 'default',
                                      dataSource:
                                        nextType === 'select' || nextType === 'multiselect'
                                          ? item.dataSource || 'manual'
                                          : undefined,
                                      contractFilter:
                                        nextType === 'unit_repeater'
                                          ? item.contractFilter || 'LIVE'
                                          : item.contractFilter,
                                      masterInfoFields:
                                        nextType === 'master_info'
                                          ? item.masterInfoFields || [
                                              'cabang',
                                              'area_cover',
                                              'live_units_count',
                                              'urgency_level',
                                            ]
                                          : item.masterInfoFields,
                                      unitSubFields:
                                        nextType === 'unit_repeater'
                                          ? item.unitSubFields && item.unitSubFields.length > 0
                                            ? item.unitSubFields
                                            : [
                                                {
                                                  key: 'status_unit',
                                                  label: 'Status Unit',
                                                  type: 'select',
                                                  required: true,
                                                  options: [
                                                    'Terlihat / Ada',
                                                    'Tidak Terlihat',
                                                    'Proses Kredit / DP',
                                                  ],
                                                },
                                                {
                                                  key: 'catatan',
                                                  label: 'Catatan',
                                                  type: 'textarea',
                                                  required: false,
                                                },
                                              ]
                                          : item.unitSubFields,
                                      required:
                                        nextType === 'section_header' ||
                                        nextType === 'info_box' ||
                                        nextType === 'master_info'
                                          ? false
                                          : item.required,
                                    }
                                  : item,
                              ),
                            )
                          }}
                          className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold"
                        >
                          {FIELD_TYPES.map((ft) => (
                            <option key={ft.value} value={ft.value}>
                              {ft.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Pengaturan Posisi Kolom, Model Tampilan & Catatan */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {f.type !== 'section_header' && (
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                            Posisi / Lebar Kolom
                          </label>
                          <select
                            value={f.colSpan || 'full'}
                            onChange={(e) =>
                              setFields((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, colSpan: e.target.value as FieldColSpan }
                                    : item,
                                ),
                              )
                            }
                            className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold"
                          >
                            {COL_SPAN_OPTIONS.map((cs) => (
                              <option key={cs.value} value={cs.value}>
                                {cs.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {getStyleOptionsForType(f.type) && (
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                            Model Tampilan Input
                          </label>
                          <select
                            value={f.displayStyle || 'default'}
                            onChange={(e) =>
                              setFields((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, displayStyle: e.target.value as FieldDisplayStyle }
                                    : item,
                                ),
                              )
                            }
                            className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold text-indigo-700"
                          >
                            {getStyleOptionsForType(f.type)?.map((st) => (
                              <option key={st.value} value={st.value}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {(f.type === 'section_header' || f.type === 'info_box') && (
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                            Warna Tema
                          </label>
                          <select
                            value={f.accentColor || 'indigo'}
                            onChange={(e) =>
                              setFields((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? { ...item, accentColor: e.target.value as FieldAccentColor }
                                    : item,
                                ),
                              )
                            }
                            className="w-full bg-white border border-slate-300 rounded-xl p-2 font-semibold"
                          >
                            {ACCENT_OPTIONS.map((ac) => (
                              <option key={ac.value} value={ac.value}>
                                {ac.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div
                        className={
                          getStyleOptionsForType(f.type) ||
                          f.type === 'info_box'
                            ? ''
                            : 'sm:col-span-2'
                        }
                      >
                        <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                          {f.type === 'info_box'
                            ? 'Isi Pesan Panduan'
                            : 'Catatan / Keterangan Kecil (Opsional)'}
                        </label>
                        <input
                          type="text"
                          value={f.helperText ?? ''}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, helperText: e.target.value } : item,
                              ),
                            )
                          }
                          placeholder={
                            f.type === 'info_box'
                              ? 'Tuliskan panduan pengisian untuk petugas...'
                              : 'Contoh: Isi 0 jika tidak ada'
                          }
                          className="w-full bg-white border border-slate-300 rounded-xl p-2"
                        />
                      </div>
                    </div>

                    {(f.type === 'select' || f.type === 'multiselect') && (
                      <div className="space-y-2 p-2.5 bg-white rounded-xl border border-slate-200">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block text-[10px] font-bold text-teal-700 mb-0.5">
                              Sumber Pilihan Data (Get Data)
                            </label>
                            <select
                              value={f.dataSource || 'manual'}
                              onChange={(e) => {
                                const nextDs = e.target.value as FieldDataSource
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          dataSource: nextDs,
                                          dataSourceField:
                                            nextDs === 'm_dealer'
                                              ? 'dealer_name'
                                              : nextDs === 'm_facility_unit'
                                                ? 'nopol_unit'
                                                : undefined,
                                          contractFilter:
                                            nextDs === 'm_facility_unit'
                                              ? item.contractFilter || 'LIVE'
                                              : item.contractFilter,
                                        }
                                      : item,
                                  ),
                                )
                              }}
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-xs"
                            >
                              {DATA_SOURCE_OPTIONS.map((ds) => (
                                <option key={ds.value} value={ds.value}>
                                  {ds.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {f.dataSource && f.dataSource !== 'manual' && (
                            <div>
                              <label className="block text-[10px] font-bold text-indigo-700 mb-0.5">
                                Kolom Data yang Diambil
                              </label>
                              <select
                                value={
                                  f.dataSourceField ||
                                  (f.dataSource === 'm_dealer' ? 'dealer_name' : 'nopol_unit')
                                }
                                onChange={(e) =>
                                  setFields((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? { ...item, dataSourceField: e.target.value }
                                        : item,
                                    ),
                                  )
                                }
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-xs"
                              >
                                {(f.dataSource === 'm_dealer'
                                  ? DEALER_FIELD_OPTIONS
                                  : FACILITY_FIELD_OPTIONS
                                ).map((col) => (
                                  <option key={col.value} value={col.value}>
                                    {col.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {f.dataSource === 'm_facility_unit' && (
                            <div>
                              <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                                Filter Status Kontrak Unit
                              </label>
                              <select
                                value={f.contractFilter || 'LIVE'}
                                onChange={(e) =>
                                  setFields((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            contractFilter: e.target.value as UnitContractFilter,
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-xs"
                              >
                                {CONTRACT_FILTER_OPTIONS.map((cf) => (
                                  <option key={cf.value} value={cf.value}>
                                    {cf.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>

                        {(!f.dataSource || f.dataSource === 'manual') && (
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                              Daftar Pilihan Manual (pisahkan dengan koma)
                            </label>
                            <input
                              type="text"
                              value={(f.options ?? []).join(', ')}
                              onChange={(e) =>
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          options: e.target.value
                                            .split(',')
                                            .map((s) => s.trimStart()),
                                        }
                                      : item,
                                  ),
                                )
                              }
                              placeholder="Contoh: Maintain, Onboarding"
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                            />
                          </div>
                        )}

                        <DynamicOptionsFilterBox
                          dataSource={f.dataSource || 'manual'}
                          currentField={f}
                          allFields={fields}
                          value={
                            !f.dataSource || f.dataSource === 'manual'
                              ? f.optionsFormula || ''
                              : f.dataFilterFormula || ''
                          }
                          onChange={(nextFormula) =>
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? !item.dataSource || item.dataSource === 'manual'
                                    ? { ...item, optionsFormula: nextFormula }
                                    : { ...item, dataFilterFormula: nextFormula }
                                  : item,
                              ),
                            )
                          }
                        />
                      </div>
                    )}

                    {f.type === 'master_info' && (
                      <div className="p-2.5 bg-white rounded-xl border border-teal-200 space-y-1.5">
                        <span className="block text-[10px] font-bold text-teal-800">
                          Pilih Informasi Master yang Ditampilkan (Read-Only):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {MASTER_INFO_OPTIONS.map((mi) => {
                            const curr = f.masterInfoFields ?? []
                            const active = curr.includes(mi.key)
                            return (
                              <button
                                key={mi.key}
                                type="button"
                                onClick={() =>
                                  setFields((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            masterInfoFields: active
                                              ? curr.filter((k) => k !== mi.key)
                                              : [...curr, mi.key],
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                  active
                                    ? 'bg-teal-600 text-white border-teal-600'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                {mi.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {f.type === 'unit_repeater' && (
                      <div className="p-3 bg-white rounded-xl border border-indigo-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-indigo-800">
                              Filter Kontrak Unit:
                            </span>
                            <select
                              value={f.contractFilter || 'LIVE'}
                              onChange={(e) =>
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          contractFilter: e.target.value as UnitContractFilter,
                                        }
                                      : item,
                                  ),
                                )
                              }
                              className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-[11px] font-bold"
                            >
                              {CONTRACT_FILTER_OPTIONS.map((cf) => (
                                <option key={cf.value} value={cf.value}>
                                  {cf.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(f.unitRequireAll)}
                              onChange={(e) =>
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? { ...item, unitRequireAll: e.target.checked }
                                      : item,
                                  ),
                                )
                              }
                              className="accent-indigo-600 rounded"
                            />
                            <span>Wajib isi semua unit</span>
                          </label>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-slate-700">
                              Sub-Pertanyaan di Dalam Pop-up Tiap Unit (
                              {(f.unitSubFields ?? []).length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                const nextSub: UnitRepeaterSubField = {
                                  key: `sub_${(f.unitSubFields ?? []).length + 1}`,
                                  label: '',
                                  type: 'text',
                                  required: false,
                                  options: [],
                                }
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          unitSubFields: [...(item.unitSubFields ?? []), nextSub],
                                        }
                                      : item,
                                  ),
                                )
                              }}
                              className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold cursor-pointer"
                            >
                              + Sub-Field
                            </button>
                          </div>

                          {(f.unitSubFields ?? []).map((sf, sIdx) => (
                            <div
                              key={sIdx}
                              className="p-2 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5"
                            >
                              <div className="grid grid-cols-12 gap-1.5 items-center">
                                <input
                                  type="text"
                                  value={sf.label}
                                  onChange={(e) => {
                                    const lbl = e.target.value
                                    const autoK = lbl
                                      .toLowerCase()
                                      .replace(/[^a-z0-9]+/g, '_')
                                      .replace(/^_|_$/g, '')
                                    setFields((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              unitSubFields: (item.unitSubFields ?? []).map(
                                                (x, xi) =>
                                                  xi === sIdx
                                                    ? { ...x, label: lbl, key: autoK || x.key }
                                                    : x,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }}
                                  placeholder="Nama pertanyaan unit..."
                                  className="col-span-6 bg-white border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                                />
                                <select
                                  value={sf.type}
                                  onChange={(e) =>
                                    setFields((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              unitSubFields: (item.unitSubFields ?? []).map(
                                                (x, xi) =>
                                                  xi === sIdx
                                                    ? {
                                                        ...x,
                                                        type: e.target
                                                          .value as UnitRepeaterSubFieldType,
                                                      }
                                                    : x,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  className="col-span-4 bg-white border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                                >
                                  {UNIT_SUBFIELD_TYPES.map((st) => (
                                    <option key={st.value} value={st.value}>
                                      {st.label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setFields((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              unitSubFields: (item.unitSubFields ?? []).filter(
                                                (_, xi) => xi !== sIdx,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  className="col-span-2 p-1.5 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                              {(sf.type === 'select' || sf.type === 'multiselect') && (
                                <input
                                  type="text"
                                  value={(sf.options ?? []).join(', ')}
                                  onChange={(e) =>
                                    setFields((prev) =>
                                      prev.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              unitSubFields: (item.unitSubFields ?? []).map(
                                                (x, xi) =>
                                                  xi === sIdx
                                                    ? {
                                                        ...x,
                                                        options: e.target.value
                                                          .split(',')
                                                          .map((s) => s.trimStart()),
                                                      }
                                                    : x,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                  placeholder="Opsi pilihan (pisahkan koma), misal: Ada, Tidak Ada, Proses Kredit"
                                  className="w-full bg-white border border-slate-300 rounded-lg p-1.5 text-[11px]"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {(f.type === 'photo' || f.type === 'video' || f.type === 'media') && (
                      <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-700">
                          Jumlah Upload ({f.type === 'photo' ? 'Foto' : f.type === 'video' ? 'Video' : 'Foto / Video'}):
                        </span>
                        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() =>
                              setFields((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, allowMultiple: false } : item,
                                ),
                              )
                            }
                            className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                              !f.allowMultiple
                                ? 'bg-white text-indigo-700 shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Single Upload
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFields((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, allowMultiple: true } : item,
                                ),
                              )
                            }
                            className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                              f.allowMultiple
                                ? 'bg-teal-600 text-white shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            Multiple Upload
                          </button>
                        </div>
                      </div>
                    )}

                    {f.type === 'info_box' && (
                      <PlaceholderChipBar
                        segmentMode={segmentMode}
                        onInsert={(token) =>
                          setFields((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    helperText: `${item.helperText || ''}${item.helperText ? ' ' : ''}${token}`,
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {f.type !== 'section_header' &&
                        f.type !== 'info_box' &&
                        f.type !== 'master_info' && (
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={f.required}
                              onChange={(e) =>
                                setFields((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, required: e.target.checked } : item,
                                  ),
                                )
                              }
                              className="w-3.5 h-3.5 accent-indigo-600 rounded"
                            />
                            <span className="text-[11px] font-semibold text-slate-700">
                              Wajib diisi
                            </span>
                          </label>
                        )}
                    </div>

                    <FieldRuleEditorBox
                      currentField={f}
                      allFields={fields}
                      segmentMode={segmentMode}
                      onChange={(nextRule) =>
                        setFields((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, visibilityRule: nextRule } : item,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>

              {/* Format Laporan WhatsApp per Segmen */}
              <WaTemplateEditorBox
                title={title}
                segmentMode={segmentMode}
                fields={fields}
                value={waTemplate}
                onChange={setWaTemplate}
              />

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSeg(null)}
                  className="px-4 py-2 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl shadow flex items-center gap-1.5 cursor-pointer"
                >
                  {saveMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>Simpan Segmen</span>
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}

      {/* Modal Preview Model Form Segmen */}
      <SegmentPreviewModal segment={previewSeg} onClose={() => setPreviewSeg(null)} />
    </div>
  )
}
