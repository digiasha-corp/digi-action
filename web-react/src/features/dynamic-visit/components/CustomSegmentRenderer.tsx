import {
  Ban,
  Crosshair,
  Database,
  Info,
  Layers,
  Minus,
  Plus,
  Star,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { AuthUser } from '@/features/auth/types'
import {
  CustomGpsCheckField,
  type GpsCheckFieldValue,
} from '@/features/dynamic-visit/components/CustomGpsCheckField'
import { CustomMediaField } from '@/features/dynamic-visit/components/CustomMediaField'
import { CustomSelectField } from '@/features/dynamic-visit/components/CustomSelectField'
import {
  CustomUnitRepeaterField,
  filterUnitsByContract,
  type UnitRepeaterEntry,
} from '@/features/dynamic-visit/components/CustomUnitRepeaterField'
import type {
  CustomFieldDef,
  DealerDropdownFilterPreset,
  FieldAccentColor,
  FieldColSpan,
  MasterInfoFieldKey,
  VisitSegment,
} from '@/features/dynamic-visit/types'
import {
  buildFieldEvalContext,
  evaluateFieldRule,
  evaluateRowFilterFormula,
  resolveManualOptionsWithIf,
  resolvePlaceholders,
} from '@/features/dynamic-visit/utils/fieldContextEngine'
import { hasValidImei, isDealerNewMitra } from '@/features/fac-visit/services/facMasterService'
import type { ComputedDealerPriority, FacilityUnitItem } from '@/features/fac-visit/types'
import { getCurrentPosition } from '@/lib/native'

export interface CustomRendererMasterData {
  dealers: ComputedDealerPriority[]
  selectedDealer: ComputedDealerPriority | null
  onSelectDealerFromCustom?: (dealerId: string) => void
}

interface CustomSegmentRendererProps {
  segment: VisitSegment
  values: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
  masterData?: CustomRendererMasterData
  isOptional?: boolean
  unitContext?: FacilityUnitItem | null
  currentUser?: AuthUser | null
  bare?: boolean
}

function colSpanClass(span?: FieldColSpan): string {
  if (span === 'two_thirds') return 'col-span-4'
  if (span === 'half') return 'col-span-3'
  if (span === 'third') return 'col-span-2'
  return 'col-span-6'
}

const ACCENT_HEADER_CLASSES: Record<FieldAccentColor, { bar: string; text: string; box: string }> =
  {
    indigo: {
      bar: 'bg-indigo-600',
      text: 'text-indigo-900',
      box: 'bg-indigo-50/80 border-indigo-200 text-indigo-900',
    },
    teal: {
      bar: 'bg-teal-600',
      text: 'text-teal-900',
      box: 'bg-teal-50/80 border-teal-200 text-teal-900',
    },
    emerald: {
      bar: 'bg-emerald-600',
      text: 'text-emerald-900',
      box: 'bg-emerald-50/80 border-emerald-200 text-emerald-900',
    },
    amber: {
      bar: 'bg-amber-500',
      text: 'text-amber-900',
      box: 'bg-amber-50/90 border-amber-200 text-amber-900',
    },
    rose: {
      bar: 'bg-rose-600',
      text: 'text-rose-900',
      box: 'bg-rose-50/80 border-rose-200 text-rose-900',
    },
    slate: {
      bar: 'bg-slate-700',
      text: 'text-slate-900',
      box: 'bg-slate-100 border-slate-200 text-slate-800',
    },
  }

export function CustomSegmentRenderer({
  segment,
  values,
  onChange,
  masterData,
  isOptional = false,
  unitContext = null,
  currentUser = null,
  bare = false,
}: CustomSegmentRendererProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({})
  const isNoInfo = !bare && isOptional && Boolean(values._no_info)

  const fieldCtx = buildFieldEvalContext({
    values,
    dealer: masterData?.selectedDealer ?? null,
    unit: unitContext,
    user: currentUser,
  })

  function resolveActiveDealerFilter(field: CustomFieldDef): DealerDropdownFilterPreset {
    if (field.dealerFilterRules && field.dealerFilterRules.length > 0) {
      for (const rule of field.dealerFilterRules) {
        if (!rule.whenField) continue
        const curVal = String(values[rule.whenField] ?? '').trim().toLowerCase()
        const targetVal = String(rule.whenValue ?? '').trim().toLowerCase()
        if (curVal !== '' && curVal === targetVal) {
          return rule.applyFilter
        }
      }
    }
    return field.dealerFilter || 'ALL'
  }

  function resolveFieldOptions(field: CustomFieldDef): { value: string; label: string }[] {
    if (field.dataSource === 'm_dealer') {
      const col = field.dataSourceField || 'dealer_name'
      const activeFilter = resolveActiveDealerFilter(field)
      if (!masterData) {
        if (col === 'cabang') {
          return [
            { value: 'Tangerang 1', label: 'Tangerang 1' },
            { value: 'Makassar 1', label: 'Makassar 1' },
          ]
        }
        if (col === 'area_cover') {
          return [
            { value: 'TGR B', label: 'TGR B' },
            { value: 'MKS', label: 'MKS' },
          ]
        }
        if (col === 'productivity') {
          return [
            { value: 'Active', label: 'Active' },
            { value: 'Dormant', label: 'Dormant' },
          ]
        }
        if (col === 'priority_level') {
          return [
            { value: 'Sangat Penting', label: 'Sangat Penting' },
            { value: 'Penting', label: 'Penting' },
            { value: 'Normal', label: 'Normal' },
          ]
        }
        const sampleDealers = [
          {
            value: 'Contoh Mitra Aktif A',
            label: 'Contoh Mitra Aktif A (Tangerang 1)',
            row: {
              dealer_name: 'Contoh Mitra Aktif A',
              cabang: 'Tangerang 1',
              area_cover: 'TGR B',
              productivity: 'Active',
              priority_level: 'Sangat Penting',
              is_new_mitra: false,
              live_units_count: 5,
              aging_visit: 10,
              has_concern: true,
            },
          },
          {
            value: 'Contoh Mitra Aktif B',
            label: 'Contoh Mitra Aktif B (Makassar 1)',
            row: {
              dealer_name: 'Contoh Mitra Aktif B',
              cabang: 'Makassar 1',
              area_cover: 'MKS',
              productivity: 'Active',
              priority_level: 'Normal',
              is_new_mitra: false,
              live_units_count: 3,
              aging_visit: 4,
              has_concern: false,
            },
          },
          {
            value: 'Contoh New Mitra C',
            label: 'Contoh New Mitra C — Onboarding (Tangerang 1)',
            row: {
              dealer_name: 'Contoh New Mitra C',
              cabang: 'Tangerang 1',
              area_cover: 'TGR B',
              productivity: 'New',
              priority_level: 'Normal',
              is_new_mitra: true,
              live_units_count: 0,
              aging_visit: 0,
              has_concern: false,
            },
          },
          {
            value: 'Contoh New Mitra D',
            label: 'Contoh New Mitra D — Onboarding (Balikpapan)',
            row: {
              dealer_name: 'Contoh New Mitra D',
              cabang: 'Balikpapan',
              area_cover: 'BPP',
              productivity: 'New',
              priority_level: 'Penting',
              is_new_mitra: true,
              live_units_count: 0,
              aging_visit: 2,
              has_concern: false,
            },
          },
        ]
        return sampleDealers
          .filter((d) => {
            if (field.dataFilterFormula && field.dataFilterFormula.trim() !== '') {
              return evaluateRowFilterFormula(field.dataFilterFormula, d.row, fieldCtx)
            }
            if (activeFilter === 'NEW_MITRA_ONLY') return d.row.is_new_mitra
            if (activeFilter === 'ACTIVE_ONLY') return !d.row.is_new_mitra
            if (activeFilter === 'PRIORITY_ONLY') {
              return d.row.priority_level === 'Sangat Penting' || d.row.priority_level === 'Penting'
            }
            if (activeFilter === 'HAS_CONCERN') return d.row.has_concern
            return true
          })
          .map(({ value, label }) => ({ value, label }))
      }

      const filteredDealers = masterData.dealers.filter((d) => {
        if (field.dataFilterFormula && field.dataFilterFormula.trim() !== '') {
          const rowObj: Record<string, unknown> = {
            dealer_name: d.dealer_name,
            cabang: d.cabang || '',
            area_cover: d.area_cover || '',
            productivity: d.productivity || '',
            priority_level: d.level || d.priority_level || 'Normal',
            is_new_mitra: isDealerNewMitra(d),
            live_units_count: d.liveUnitsCount,
            aging_visit: Number(d.aging_visit_mitra || 0),
            has_concern: Boolean(d.dealer_concern),
          }
          return evaluateRowFilterFormula(field.dataFilterFormula, rowObj, fieldCtx)
        }
        if (activeFilter === 'NEW_MITRA_ONLY') return isDealerNewMitra(d)
        if (activeFilter === 'ACTIVE_ONLY') return !isDealerNewMitra(d)
        if (activeFilter === 'PRIORITY_ONLY') {
          return d.level === 'Sangat Penting' || d.level === 'Penting'
        }
        if (activeFilter === 'HAS_CONCERN') return Boolean(d.dealer_concern)
        return true
      })

      if (col === 'dealer_name') {
        return filteredDealers.map((d) => ({
          value: d.dealer_name,
          label: `${d.dealer_name} (${d.cabang || '-'})`,
        }))
      }
      const uniqueVals = new Set<string>()
      filteredDealers.forEach((d) => {
        const raw =
          col === 'cabang'
            ? d.cabang
            : col === 'area_cover'
              ? d.area_cover
              : col === 'productivity'
                ? d.productivity
                : col === 'priority_level'
                  ? d.priority_level
                  : d.dealer_name
        const clean = String(raw || '').trim()
        if (clean && clean !== '-') uniqueVals.add(clean)
      })
      return Array.from(uniqueVals)
        .sort((a, b) => a.localeCompare(b))
        .map((v) => ({ value: v, label: v }))
    }

    if (field.dataSource === 'm_facility_unit') {
      const col = field.dataSourceField || 'nopol_unit'
      if (!masterData) {
        if (col === 'no_fasilitas') {
          return [
            { value: 'DL-2026-001', label: 'DL-2026-001 (B 1234 ABC)' },
            { value: 'DL-2026-002', label: 'DL-2026-002 (B 9876 XYZ)' },
          ]
        }
        if (col === 'nopol') {
          return [
            { value: 'B 1234 ABC', label: 'B 1234 ABC' },
            { value: 'B 9876 XYZ', label: 'B 9876 XYZ' },
          ]
        }
        if (col === 'imei_gps') {
          return [
            { value: '353549092719001', label: '353549092719001 (B 1234 ABC)' },
            { value: '353549092719002', label: '353549092719002 (B 9876 XYZ)' },
          ]
        }
        return [
          { value: 'B 1234 ABC - Toyota Avanza', label: 'B 1234 ABC — Toyota Avanza (LIVE)' },
          { value: 'B 9876 XYZ - Honda Brio', label: 'B 9876 XYZ — Honda Brio (EXPIRED)' },
        ]
      }
      if (!masterData.selectedDealer) return []
      const units = filterUnitsByContract(masterData.selectedDealer.units, field.contractFilter).filter((u) => {
        if (!field.dataFilterFormula || field.dataFilterFormula.trim() === '') return true
        const ovd = Number(u.overdue_days || 0)
        const rowObj: Record<string, unknown> = {
          no_fasilitas: u.no_fasilitas,
          nopol: u.nopol,
          unit: u.unit,
          contract_status: u.contract_status,
          overdue_days: ovd,
          is_overdue: ovd > 0,
          has_gps: hasValidImei(u.imei_gps),
          gps_status: u.gps_status || '',
          imei_gps: u.imei_gps || '',
        }
        return evaluateRowFilterFormula(field.dataFilterFormula, rowObj, fieldCtx)
      })
      if (col === 'nopol_unit') {
        return units.map((u) => ({
          value: `${u.nopol} - ${u.unit}`,
          label: `${u.nopol} — ${u.unit} (${u.contract_status})`,
        }))
      }
      if (col === 'no_fasilitas') {
        return units
          .filter((u) => u.no_fasilitas)
          .map((u) => ({ value: u.no_fasilitas, label: `${u.no_fasilitas} (${u.nopol})` }))
      }
      if (col === 'imei_gps') {
        return units
          .filter((u) => u.imei_gps)
          .map((u) => ({ value: u.imei_gps, label: `${u.imei_gps} (${u.nopol})` }))
      }
      const uniqueVals = new Set<string>()
      units.forEach((u) => {
        const raw =
          col === 'nopol'
            ? u.nopol
            : col === 'unit'
              ? u.unit
              : col === 'contract_status'
                ? u.contract_status
                : col === 'gps_status'
                  ? u.gps_status
                  : u.nopol
        const clean = String(raw || '').trim()
        if (clean) uniqueVals.add(clean)
      })
      return Array.from(uniqueVals).map((v) => ({ value: v, label: v }))
    }

    return resolveManualOptionsWithIf(field.options, field.optionsFormula, fieldCtx)
  }

  function setVal(key: string, val: unknown) {
    onChange({ ...values, [key]: val })
  }

  function commitTagDraft(fieldKey: string, currentTags: string[], rawOverride?: string) {
    const raw = (rawOverride ?? tagDrafts[fieldKey] ?? '').trim()
    if (!raw) return
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length > 0) {
      const next = [...currentTags]
      parts.forEach((p) => {
        if (!next.includes(p)) next.push(p)
      })
      setVal(fieldKey, next)
    }
    setTagDrafts((prev) => ({ ...prev, [fieldKey]: '' }))
  }

  async function handleTagGeo(key: string) {
    setBusyKey(key)
    try {
      const pos = await getCurrentPosition()
      setVal(key, `${pos.latitude.toFixed(6)}, ${pos.longitude.toFixed(6)}`)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mendapatkan koordinat GPS')
    } finally {
      setBusyKey(null)
    }
  }

  const fieldsGrid = (
      <div className="grid grid-cols-6 gap-2.5 sm:gap-3 text-xs">
        {segment.fields_schema.map((rawField) => {
          if (!evaluateFieldRule(rawField.visibilityRule, fieldCtx)) {
            return null
          }
          const field: CustomFieldDef = {
            ...rawField,
            label: resolvePlaceholders(rawField.label, fieldCtx),
            helperText: rawField.helperText
              ? resolvePlaceholders(rawField.helperText, fieldCtx)
              : rawField.helperText,
          }
          const val = values[field.key]
          const spanCls = colSpanClass(field.colSpan)
          const cardCls = `${spanCls} p-2.5 sm:p-3 rounded-2xl bg-slate-50/70 border border-slate-200/90`
          const style = field.displayStyle || 'default'
          const accent = ACCENT_HEADER_CLASSES[field.accentColor || 'indigo']

          if (field.type === 'section_header') {
            return (
              <div
                key={field.key}
                className="col-span-6 pt-1.5 border-t border-slate-100 first:border-t-0 first:pt-0"
              >
                <div className="flex items-center gap-2">
                  <span className={`w-1.5 h-4 rounded-full ${accent.bar}`} />
                  <h4 className={`text-xs font-extrabold uppercase tracking-wide ${accent.text}`}>
                    {field.label}
                  </h4>
                </div>
                {field.helperText && (
                  <p className="text-[11px] text-slate-500 mt-0.5 pl-3.5">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'info_box') {
            return (
              <div
                key={field.key}
                className={`${spanCls} p-3 rounded-xl border flex items-start gap-2 ${accent.box}`}
              >
                <Info className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-bold text-xs">{field.label}</p>
                  {field.helperText && (
                    <p className="text-[11px] opacity-85 mt-0.5 leading-relaxed">
                      {field.helperText}
                    </p>
                  )}
                </div>
              </div>
            )
          }

          if (field.type === 'master_info') {
            const dlr = masterData?.selectedDealer ?? null
            const isPreview = !masterData
            const selectedInfoKeys: MasterInfoFieldKey[] =
              field.masterInfoFields && field.masterInfoFields.length > 0
                ? field.masterInfoFields
                : ['cabang', 'area_cover', 'live_units_count', 'urgency_level']

            const infoItems: { label: string; value: string }[] = []
            if (selectedInfoKeys.includes('cabang')) {
              infoItems.push({
                label: 'Cabang',
                value: isPreview ? 'Tangerang 1 (Contoh)' : dlr?.cabang || '-',
              })
            }
            if (selectedInfoKeys.includes('area_cover')) {
              infoItems.push({
                label: 'Cover Area',
                value: isPreview ? 'TGR B (Contoh)' : dlr?.area_cover || '-',
              })
            }
            if (selectedInfoKeys.includes('live_units_count')) {
              const liveCnt = dlr
                ? dlr.units.filter((u) => String(u.contract_status).toUpperCase().includes('LIVE'))
                    .length
                : 0
              infoItems.push({
                label: 'Kontrak Aktif',
                value: isPreview ? '4 Unit LIVE' : `${liveCnt} Unit LIVE`,
              })
            }
            if (selectedInfoKeys.includes('urgency_level')) {
              infoItems.push({
                label: 'Urgensi Priority',
                value: isPreview ? 'Penting' : dlr?.priority_level || 'Normal',
              })
            }
            if (selectedInfoKeys.includes('aging_visit')) {
              infoItems.push({
                label: 'Aging Visit',
                value: isPreview ? '8 Hari' : `${dlr?.aging_visit_mitra ?? 0} Hari`,
              })
            }
            if (selectedInfoKeys.includes('concern')) {
              infoItems.push({
                label: 'Catatan Concern',
                value: isPreview
                  ? 'Cek unit OVD'
                  : dlr?.dealer_concern?.note || 'Tidak ada concern',
              })
            }

            return (
              <div
                key={field.key}
                className={`${spanCls} p-3 rounded-xl border bg-slate-50 border-slate-200 space-y-2`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-800 flex items-center gap-1.5">
                    <Database className="h-3.5 w-3.5 text-teal-600" />
                    <span>{field.label}</span>
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                    AUTO MASTER
                  </span>
                </div>
                {!isPreview && !dlr ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Pilih Mitra terlebih dahulu untuk menampilkan informasi master.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {infoItems.map((it) => (
                      <div
                        key={it.label}
                        className="bg-white p-2 rounded-lg border border-slate-200/80"
                      >
                        <span className="text-[9px] text-slate-400 block uppercase font-bold">
                          {it.label}
                        </span>
                        <span className="text-[11px] font-bold text-slate-800 block truncate">
                          {it.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          }

          if (field.type === 'unit_repeater') {
            const entries = Array.isArray(val) ? (val as UnitRepeaterEntry[]) : []
            return (
              <div
                key={field.key}
                className="col-span-6 p-2.5 sm:p-3 rounded-2xl bg-slate-50/70 border border-slate-200/90"
              >
                <CustomUnitRepeaterField
                  field={field}
                  units={masterData ? masterData.selectedDealer?.units ?? [] : null}
                  hasSelectedDealer={Boolean(masterData?.selectedDealer)}
                  value={entries}
                  onChange={(next) => setVal(field.key, next)}
                />
              </div>
            )
          }

          if (field.type === 'number' && style === 'stepper') {
            const num = Number(val || 0)
            return (
              <div key={field.key} className={cardCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <div className="flex items-center bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setVal(field.key, Math.max(0, num - 1))}
                    className="px-2 sm:px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    value={val === undefined || val === '' ? '' : num}
                    onChange={(e) => setVal(field.key, e.target.value)}
                    placeholder="0"
                    className="w-full min-w-0 bg-transparent text-center text-xs font-extrabold text-slate-900 outline-none py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setVal(field.key, num + 1)}
                    className="px-2 sm:px-3 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {field.helperText && (
                  <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'number' && style === 'rating') {
            const score = Number(val || 0)
            return (
              <div key={field.key} className={cardCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <div className="flex items-center gap-1.5 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setVal(field.key, star)}
                      className="p-1 cursor-pointer transition hover:scale-110"
                      title={`Skor ${star}`}
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= score
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-auto text-[11px] font-extrabold text-amber-700 pr-1">
                    {score > 0 ? `${score} / 5` : 'Belum dinilai'}
                  </span>
                </div>
                {field.helperText && (
                  <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'text' || field.type === 'number' || field.type === 'date') {
            return (
              <div key={field.key} className={cardCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <input
                  type={field.type}
                  value={String(val ?? '')}
                  onChange={(e) => setVal(field.key, e.target.value)}
                  placeholder={field.placeholder || `Isi ${field.label}...`}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-indigo-600 outline-none"
                />
                {field.helperText && (
                  <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'textarea') {
            return (
              <div key={field.key} className={cardCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <textarea
                  rows={2}
                  value={String(val ?? '')}
                  onChange={(e) => setVal(field.key, e.target.value)}
                  placeholder={field.placeholder || `Tuliskan ${field.label}...`}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs text-slate-800 focus:bg-white focus:border-indigo-600 outline-none"
                />
                {field.helperText && (
                  <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'select') {
            const opts = resolveFieldOptions(field)
            const handleSelectChange = (selectedVal: string) => {
              setVal(field.key, selectedVal)
              if (
                field.dataSource === 'm_dealer' &&
                (!field.dataSourceField || field.dataSourceField === 'dealer_name') &&
                masterData?.onSelectDealerFromCustom
              ) {
                const matched = masterData.dealers.find((d) => d.dealer_name === selectedVal)
                if (matched) masterData.onSelectDealerFromCustom(matched.dealer_id)
              }
            }
            return (
              <CustomSelectField
                key={field.key}
                field={field}
                options={opts}
                value={String(val ?? '')}
                onChange={handleSelectChange}
                spanClass={cardCls}
              />
            )
          }

          if (field.type === 'multiselect') {
            const arr = Array.isArray(val) ? (val as string[]) : []
            const opts = resolveFieldOptions(field)
            return (
              <div key={field.key} className={cardCls}>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  {field.dataSource && field.dataSource !== 'manual' && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-mono">
                      {field.dataSource}
                    </span>
                  )}
                </div>
                {opts.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic p-2 bg-slate-50 rounded-xl border border-slate-200">
                    {field.dataSource === 'm_facility_unit'
                      ? 'Pilih Mitra terlebih dahulu untuk memuat daftar unit.'
                      : 'Belum ada opsi.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {opts.map((opt) => {
                      const active = arr.includes(opt.value)
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            setVal(
                              field.key,
                              active ? arr.filter((x) => x !== opt.value) : [...arr, opt.value],
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                )}
                {field.helperText && (
                  <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'tags') {
            const tags = Array.isArray(val) ? (val as string[]) : []
            const draft = tagDrafts[field.key] ?? ''
            return (
              <div key={field.key} className={cardCls}>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-semibold text-slate-600">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                    {tags.length} Item
                  </span>
                </div>
                <div className="w-full min-h-[44px] bg-slate-50 focus-within:bg-white border border-slate-300 focus-within:border-indigo-600 focus-within:ring-1 focus-within:ring-indigo-600 rounded-xl p-2 flex flex-wrap items-center gap-1.5 transition">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200 text-[11px] font-bold"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setVal(
                            field.key,
                            tags.filter((t) => t !== tag),
                          )
                        }
                        className="hover:text-rose-600 cursor-pointer"
                        title="Hapus item"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center flex-1 min-w-[140px] gap-1">
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) =>
                        setTagDrafts((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault()
                          commitTagDraft(field.key, tags)
                        } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
                          setVal(field.key, tags.slice(0, -1))
                        }
                      }}
                      onBlur={() => commitTagDraft(field.key, tags)}
                      placeholder={field.placeholder || `Ketik ${field.label} lalu Enter...`}
                      autoComplete="off"
                      className="flex-1 bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none py-1 px-1"
                    />
                    <button
                      type="button"
                      onClick={() => commitTagDraft(field.key, tags)}
                      title="Tambah Item"
                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold shrink-0 transition cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  {field.helperText ||
                    'Tekan Enter, tanda koma (,), atau tombol + untuk memisahkan tiap item.'}
                </p>
              </div>
            )
          }

          if (field.type === 'checkbox') {
            const checked = Boolean(val)
            if (style === 'toggle') {
              return (
                <div
                  key={field.key}
                  className={`${spanCls} flex items-center justify-between gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl`}
                >
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-slate-800 block">
                      {field.label} {field.required && <span className="text-red-500">*</span>}
                    </span>
                    {field.helperText && (
                      <span className="text-[10px] text-slate-400 block">{field.helperText}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => setVal(field.key, !checked)}
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
                      checked ? 'bg-indigo-600' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        checked ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              )
            }

            return (
              <label
                key={field.key}
                className={`${spanCls} flex items-center gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setVal(field.key, e.target.checked)}
                  className="w-4 h-4 accent-indigo-600 rounded"
                />
                <span className="text-xs font-semibold text-slate-800">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </span>
              </label>
            )
          }

          if (field.type === 'photo' || field.type === 'video' || field.type === 'media') {
            return (
              <div key={field.key} className={cardCls}>
                <CustomMediaField
                  kind={field.type}
                  label={field.label}
                  required={field.required}
                  helperText={field.helperText}
                  allowMultiple={Boolean(field.allowMultiple)}
                  value={val}
                  onChange={(next) => setVal(field.key, next)}
                />
              </div>
            )
          }

          if (field.type === 'geotag') {
            const coordStr = typeof val === 'string' ? val : ''
            return (
              <div
                key={field.key}
                className={`${spanCls} p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2`}
              >
                <div className="min-w-0 flex-1">
                  <span className="text-xs font-bold text-slate-800 block">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono block truncate">
                    {coordStr || 'Belum di-tag'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busyKey === field.key}
                  onClick={() => handleTagGeo(field.key)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>{busyKey === field.key ? '...' : 'Tag GPS'}</span>
                </button>
              </div>
            )
          }

          if (field.type === 'gps_check') {
            const gpsVal =
              val && typeof val === 'object' ? (val as GpsCheckFieldValue) : null
            return (
              <div key={field.key} className={cardCls}>
                <CustomGpsCheckField
                  label={field.label}
                  required={field.required}
                  helperText={field.helperText}
                  defaultImei={unitContext?.imei_gps || ''}
                  isPreview={!masterData}
                  value={gpsVal}
                  onChange={(nextVal) => setVal(field.key, nextVal)}
                />
              </div>
            )
          }

          return null
        })}
      </div>
  )

  if (bare) {
    return fieldsGrid
  }

  return (
    <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-sm space-y-3">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2 gap-2">
        <div className="flex items-center space-x-2 min-w-0">
          <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Layers className="h-3 w-3" />
          </span>
          <h3 className="text-xs font-bold text-slate-800 uppercase truncate">{segment.title}</h3>
        </div>
        {isOptional ? (
          <label className="flex items-center space-x-1.5 cursor-pointer select-none bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-xl transition border border-slate-200 shrink-0">
            <input
              type="checkbox"
              checked={isNoInfo}
              onChange={(e) => setVal('_no_info', e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-slate-900 cursor-pointer"
            />
            <span className="text-[10px] font-bold text-slate-700">Tidak Ada Informasi</span>
          </label>
        ) : (
          <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
            WAJIB
          </span>
        )}
      </div>

      {segment.description && !isNoInfo && (
        <p className="text-[11px] text-slate-500">
          {resolvePlaceholders(segment.description, fieldCtx)}
        </p>
      )}

      {isNoInfo ? (
        <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 font-medium flex items-center justify-center gap-1.5">
          <Ban className="h-3.5 w-3.5 text-slate-400" />
          <span>Segmen ini ditandai Tidak Ada Informasi (dilewati).</span>
        </div>
      ) : (
        fieldsGrid
      )}
    </div>
  )
}
