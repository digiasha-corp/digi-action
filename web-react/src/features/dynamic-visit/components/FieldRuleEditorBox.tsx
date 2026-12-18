import { Filter, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type {
  CustomFieldDef,
  SegmentDisplayMode,
  VisibilityCondition,
  VisibilityOperator,
  VisibilityRule,
} from '@/features/dynamic-visit/types'
import {
  DB_RULE_PRESETS,
  PLACEHOLDER_CHIPS,
} from '@/features/dynamic-visit/utils/fieldContextEngine'

const OP_OPTIONS: { value: VisibilityOperator; label: string; needsValue: boolean }[] = [
  { value: 'eq', label: 'Sama dengan (=)', needsValue: true },
  { value: 'neq', label: 'Tidak sama dengan (≠)', needsValue: true },
  { value: 'contains', label: 'Mengandung', needsValue: true },
  { value: 'gt', label: 'Lebih besar dari (>)', needsValue: true },
  { value: 'is_true', label: 'Bernilai Ya / True', needsValue: false },
  { value: 'is_false', label: 'Bernilai Tidak / False', needsValue: false },
  { value: 'not_empty', label: 'Sudah Diisi (Tidak Kosong)', needsValue: false },
]

interface FieldRuleEditorBoxProps {
  currentField: CustomFieldDef
  allFields: CustomFieldDef[]
  segmentMode: SegmentDisplayMode
  onChange: (nextRule: VisibilityRule | null) => void
}

export function FieldRuleEditorBox({
  currentField,
  allFields,
  segmentMode,
  onChange,
}: FieldRuleEditorBoxProps) {
  const rule = currentField.visibilityRule ?? null
  const conditions = rule?.conditions ?? []
  const [expanded, setExpanded] = useState(conditions.length > 0)

  const siblingFields = allFields.filter(
    (f) =>
      f.key !== currentField.key &&
      f.label.trim() !== '' &&
      f.type !== 'section_header' &&
      f.type !== 'info_box' &&
      f.type !== 'master_info' &&
      f.type !== 'unit_repeater',
  )

  function getFieldMeta(fieldPath: string): {
    kind: 'boolean' | 'number' | 'text'
    suggestedValues?: string[]
  } {
    if (fieldPath.startsWith('field.')) {
      const k = fieldPath.slice('field.'.length)
      const sf = siblingFields.find((x) => x.key === k)
      if (sf) {
        return {
          kind: sf.type === 'checkbox' ? 'boolean' : sf.type === 'number' ? 'number' : 'text',
          suggestedValues:
            sf.options && sf.options.length > 0
              ? sf.options.map((o) => o.trim()).filter(Boolean)
              : undefined,
        }
      }
    }
    const preset = DB_RULE_PRESETS.find((p) => p.field === fieldPath)
    if (preset) return { kind: preset.kind, suggestedValues: preset.suggestedValues }
    return { kind: 'text' }
  }

  function addCondition() {
    const defaultField =
      siblingFields.length > 0
        ? `field.${siblingFields[0].key}`
        : segmentMode === 'facility_list'
          ? 'unit.is_overdue'
          : 'dealer.is_new_mitra'
    const meta = getFieldMeta(defaultField)
    const defaultOp: VisibilityOperator = meta.kind === 'boolean' ? 'is_true' : 'eq'
    const newCond: VisibilityCondition = {
      field: defaultField,
      op: defaultOp,
      value: meta.suggestedValues?.[0] ?? '',
    }
    const next: VisibilityRule = {
      match: rule?.match || 'ALL',
      conditions: [...conditions, newCond],
    }
    onChange(next)
    setExpanded(true)
  }

  function updateCondition(idx: number, patch: Partial<VisibilityCondition>) {
    if (!rule) return
    const nextConds = rule.conditions.map((c, i) => (i === idx ? { ...c, ...patch } : c))
    onChange({ ...rule, conditions: nextConds })
  }

  function removeCondition(idx: number) {
    if (!rule) return
    const nextConds = rule.conditions.filter((_, i) => i !== idx)
    onChange(nextConds.length > 0 ? { ...rule, conditions: nextConds } : null)
  }

  if (conditions.length === 0 && !expanded) {
    return (
      <button
        type="button"
        onClick={addCondition}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-[10px] font-bold text-slate-600 hover:text-amber-800 cursor-pointer transition"
      >
        <Filter className="h-3 w-3 text-amber-600" />
        <span>+ Kondisi Tampil (Rule)</span>
      </button>
    )
  }

  return (
    <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-amber-900">
          <Filter className="h-3 w-3 text-amber-600" />
          <span>Kondisi Tampil Field ({conditions.length} Syarat)</span>
        </div>
        <div className="flex items-center gap-1.5">
          {conditions.length > 1 && (
            <select
              value={rule?.match || 'ALL'}
              onChange={(e) =>
                rule && onChange({ ...rule, match: e.target.value === 'ANY' ? 'ANY' : 'ALL' })
              }
              className="bg-white border border-amber-300 rounded-lg px-2 py-0.5 text-[10px] font-bold text-amber-900"
            >
              <option value="ALL">Semua Syarat (AND)</option>
              <option value="ANY">Salah Satu (OR)</option>
            </select>
          )}
          <button
            type="button"
            onClick={addCondition}
            className="px-2 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
          >
            <Plus className="h-2.5 w-2.5" /> Syarat
          </button>
          <button
            type="button"
            onClick={() => {
              onChange(null)
              setExpanded(false)
            }}
            className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-600 text-[10px] font-bold cursor-pointer"
          >
            Hapus Rule
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        {conditions.map((cond, cIdx) => {
          const opMeta = OP_OPTIONS.find((o) => o.value === cond.op) ?? OP_OPTIONS[0]
          const fMeta = getFieldMeta(cond.field)
          return (
            <div
              key={cIdx}
              className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-lg border border-amber-200/80"
            >
              <select
                value={cond.field}
                onChange={(e) => {
                  const nextField = e.target.value
                  const nextMeta = getFieldMeta(nextField)
                  updateCondition(cIdx, {
                    field: nextField,
                    op: nextMeta.kind === 'boolean' ? 'is_true' : 'eq',
                    value: nextMeta.suggestedValues?.[0] ?? '',
                  })
                }}
                className="sm:col-span-5 bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
              >
                {siblingFields.length > 0 && (
                  <optgroup label="Field di Segmen Ini">
                    {siblingFields.map((sf) => (
                      <option key={sf.key} value={`field.${sf.key}`}>
                        [Field] {sf.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                {segmentMode === 'facility_list' && (
                  <optgroup label="Data Fasilitas (m_facility_unit)">
                    {DB_RULE_PRESETS.filter((p) => p.group === 'unit').map((p) => (
                      <option key={p.field} value={p.field}>
                        [Unit] {p.label}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Data Mitra (m_dealer)">
                  {DB_RULE_PRESETS.filter((p) => p.group === 'dealer').map((p) => (
                    <option key={p.field} value={p.field}>
                      [Mitra] {p.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Data Petugas (hr_employees)">
                  {DB_RULE_PRESETS.filter((p) => p.group === 'user').map((p) => (
                    <option key={p.field} value={p.field}>
                      [User] {p.label}
                    </option>
                  ))}
                </optgroup>
              </select>

              <select
                value={cond.op}
                onChange={(e) =>
                  updateCondition(cIdx, { op: e.target.value as VisibilityOperator })
                }
                className="sm:col-span-3 bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
              >
                {OP_OPTIONS.map((op) => (
                  <option key={op.value} value={op.value}>
                    {op.label}
                  </option>
                ))}
              </select>

              <div className="sm:col-span-3">
                {opMeta.needsValue ? (
                  fMeta.suggestedValues && fMeta.suggestedValues.length > 0 ? (
                    <select
                      value={String(cond.value ?? '')}
                      onChange={(e) => updateCondition(cIdx, { value: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-[11px] font-semibold"
                    >
                      <option value="">-- Pilih Nilai --</option>
                      {fMeta.suggestedValues.map((sv) => (
                        <option key={sv} value={sv}>
                          {sv}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={fMeta.kind === 'number' ? 'number' : 'text'}
                      value={String(cond.value ?? '')}
                      onChange={(e) => updateCondition(cIdx, { value: e.target.value })}
                      placeholder="Nilai syarat..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-[11px]"
                    />
                  )
                ) : (
                  <span className="text-[10px] text-slate-400 italic px-1">Otomatis</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeCondition(cIdx)}
                className="sm:col-span-1 p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer"
                title="Hapus syarat ini"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

interface PlaceholderChipBarProps {
  segmentMode: SegmentDisplayMode
  onInsert: (token: string) => void
}

export function PlaceholderChipBar({ segmentMode, onInsert }: PlaceholderChipBarProps) {
  const chips = PLACEHOLDER_CHIPS.filter((c) =>
    segmentMode === 'facility_list' ? true : c.group !== 'unit',
  )
  return (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-0.5 mr-0.5">
        <Sparkles className="h-2.5 w-2.5 text-indigo-500" /> Sisipkan Data DB:
      </span>
      {chips.map((chip) => (
        <button
          key={chip.token}
          type="button"
          onClick={() => onInsert(chip.token)}
          className="px-1.5 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[10px] font-mono cursor-pointer transition"
          title={`Klik untuk sisipkan ${chip.token}`}
        >
          +{chip.label}
        </button>
      ))}
    </div>
  )
}
