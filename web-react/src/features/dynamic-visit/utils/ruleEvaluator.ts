import type {
  DynamicFormContext,
  VisibilityCondition,
  VisibilityRule,
} from '@/features/dynamic-visit/types'

function resolvePath(ctx: DynamicFormContext, path: string): unknown {
  const parts = path.split('.').filter(Boolean)
  let cur: unknown = ctx
  for (const key of parts) {
    if (cur && typeof cur === 'object' && key in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[key]
    } else {
      return undefined
    }
  }
  return cur
}

function evaluateCondition(cond: VisibilityCondition, ctx: DynamicFormContext): boolean {
  const actual = resolvePath(ctx, cond.field)

  switch (cond.op) {
    case 'is_true':
      return actual === true || String(actual).toLowerCase() === 'true'
    case 'is_false':
      return actual === false || actual == null || String(actual).toLowerCase() === 'false'
    case 'not_empty': {
      if (Array.isArray(actual)) return actual.length > 0
      return actual !== null && actual !== undefined && String(actual).trim() !== ''
    }
    case 'eq': {
      if (typeof cond.value === 'boolean') {
        return Boolean(actual) === cond.value
      }
      return String(actual ?? '').trim().toLowerCase() === String(cond.value ?? '').trim().toLowerCase()
    }
    case 'neq': {
      return String(actual ?? '').trim().toLowerCase() !== String(cond.value ?? '').trim().toLowerCase()
    }
    case 'contains': {
      if (Array.isArray(actual)) {
        return actual.some(
          (item) => String(item).toLowerCase() === String(cond.value ?? '').trim().toLowerCase(),
        )
      }
      return String(actual ?? '')
        .toLowerCase()
        .includes(String(cond.value ?? '').trim().toLowerCase())
    }
    case 'gt': {
      const aNum = Number(actual ?? 0)
      const bNum = Number(cond.value ?? 0)
      return Number.isFinite(aNum) && Number.isFinite(bNum) && aNum > bNum
    }
    default:
      return true
  }
}

export function evaluateVisibilityRule(
  rule: VisibilityRule | null | undefined,
  ctx: DynamicFormContext,
): boolean {
  if (!rule || !Array.isArray(rule.conditions) || rule.conditions.length === 0) {
    return true
  }
  if (rule.match === 'ANY') {
    return rule.conditions.some((c) => evaluateCondition(c, ctx))
  }
  return rule.conditions.every((c) => evaluateCondition(c, ctx))
}

export const RULE_FIELD_PRESETS: {
  field: string
  label: string
  kind: 'boolean' | 'number' | 'text'
  suggestedValues?: string[]
}[] = [
  { field: 'dealer.is_new_mitra', label: 'Mitra = New Mitra (Onboarding)', kind: 'boolean' },
  { field: 'dealer.has_concern', label: 'Mitra Punya Concern / Prioritas', kind: 'boolean' },
  { field: 'dealer.live_units_count', label: 'Jumlah Unit Aktif Mitra', kind: 'number' },
  {
    field: 'form.lokasi',
    label: 'Lokasi Kunjungan',
    kind: 'text',
    suggestedValues: ['Showroom', 'Rumah Owner', 'Janjian Diluar'],
  },
  {
    field: 'form.bertemu',
    label: 'Bertemu Siapa',
    kind: 'text',
    suggestedValues: ['Owner', 'Pekerja', 'Penanggung Jawab', 'Tidak Bertemu'],
  },
]
