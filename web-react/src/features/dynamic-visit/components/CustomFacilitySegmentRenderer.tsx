import { Ban, Car, CheckCircle2, X } from 'lucide-react'
import { useState } from 'react'
import type { AuthUser } from '@/features/auth/types'
import {
  CustomSegmentRenderer,
  type CustomRendererMasterData,
} from '@/features/dynamic-visit/components/CustomSegmentRenderer'
import type { VisitSegment } from '@/features/dynamic-visit/types'
import {
  buildFieldEvalContext,
  evaluateFieldRule,
  filterFacilitiesByConfig,
  PREVIEW_SAMPLE_FACILITIES,
} from '@/features/dynamic-visit/utils/fieldContextEngine'
import { hasValidImei, isUnitNearJTO } from '@/features/fac-visit/services/facMasterService'
import type { FacilityUnitItem } from '@/features/fac-visit/types'

export interface FacilityUnitAnswer extends Record<string, unknown> {
  no_fasilitas: string
  nopol: string
  unit: string
  contract_status: string
  overdue_days: number
  _checked: boolean
}

interface CustomFacilitySegmentRendererProps {
  segment: VisitSegment
  values: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
  masterData?: CustomRendererMasterData
  isOptional?: boolean
  currentUser?: AuthUser | null
}

function getUnitBadge(u: FacilityUnitItem): { text: string; cls: string } {
  const ovd = Number(u.overdue_days || 0)
  const st = String(u.contract_status || '').toUpperCase()
  const hasGps = hasValidImei(u.imei_gps)

  if (ovd > 0) {
    return { text: `OVERDUE ${ovd} HR`, cls: 'bg-red-600 text-white' }
  }
  if (isUnitNearJTO(u)) {
    return { text: 'H-3 JTO', cls: 'bg-amber-500 text-white' }
  }
  if (st.includes('EXPIRED') && hasGps) {
    return { text: 'EXPIRED • GPS', cls: 'bg-purple-100 text-purple-800 border border-purple-200' }
  }
  if (st.includes('PROCESS')) {
    return { text: 'ON PROCESS', cls: 'bg-sky-100 text-sky-800' }
  }
  return { text: 'LANCAR', cls: 'bg-emerald-100 text-emerald-700' }
}

export function CustomFacilitySegmentRenderer({
  segment,
  values,
  onChange,
  masterData,
  isOptional = false,
  currentUser = null,
}: CustomFacilitySegmentRendererProps) {
  const [activeUnit, setActiveUnit] = useState<FacilityUnitItem | null>(null)
  const [draft, setDraft] = useState<Record<string, unknown>>({})

  const isPreview = !masterData
  const isNoInfo = isOptional && Boolean(values._no_info)
  const config = segment.facility_config
  const btnLabel = config?.itemButtonLabel?.trim() || 'Periksa'

  const allSourceUnits = isPreview
    ? PREVIEW_SAMPLE_FACILITIES
    : masterData.selectedDealer?.units ?? []

  const filteredUnits = filterFacilitiesByConfig(allSourceUnits, config)
  const savedUnits = Array.isArray(values.units)
    ? (values.units as FacilityUnitAnswer[])
    : []

  function findSaved(noFasilitas: string): FacilityUnitAnswer | undefined {
    return savedUnits.find((item) => item.no_fasilitas === noFasilitas)
  }

  function openUnitModal(u: FacilityUnitItem) {
    const existing = findSaved(u.no_fasilitas)
    if (existing) {
      const {
        no_fasilitas: _nf,
        nopol: _np,
        unit: _un,
        contract_status: _cs,
        overdue_days: _ov,
        _checked: _ck,
        ...rest
      } = existing
      setDraft(rest)
    } else {
      setDraft({})
    }
    setActiveUnit(u)
  }

  function handleSaveUnit() {
    if (!activeUnit) return

    // Validasi hanya pada field yang SEDANG TAMPIL (lolos visibilityRule) & required
    const evalCtx = buildFieldEvalContext({
      values: draft,
      dealer: masterData?.selectedDealer ?? null,
      unit: activeUnit,
      user: currentUser,
    })

    for (const f of segment.fields_schema) {
      if (f.type === 'section_header' || f.type === 'info_box' || f.type === 'master_info') {
        continue
      }
      if (!evaluateFieldRule(f.visibilityRule, evalCtx)) {
        continue
      }
      if (f.required) {
        const v = draft[f.key]
        if (f.type === 'gps_check') {
          const g = v && typeof v === 'object' ? (v as { checked?: boolean; passed?: boolean; warning_confirmed?: boolean }) : null
          if (!g?.checked) {
            alert(`"${f.label}" pada unit ${activeUnit.nopol} wajib klik "Cek GPS" terlebih dahulu!`)
            return
          }
          if (!g.passed && !g.warning_confirmed) {
            alert(`"${f.label}" pada unit ${activeUnit.nopol} memiliki peringatan GPS — centang konfirmasi terlebih dahulu!`)
            return
          }
          continue
        }
        const empty =
          v === undefined ||
          v === null ||
          (typeof v === 'string' && v.trim() === '') ||
          (Array.isArray(v) && v.length === 0) ||
          (f.type === 'checkbox' && v !== true)
        if (empty) {
          alert(`Field "${f.label}" pada unit ${activeUnit.nopol} wajib diisi!`)
          return
        }
      }
    }

    const entry: FacilityUnitAnswer = {
      ...draft,
      no_fasilitas: activeUnit.no_fasilitas,
      nopol: activeUnit.nopol,
      unit: activeUnit.unit,
      contract_status: activeUnit.contract_status,
      overdue_days: Number(activeUnit.overdue_days || 0),
      _checked: true,
    }

    const nextUnits = savedUnits.some((x) => x.no_fasilitas === activeUnit.no_fasilitas)
      ? savedUnits.map((x) => (x.no_fasilitas === activeUnit.no_fasilitas ? entry : x))
      : [...savedUnits, entry]

    onChange({
      ...values,
      total_unit: filteredUnits.length,
      checked_count: nextUnits.length,
      units: nextUnits,
    })
    setActiveUnit(null)
  }

  const checkedCount = filteredUnits.filter((u) => Boolean(findSaved(u.no_fasilitas)?._checked)).length

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
      {/* Header Segmen */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-2 gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Car className="h-3.5 w-3.5" />
          </span>
          <h3 className="text-xs font-bold text-slate-800 uppercase truncate">{segment.title}</h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isNoInfo && (
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-200">
              {checkedCount}/{filteredUnits.length} Unit Aktif
            </span>
          )}
          {isOptional && (
            <label className="flex items-center space-x-1.5 cursor-pointer select-none bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-xl transition border border-slate-200">
              <input
                type="checkbox"
                checked={isNoInfo}
                onChange={(e) => onChange({ ...values, _no_info: e.target.checked })}
                className="w-3.5 h-3.5 rounded accent-slate-900 cursor-pointer"
              />
              <span className="text-[10px] font-bold text-slate-700">Tidak Ada Informasi</span>
            </label>
          )}
        </div>
      </div>

      {segment.description && !isNoInfo && (
        <p className="text-[11px] text-slate-500">{segment.description}</p>
      )}

      {isNoInfo ? (
        <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 font-medium flex items-center justify-center gap-1.5">
          <Ban className="h-3.5 w-3.5 text-slate-400" />
          <span>Segmen ini ditandai Tidak Ada Informasi (dilewati).</span>
        </div>
      ) : !isPreview && !masterData?.selectedDealer ? (
        <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500">
          Pilih Mitra terlebih dahulu untuk memuat daftar fasilitas aktif.
        </div>
      ) : filteredUnits.length === 0 ? (
        <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500">
          Tidak ada unit fasilitas yang sesuai dengan kriteria filter segmen ini.
        </div>
      ) : (
        <div className="space-y-2">
          {filteredUnits.map((u) => {
            const badge = getUnitBadge(u)
            const isChecked = Boolean(findSaved(u.no_fasilitas)?._checked)
            return (
              <div
                key={u.no_fasilitas}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 transition ${
                  isChecked
                    ? 'bg-emerald-50/40 border-emerald-200'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-slate-900">{u.nopol}</span>
                    <span
                      className={`text-[9px] font-extrabold px-2 py-0.5 rounded uppercase ${badge.cls}`}
                    >
                      {badge.text}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {u.unit} • {u.no_fasilitas}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openUnitModal(u)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 cursor-pointer transition ${
                    isChecked
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  {isChecked && <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{isChecked ? 'Sudah Dicek' : btnLabel}</span>
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* POPUP FORM PER-FASILITAS */}
      {activeUnit && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveUnit(null)}
        >
          <div
            className="bg-white w-full sm:max-w-lg max-h-[90dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Dark Header persis seperti UnitCheckModal */}
            <div className="p-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-black tracking-wide">{activeUnit.nopol}</h4>
                  <span
                    className={`text-[9px] font-extrabold px-2 py-0.5 rounded uppercase ${getUnitBadge(activeUnit).cls}`}
                  >
                    {getUnitBadge(activeUnit).text}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 truncate">
                  {activeUnit.unit} • {activeUnit.no_fasilitas}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveUnit(null)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Tutup form fasilitas"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body: Reuse 100% CustomSegmentRenderer (bare mode) + Unit Context + Field Rules */}
            <div className="p-4 flex-1 overflow-y-auto">
              <CustomSegmentRenderer
                bare
                segment={segment}
                values={draft}
                onChange={setDraft}
                masterData={masterData}
                unitContext={activeUnit}
                currentUser={currentUser}
              />
            </div>

            {/* Footer */}
            <div className="p-3.5 border-t border-slate-200 bg-white pb-safe grid grid-cols-3 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveUnit(null)}
                className="col-span-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveUnit}
                className="col-span-2 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Simpan Checklist Unit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
