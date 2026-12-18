import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Filter,
  Loader2,
  Plus,
  Save,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import { SegmentPreviewModal } from '@/features/dynamic-visit/components/SegmentPreviewModal'
import {
  fetchPositionSegmentConfigs,
  savePositionSegmentConfigs,
} from '@/features/dynamic-visit/services/dynamicVisitService'
import type {
  PositionSegmentConfig,
  VisibilityCondition,
  VisibilityOperator,
  VisitSegment,
} from '@/features/dynamic-visit/types'
import { RULE_FIELD_PRESETS } from '@/features/dynamic-visit/utils/ruleEvaluator'
import { fetchJobPositions } from '@/features/organization/services/organizationService'

interface PositionSegmentMatrixTabProps {
  segments: VisitSegment[]
  tableReady: boolean
}

const OP_OPTIONS: { value: VisibilityOperator; label: string; needsValue: boolean }[] = [
  { value: 'eq', label: 'Sama dengan (=)', needsValue: true },
  { value: 'neq', label: 'Tidak sama dengan (≠)', needsValue: true },
  { value: 'contains', label: 'Mengandung', needsValue: true },
  { value: 'gt', label: 'Lebih besar dari (>)', needsValue: true },
  { value: 'is_true', label: 'Bernilai Ya / True', needsValue: false },
  { value: 'is_false', label: 'Bernilai Tidak / False', needsValue: false },
  { value: 'not_empty', label: 'Sudah Diisi (Tidak Kosong)', needsValue: false },
]

export function PositionSegmentMatrixTab({
  segments,
  tableReady,
}: PositionSegmentMatrixTabProps) {
  const queryClient = useQueryClient()
  const [selectedPositionId, setSelectedPositionId] = useState('')
  const [configs, setConfigs] = useState<PositionSegmentConfig[]>([])
  const [previewSeg, setPreviewSeg] = useState<VisitSegment | null>(null)

  const { data: positions = [] } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
  })

  const { data: savedConfigs = [], isFetching: loadingCfg } = useQuery({
    queryKey: ['dynamic-visit-pos-configs', selectedPositionId],
    queryFn: () => fetchPositionSegmentConfigs(selectedPositionId),
    enabled: Boolean(selectedPositionId) && tableReady,
  })

  useEffect(() => {
    setConfigs(savedConfigs)
  }, [savedConfigs])

  const positionOptions = useMemo<SearchableOption[]>(
    () =>
      positions
        .filter((p) => p.is_active !== false)
        .map((p) => ({
          value: p.id_position,
          label: p.nama_jabatan,
          sublabel: p.id_position,
          searchText: `${p.nama_jabatan} ${p.id_position}`,
        })),
    [positions],
  )

  const segmentMap = useMemo(
    () => new Map(segments.map((s) => [s.segment_code, s])),
    [segments],
  )

  // Field tambahan dari custom segment untuk kondisi antar-segmen (Branching Flow)
  const allRuleFields = useMemo(() => {
    const customFields = segments
      .filter((s) => s.segment_type === 'CUSTOM')
      .flatMap((s) =>
        s.fields_schema
          .filter(
            (f) =>
              f.type !== 'section_header' &&
              f.type !== 'info_box' &&
              f.type !== 'master_info' &&
              f.type !== 'unit_repeater',
          )
          .map((f) => ({
            field: `answers.${s.segment_code}.${f.key}`,
            label: `Segmen [${s.title}] → ${f.label}`,
            kind:
              f.type === 'checkbox'
                ? ('boolean' as const)
                : f.type === 'number'
                  ? ('number' as const)
                  : ('text' as const),
            suggestedValues: f.options,
          })),
      )
    return [...RULE_FIELD_PRESETS, ...customFields]
  }, [segments])

  const selectedCodes = useMemo(() => new Set(configs.map((c) => c.segment_code)), [configs])

  function toggleSegment(segCode: string) {
    if (!selectedPositionId) return
    if (selectedCodes.has(segCode)) {
      setConfigs((prev) => prev.filter((c) => c.segment_code !== segCode))
    } else {
      setConfigs((prev) => [
        ...prev,
        {
          position_id: selectedPositionId,
          segment_code: segCode,
          sort_order: prev.length + 1,
          is_required: true,
          visibility_rule: null,
        },
      ])
    }
  }

  function moveConfig(idx: number, dir: -1 | 1) {
    const target = idx + dir
    if (target < 0 || target >= configs.length) return
    const next = [...configs]
    const [moved] = next.splice(idx, 1)
    next.splice(target, 0, moved)
    setConfigs(next)
  }

  function addCondition(segCode: string) {
    setConfigs((prev) =>
      prev.map((c) => {
        if (c.segment_code !== segCode) return c
        const existing = c.visibility_rule ?? { match: 'ALL', conditions: [] }
        const newCond: VisibilityCondition = {
          field: 'dealer.is_new_mitra',
          op: 'is_true',
          value: '',
        }
        return {
          ...c,
          visibility_rule: { ...existing, conditions: [...existing.conditions, newCond] },
        }
      }),
    )
  }

  function updateCondition(
    segCode: string,
    condIdx: number,
    patch: Partial<VisibilityCondition>,
  ) {
    setConfigs((prev) =>
      prev.map((c) => {
        if (c.segment_code !== segCode || !c.visibility_rule) return c
        const conditions = c.visibility_rule.conditions.map((cond, i) =>
          i === condIdx ? { ...cond, ...patch } : cond,
        )
        return { ...c, visibility_rule: { ...c.visibility_rule, conditions } }
      }),
    )
  }

  function removeCondition(segCode: string, condIdx: number) {
    setConfigs((prev) =>
      prev.map((c) => {
        if (c.segment_code !== segCode || !c.visibility_rule) return c
        const conditions = c.visibility_rule.conditions.filter((_, i) => i !== condIdx)
        return {
          ...c,
          visibility_rule: conditions.length > 0 ? { ...c.visibility_rule, conditions } : null,
        }
      }),
    )
  }

  const saveMutation = useMutation({
    mutationFn: () => savePositionSegmentConfigs(selectedPositionId, configs),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['dynamic-visit-pos-configs', selectedPositionId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['dynamic-visit-resolved'],
        }),
      ])
      alert('Konfigurasi segmen & rule untuk jabatan berhasil disimpan!')
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi'),
  })

  return (
    <div className="space-y-4">
      {/* Pilih Jabatan */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-slate-900 text-xs sm:text-sm">
              Atur Segmen &amp; Kondisi Muncul per Jabatan
            </h4>
            <p className="text-[11px] text-slate-500">
              1 segmen dapat digunakan bersama oleh banyak jabatan, dengan urutan &amp; kondisi
              masing-masing.
            </p>
          </div>
          {selectedPositionId && (
            <button
              type="button"
              disabled={!tableReady || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl text-xs font-bold shadow flex items-center gap-1.5 cursor-pointer"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>Simpan Konfigurasi Jabatan</span>
            </button>
          )}
        </div>

        <SearchableSelect
          options={positionOptions}
          value={selectedPositionId}
          onChange={setSelectedPositionId}
          placeholder="-- Pilih Jabatan dari Organization Setting --"
          searchPlaceholder="Cari nama jabatan..."
        />
      </div>

      {!selectedPositionId ? (
        <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-400">
          Pilih jabatan terlebih dahulu untuk mengatur segmen form kunjungan yang tampil.
        </div>
      ) : loadingCfg ? (
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat konfigurasi jabatan...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Kolom Kiri: Pilih Segmen Tersedia */}
          <div className="lg:col-span-5 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
            <h5 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2">
              1. Centang Segmen yang Aktif ({configs.length} dipilih)
            </h5>
            <div className="space-y-1.5 max-h-[60dvh] overflow-y-auto pr-1">
              {segments.map((seg) => {
                const checked = selectedCodes.has(seg.segment_code)
                return (
                  <label
                    key={seg.segment_code}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition ${
                      checked
                        ? 'bg-indigo-50/70 border-indigo-400'
                        : 'bg-slate-50 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSegment(seg.segment_code)}
                      className="mt-0.5 w-4 h-4 accent-indigo-600 rounded shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900">{seg.title}</span>
                        <span
                          className={`text-[8px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            seg.segment_type === 'CORE'
                              ? 'bg-slate-800 text-white'
                              : 'bg-indigo-100 text-indigo-700'
                          }`}
                        >
                          {seg.segment_type}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5">{seg.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setPreviewSeg(seg)
                      }}
                      className="p-1.5 rounded-lg bg-white hover:bg-teal-50 text-slate-400 hover:text-teal-700 border border-slate-200 shrink-0 cursor-pointer"
                      title="Preview Model Form"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                  </label>
                )
              })}
            </div>
          </div>

          {/* Kolom Kanan: Urutan & Rule Kondisi Muncul */}
          <div className="lg:col-span-7 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
            <h5 className="text-xs font-bold text-slate-800 border-b border-slate-100 pb-2">
              2. Urutan Tampil &amp; Alur Cabang Pertanyaan (Branching Flow)
            </h5>

            {/* Ringkasan Alur Cabang Visual */}
            {configs.length > 0 && (
              <div className="p-2.5 bg-indigo-50/60 border border-indigo-200 rounded-xl space-y-1.5">
                <span className="text-[10px] font-extrabold text-indigo-900 uppercase tracking-wider block">
                  Peta Alur Form Jabatan Ini:
                </span>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  {configs.map((cfg, idx) => {
                    const seg = segmentMap.get(cfg.segment_code)
                    const conds = cfg.visibility_rule?.conditions ?? []
                    return (
                      <div
                        key={cfg.segment_code}
                        className={`px-2 py-1 rounded-lg border font-bold inline-flex items-center gap-1 ${
                          conds.length > 0
                            ? 'bg-amber-50 border-amber-300 text-amber-900'
                            : 'bg-white border-indigo-200 text-slate-800'
                        }`}
                      >
                        <span className="text-indigo-600">{idx + 1}.</span>
                        <span>{seg?.title || cfg.segment_code}</span>
                        {conds.length > 0 && (
                          <span className="text-[9px] font-semibold text-amber-700">
                            (Cabang: {conds.length} aturan)
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {configs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Centang segmen di kolom kiri untuk mulai menyusun form jabatan ini.
              </div>
            ) : (
              <div className="space-y-3">
                {configs.map((cfg, idx) => {
                  const seg = segmentMap.get(cfg.segment_code)
                  const conditions = cfg.visibility_rule?.conditions ?? []
                  return (
                    <div
                      key={cfg.segment_code}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-slate-900 truncate">
                            {seg?.title || cfg.segment_code}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <label
                            title="Jika tidak dicentang (Opsional), akan muncul tombol 'Tidak Ada Informasi' di kanan atas segmen ini"
                            className={`inline-flex items-center gap-1 mr-2 px-2 py-0.5 rounded-lg border cursor-pointer text-[10px] font-bold transition ${
                              cfg.is_required
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-amber-50 border-amber-200 text-amber-800'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={cfg.is_required}
                              onChange={(e) =>
                                setConfigs((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, is_required: e.target.checked } : item,
                                  ),
                                )
                              }
                              className="w-3.5 h-3.5 accent-emerald-600"
                            />
                            <span>{cfg.is_required ? 'Wajib' : 'Opsional'}</span>
                          </label>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveConfig(idx, -1)}
                            className="p-1 rounded bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === configs.length - 1}
                            onClick={() => moveConfig(idx, 1)}
                            className="p-1 rounded bg-white border border-slate-200 disabled:opacity-40 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleSegment(cfg.segment_code)}
                            className="p-1 rounded bg-rose-50 text-rose-600 border border-rose-200 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      {/* Conditional Visibility Rules */}
                      <div className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold text-slate-600 flex items-center gap-1">
                            <Filter className="h-3 w-3 text-indigo-600" />
                            {conditions.length === 0
                              ? 'Selalu Tampil'
                              : `Tampil jika (${cfg.visibility_rule?.match === 'ANY' ? 'Salah Satu' : 'Semua'}) terpenuhi:`}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {conditions.length > 1 && (
                              <select
                                value={cfg.visibility_rule?.match || 'ALL'}
                                onChange={(e) =>
                                  setConfigs((prev) =>
                                    prev.map((item, i) =>
                                      i === idx && item.visibility_rule
                                        ? {
                                            ...item,
                                            visibility_rule: {
                                              ...item.visibility_rule,
                                              match: e.target.value as 'ALL' | 'ANY',
                                            },
                                          }
                                        : item,
                                    ),
                                  )
                                }
                                className="text-[10px] font-bold bg-slate-100 rounded px-1.5 py-0.5"
                              >
                                <option value="ALL">SEMUA (AND)</option>
                                <option value="ANY">SALAH SATU (OR)</option>
                              </select>
                            )}
                            <button
                              type="button"
                              onClick={() => addCondition(cfg.segment_code)}
                              className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                            >
                              <Plus className="h-2.5 w-2.5" /> Kondisi
                            </button>
                          </div>
                        </div>

                        {conditions.map((cond, cIdx) => {
                          const opMeta = OP_OPTIONS.find((o) => o.value === cond.op)
                          const fieldMeta = allRuleFields.find((rf) => rf.field === cond.field)
                          return (
                            <div
                              key={cIdx}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-slate-50 p-2 rounded-lg border border-slate-200"
                            >
                              <select
                                value={cond.field}
                                onChange={(e) =>
                                  updateCondition(cfg.segment_code, cIdx, { field: e.target.value })
                                }
                                className="sm:col-span-5 bg-white border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                              >
                                {allRuleFields.map((rf) => (
                                  <option key={rf.field} value={rf.field}>
                                    {rf.label}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={cond.op}
                                onChange={(e) =>
                                  updateCondition(cfg.segment_code, cIdx, {
                                    op: e.target.value as VisibilityOperator,
                                  })
                                }
                                className="sm:col-span-3 bg-white border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                              >
                                {OP_OPTIONS.map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </select>
                              <div className="sm:col-span-3">
                                {opMeta?.needsValue ? (
                                  fieldMeta?.suggestedValues &&
                                  fieldMeta.suggestedValues.length > 0 ? (
                                    <select
                                      value={String(cond.value ?? '')}
                                      onChange={(e) =>
                                        updateCondition(cfg.segment_code, cIdx, {
                                          value: e.target.value,
                                        })
                                      }
                                      className="w-full bg-white border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                                    >
                                      <option value="">-- Pilih Nilai --</option>
                                      {fieldMeta.suggestedValues.map((sv) => (
                                        <option key={sv} value={sv}>
                                          {sv}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <input
                                      type="text"
                                      value={String(cond.value ?? '')}
                                      onChange={(e) =>
                                        updateCondition(cfg.segment_code, cIdx, {
                                          value: e.target.value,
                                        })
                                      }
                                      placeholder="Nilai..."
                                      className="w-full bg-white border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                                    />
                                  )
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic px-1">
                                    Tanpa nilai
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => removeCondition(cfg.segment_code, cIdx)}
                                className="sm:col-span-1 p-1.5 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      <SegmentPreviewModal segment={previewSeg} onClose={() => setPreviewSeg(null)} />
    </div>
  )
}
