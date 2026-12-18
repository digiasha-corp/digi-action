import { Camera, Car, CheckCircle2, RotateCw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FacilityUnitItem } from '@/features/fac-visit/types'
import type {
  CustomFieldDef,
  UnitContractFilter,
  UnitRepeaterSubField,
} from '@/features/dynamic-visit/types'
import { capturePhoto } from '@/lib/native'

export interface UnitRepeaterEntry {
  no_fasilitas: string
  nopol: string
  unit: string
  contract_status: string
  answers: Record<string, unknown>
}

interface CustomUnitRepeaterFieldProps {
  field: CustomFieldDef
  units: FacilityUnitItem[] | null // null = preview mode (gunakan dummy sample)
  hasSelectedDealer: boolean
  value: UnitRepeaterEntry[]
  onChange: (next: UnitRepeaterEntry[]) => void
}

const PREVIEW_SAMPLE_UNITS: FacilityUnitItem[] = [
  {
    no_fasilitas: 'DL-SAMPLE-001',
    dealer_name: 'Contoh Mitra',
    nopol: 'B 1234 ABC',
    unit: 'Toyota Avanza 1.5 G AT (2022)',
    contract_status: 'LIVE',
    imei_gps: '353549092719001',
    gps_status: 'Normal',
    overdue_days: 0,
    jto_date: null,
    last_visit_date: null,
    aging_visit_unit: 3,
    aging_gps_maint: 0,
    lifetime_days: 45,
    priority_level: 'Normal',
    priority_score: 0,
    priority_reason: '',
    unit_concern: null,
  },
  {
    no_fasilitas: 'DL-SAMPLE-002',
    dealer_name: 'Contoh Mitra',
    nopol: 'B 9876 XYZ',
    unit: 'Honda Brio RS CVT (2021)',
    contract_status: 'EXPIRED',
    imei_gps: '353549092719002',
    gps_status: 'Normal',
    overdue_days: 5,
    jto_date: null,
    last_visit_date: null,
    aging_visit_unit: 12,
    aging_gps_maint: 0,
    lifetime_days: 90,
    priority_level: 'Penting',
    priority_score: 2,
    priority_reason: 'OVD 5 Hari',
    unit_concern: null,
  },
]

export function filterUnitsByContract(
  units: FacilityUnitItem[],
  filter?: UnitContractFilter,
): FacilityUnitItem[] {
  const mode = filter || 'LIVE'
  if (mode === 'ALL') return units
  return units.filter((u) => {
    const st = String(u.contract_status || '').toUpperCase()
    if (mode === 'LIVE') return st.includes('LIVE') || st.includes('EXTEND')
    if (mode === 'LIVE_EXPIRED') {
      return st.includes('LIVE') || st.includes('EXTEND') || st.includes('EXPIRED')
    }
    if (mode === 'ON_PROCESS') {
      return st.includes('PROCESS') || st.includes('PROSES')
    }
    return true
  })
}

export function CustomUnitRepeaterField({
  field,
  units,
  hasSelectedDealer,
  value,
  onChange,
}: CustomUnitRepeaterFieldProps) {
  const isPreviewMode = units === null
  const subFields: UnitRepeaterSubField[] =
    field.unitSubFields && field.unitSubFields.length > 0
      ? field.unitSubFields
      : [
          {
            key: 'status_unit',
            label: 'Status Unit',
            type: 'select',
            required: true,
            options: ['Terlihat / Ada', 'Tidak Terlihat', 'Terjual / Proses Kredit'],
          },
          { key: 'catatan', label: 'Catatan', type: 'textarea', required: false },
        ]

  const eligibleUnits = useMemo(() => {
    const src = isPreviewMode ? PREVIEW_SAMPLE_UNITS : units
    return filterUnitsByContract(src, field.contractFilter)
  }, [isPreviewMode, units, field.contractFilter])

  const entryMap = useMemo(() => {
    const map = new Map<string, UnitRepeaterEntry>()
    value.forEach((e) => {
      map.set(e.no_fasilitas || e.nopol, e)
    })
    return map
  }, [value])

  const [editingUnit, setEditingUnit] = useState<FacilityUnitItem | null>(null)
  const [draftAnswers, setDraftAnswers] = useState<Record<string, unknown>>({})
  const [busyPhotoKey, setBusyPhotoKey] = useState<string | null>(null)

  function openUnitModal(u: FacilityUnitItem) {
    const existing = entryMap.get(u.no_fasilitas || u.nopol)
    setDraftAnswers(existing ? { ...existing.answers } : {})
    setEditingUnit(u)
  }

  function handleSaveUnit() {
    if (!editingUnit) return
    for (const sf of subFields) {
      if (sf.required) {
        const v = draftAnswers[sf.key]
        const empty =
          v === undefined ||
          v === null ||
          (typeof v === 'string' && v.trim() === '') ||
          (Array.isArray(v) && v.length === 0) ||
          (sf.type === 'checkbox' && v !== true)
        if (empty) {
          alert(`Field "${sf.label}" pada unit ${editingUnit.nopol} wajib diisi!`)
          return
        }
      }
    }

    const key = editingUnit.no_fasilitas || editingUnit.nopol
    const nextEntry: UnitRepeaterEntry = {
      no_fasilitas: editingUnit.no_fasilitas,
      nopol: editingUnit.nopol,
      unit: editingUnit.unit,
      contract_status: editingUnit.contract_status,
      answers: draftAnswers,
    }
    const filtered = value.filter((e) => (e.no_fasilitas || e.nopol) !== key)
    onChange([...filtered, nextEntry])
    setEditingUnit(null)
  }

  function handleClearUnit() {
    if (!editingUnit) return
    const key = editingUnit.no_fasilitas || editingUnit.nopol
    onChange(value.filter((e) => (e.no_fasilitas || e.nopol) !== key))
    setEditingUnit(null)
  }

  async function handleTakeSubPhoto(sfKey: string) {
    setBusyPhotoKey(sfKey)
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) {
        setDraftAnswers((prev) => ({ ...prev, [sfKey]: res.previewUrl }))
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuka kamera')
    } finally {
      setBusyPhotoKey(null)
    }
  }

  const filledCount = eligibleUnits.filter((u) => entryMap.has(u.no_fasilitas || u.nopol)).length

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <label className="block text-[11px] font-bold text-slate-700">
            {field.label}{' '}
            {(field.required || field.unitRequireAll) && <span className="text-red-500">*</span>}
          </label>
          <p className="text-[10px] text-slate-400">
            {field.unitRequireAll
              ? 'Wajib mengisi seluruh unit yang tampil'
              : 'Opsional — klik hanya pada unit yang ingin dicatat'}
            {isPreviewMode ? ' (Data Contoh Preview)' : ''}
          </p>
        </div>
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
            filledCount > 0 && filledCount === eligibleUnits.length
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
          }`}
        >
          {filledCount} / {eligibleUnits.length} Unit
        </span>
      </div>

      {!isPreviewMode && !hasSelectedDealer ? (
        <div className="p-3 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center text-[11px] text-slate-500">
          Pilih Mitra terlebih dahulu untuk memuat daftar kontrak/unit aktif dari{' '}
          <strong className="font-mono">m_facility_unit</strong>.
        </div>
      ) : eligibleUnits.length === 0 ? (
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center text-[11px] text-slate-500">
          Tidak ada unit yang sesuai filter kontrak ({field.contractFilter || 'LIVE'}) pada mitra
          ini.
        </div>
      ) : (
        <div className="space-y-1.5">
          {eligibleUnits.map((u) => {
            const entry = entryMap.get(u.no_fasilitas || u.nopol)
            const isDone = Boolean(entry)
            const summaryValues = entry
              ? Object.values(entry.answers)
                  .flatMap((v) =>
                    Array.isArray(v)
                      ? v.map(String)
                      : typeof v === 'string' && !v.startsWith('data:image') && v.trim()
                        ? [v]
                        : v === true
                          ? ['Ya']
                          : [],
                  )
                  .slice(0, 3)
              : []

            return (
              <button
                key={`${u.no_fasilitas}-${u.nopol}`}
                type="button"
                onClick={() => openUnitModal(u)}
                className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                  isDone
                    ? 'bg-emerald-50/60 border-emerald-300'
                    : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-indigo-300'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isDone ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="h-4 w-4" /> : <Car className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-extrabold text-xs font-mono text-slate-900">
                        {u.nopol}
                      </span>
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                        {u.no_fasilitas || '-'}
                      </span>
                      <span
                        className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          String(u.contract_status).toUpperCase().includes('EXPIRED')
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {u.contract_status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">{u.unit}</p>
                    {summaryValues.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {summaryValues.map((sv, i) => (
                          <span
                            key={i}
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 truncate max-w-[160px]"
                          >
                            {sv}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                    isDone
                      ? 'bg-emerald-700 text-white'
                      : 'bg-indigo-600 text-white'
                  }`}
                >
                  {isDone ? 'Ubah' : 'Isi'}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Modal Sub-Form per Unit */}
      {editingUnit && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingUnit(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-sm font-mono truncate">{editingUnit.nopol}</h4>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/15 text-indigo-200 font-mono font-bold">
                    {editingUnit.no_fasilitas || '-'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 truncate mt-0.5">{editingUnit.unit}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
              {subFields.map((sf) => {
                const v = draftAnswers[sf.key]
                if (sf.type === 'text') {
                  return (
                    <div key={sf.key}>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {sf.label} {sf.required && <span className="text-red-500">*</span>}
                      </label>
                      <input
                        type="text"
                        value={String(v ?? '')}
                        onChange={(e) =>
                          setDraftAnswers((prev) => ({ ...prev, [sf.key]: e.target.value }))
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold"
                      />
                    </div>
                  )
                }

                if (sf.type === 'textarea') {
                  return (
                    <div key={sf.key}>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {sf.label} {sf.required && <span className="text-red-500">*</span>}
                      </label>
                      <textarea
                        rows={2}
                        value={String(v ?? '')}
                        onChange={(e) =>
                          setDraftAnswers((prev) => ({ ...prev, [sf.key]: e.target.value }))
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs"
                      />
                    </div>
                  )
                }

                if (sf.type === 'select') {
                  return (
                    <div key={sf.key}>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        {sf.label} {sf.required && <span className="text-red-500">*</span>}
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        {(sf.options ?? []).map((opt) => {
                          const active = String(v ?? '') === opt
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setDraftAnswers((prev) => ({ ...prev, [sf.key]: opt }))
                              }
                              className={`p-2.5 rounded-xl border text-left font-bold transition cursor-pointer ${
                                active
                                  ? 'border-indigo-600 bg-indigo-50 text-indigo-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                              }`}
                            >
                              {opt}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                }

                if (sf.type === 'multiselect') {
                  const arr = Array.isArray(v) ? (v as string[]) : []
                  return (
                    <div key={sf.key}>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                        {sf.label} {sf.required && <span className="text-red-500">*</span>}
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(sf.options ?? []).map((opt) => {
                          const active = arr.includes(opt)
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() =>
                                setDraftAnswers((prev) => ({
                                  ...prev,
                                  [sf.key]: active
                                    ? arr.filter((x) => x !== opt)
                                    : [...arr, opt],
                                }))
                              }
                              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                                active
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                              }`}
                            >
                              {opt}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                }

                if (sf.type === 'checkbox') {
                  return (
                    <label
                      key={sf.key}
                      className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(v)}
                        onChange={(e) =>
                          setDraftAnswers((prev) => ({ ...prev, [sf.key]: e.target.checked }))
                        }
                        className="w-4 h-4 accent-indigo-600 rounded"
                      />
                      <span className="font-bold text-slate-800">
                        {sf.label} {sf.required && <span className="text-red-500">*</span>}
                      </span>
                    </label>
                  )
                }

                if (sf.type === 'photo') {
                  const imgUrl = typeof v === 'string' ? v : ''
                  return (
                    <div key={sf.key}>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {sf.label} {sf.required && <span className="text-red-500">*</span>}
                      </label>
                      {!imgUrl ? (
                        <button
                          type="button"
                          disabled={busyPhotoKey === sf.key}
                          onClick={() => handleTakeSubPhoto(sf.key)}
                          className="w-full border-2 border-dashed border-slate-300 rounded-xl p-3 text-center hover:bg-slate-50 cursor-pointer"
                        >
                          <Camera className="h-4 w-4 text-indigo-500 mx-auto mb-1" />
                          <span className="text-[11px] font-bold text-slate-700">
                            {busyPhotoKey === sf.key ? 'Membuka Kamera...' : `Ambil Foto ${sf.label}`}
                          </span>
                        </button>
                      ) : (
                        <div className="space-y-1">
                          <img
                            src={imgUrl}
                            alt={sf.label}
                            className="w-full h-36 object-cover rounded-xl border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() => handleTakeSubPhoto(sf.key)}
                            className="text-[10px] font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded-lg border border-rose-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCw className="h-3 w-3" /> Ambil Ulang
                          </button>
                        </div>
                      )}
                    </div>
                  )
                }

                return null
              })}
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex space-x-2 shrink-0 pb-safe">
              <button
                type="button"
                onClick={handleClearUnit}
                className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl text-xs cursor-pointer"
              >
                Kosongkan
              </button>
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="flex-1 py-2 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveUnit}
                className="flex-1 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl text-xs shadow cursor-pointer"
              >
                Simpan Unit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
