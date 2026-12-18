import type { AuthUser } from '@/features/auth/types'
import type {
  FacilitySegmentConfig,
  VisibilityCondition,
  VisibilityRule,
} from '@/features/dynamic-visit/types'
import {
  hasValidImei,
  isDealerNewMitra,
  isUnitNearJTO,
} from '@/features/fac-visit/services/facMasterService'
import type { ComputedDealerPriority, FacilityUnitItem } from '@/features/fac-visit/types'

export interface FieldEvaluationContext {
  field: Record<string, unknown>
  dealer: {
    dealer_name: string
    cabang: string
    area_cover: string
    productivity: string
    urgency_level: string
    is_new_mitra: boolean
    live_units_count: number
    has_concern: boolean
    aging_visit: number
  }
  unit: {
    nopol: string
    unit: string
    no_fasilitas: string
    contract_status: string
    overdue_days: number
    is_overdue: boolean
    is_h3_jto: boolean
    has_gps: boolean
    gps_status: string
    imei_gps: string
  }
  user: {
    nama: string
    jabatan: string
    cabang: string
    nip: string
  }
}

export interface DbRulePreset {
  group: 'unit' | 'dealer' | 'user'
  field: string
  label: string
  kind: 'boolean' | 'number' | 'text'
  suggestedValues?: string[]
}

export const DB_RULE_PRESETS: DbRulePreset[] = [
  // Unit / Fasilitas (m_facility_unit)
  { group: 'unit', field: 'unit.is_overdue', label: 'Unit Sedang Overdue (OVD > 0)', kind: 'boolean' },
  { group: 'unit', field: 'unit.overdue_days', label: 'Jumlah Hari Overdue (OVD)', kind: 'number' },
  { group: 'unit', field: 'unit.is_h3_jto', label: 'Unit Mendekati Jatuh Tempo (H-3 JTO)', kind: 'boolean' },
  { group: 'unit', field: 'unit.has_gps', label: 'Unit Terpasang IMEI GPS', kind: 'boolean' },
  {
    group: 'unit',
    field: 'unit.contract_status',
    label: 'Status Kontrak Unit',
    kind: 'text',
    suggestedValues: ['LIVE', 'EXTEND', 'EXPIRED', 'ON PROCESS'],
  },
  {
    group: 'unit',
    field: 'unit.gps_status',
    label: 'Status GPS Unit',
    kind: 'text',
    suggestedValues: ['ONLINE', 'OFFLINE', 'IDLE'],
  },
  // Mitra / Dealer (m_dealer)
  { group: 'dealer', field: 'dealer.is_new_mitra', label: 'Mitra Baru (New Mitra)', kind: 'boolean' },
  { group: 'dealer', field: 'dealer.has_concern', label: 'Mitra Punya Concern / Instruksi SPV', kind: 'boolean' },
  { group: 'dealer', field: 'dealer.live_units_count', label: 'Jumlah Unit Aktif Mitra', kind: 'number' },
  { group: 'dealer', field: 'dealer.aging_visit', label: 'Aging Hari Sejak Visit Terakhir', kind: 'number' },
  {
    group: 'dealer',
    field: 'dealer.urgency_level',
    label: 'Level Urgensi Priority Mitra',
    kind: 'text',
    suggestedValues: ['Sangat Penting', 'Penting', 'Normal'],
  },
  { group: 'dealer', field: 'dealer.cabang', label: 'Cabang Mitra', kind: 'text' },
  { group: 'dealer', field: 'dealer.area_cover', label: 'Cover Area Mitra', kind: 'text' },
  { group: 'dealer', field: 'dealer.productivity', label: 'Status Produktivitas Mitra', kind: 'text' },
  // Petugas (hr_employees)
  { group: 'user', field: 'user.cabang', label: 'Cabang / Unit Kerja Petugas', kind: 'text' },
  { group: 'user', field: 'user.jabatan', label: 'Jabatan Petugas', kind: 'text' },
]

export const PLACEHOLDER_CHIPS: { token: string; label: string; group: 'unit' | 'dealer' | 'user' }[] = [
  { token: '{{unit.nopol}}', label: 'Nopol Unit', group: 'unit' },
  { token: '{{unit.unit}}', label: 'Nama Unit', group: 'unit' },
  { token: '{{unit.no_fasilitas}}', label: 'No. Fasilitas', group: 'unit' },
  { token: '{{unit.overdue_days}}', label: 'Hari OVD', group: 'unit' },
  { token: '{{unit.contract_status}}', label: 'Status Kontrak', group: 'unit' },
  { token: '{{dealer.dealer_name}}', label: 'Nama Mitra', group: 'dealer' },
  { token: '{{dealer.cabang}}', label: 'Cabang Mitra', group: 'dealer' },
  { token: '{{dealer.live_units_count}}', label: 'Jml Unit Aktif', group: 'dealer' },
  { token: '{{dealer.aging_visit}}', label: 'Aging Visit', group: 'dealer' },
  { token: '{{user.nama}}', label: 'Nama Petugas', group: 'user' },
]

export function buildFieldEvalContext(params: {
  values: Record<string, unknown>
  dealer?: ComputedDealerPriority | null
  unit?: FacilityUnitItem | null
  user?: AuthUser | null
}): FieldEvaluationContext {
  const { values, dealer, unit, user } = params
  const liveCount = dealer
    ? dealer.units.filter((u) => String(u.contract_status || '').toUpperCase().includes('LIVE')).length
    : 0
  const ovdDays = Number(unit?.overdue_days || 0)

  return {
    field: values,
    dealer: {
      dealer_name: dealer?.dealer_name || '-',
      cabang: dealer?.cabang || '-',
      area_cover: dealer?.area_cover || '-',
      productivity: dealer?.productivity || '-',
      urgency_level: dealer?.level || 'Normal',
      is_new_mitra: dealer ? isDealerNewMitra(dealer) : false,
      live_units_count: liveCount,
      has_concern: Boolean(dealer?.dealer_concern),
      aging_visit: Number(dealer?.aging_visit_mitra || 0),
    },
    unit: {
      nopol: unit?.nopol || '-',
      unit: unit?.unit || '-',
      no_fasilitas: unit?.no_fasilitas || '-',
      contract_status: String(unit?.contract_status || '-'),
      overdue_days: ovdDays,
      is_overdue: ovdDays > 0,
      is_h3_jto: unit ? ovdDays <= 0 && isUnitNearJTO(unit) : false,
      has_gps: unit ? hasValidImei(unit.imei_gps) : false,
      gps_status: String(unit?.gps_status || '-'),
      imei_gps: String(unit?.imei_gps || '-'),
    },
    user: {
      nama: user?.nama || '-',
      jabatan: user?.jabatan || '-',
      cabang: user?.cabang || '-',
      nip: user?.nip || '-',
    },
  }
}

function resolveCtxPath(ctx: FieldEvaluationContext, path: string): unknown {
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

function evalSingleCond(cond: VisibilityCondition, ctx: FieldEvaluationContext): boolean {
  const actual = resolveCtxPath(ctx, cond.field)
  switch (cond.op) {
    case 'is_true':
      return actual === true || String(actual).toLowerCase() === 'true'
    case 'is_false':
      return actual === false || actual == null || String(actual).toLowerCase() === 'false'
    case 'not_empty':
      if (Array.isArray(actual)) return actual.length > 0
      return actual !== null && actual !== undefined && String(actual).trim() !== ''
    case 'eq':
      if (typeof cond.value === 'boolean') return Boolean(actual) === cond.value
      return String(actual ?? '').trim().toLowerCase() === String(cond.value ?? '').trim().toLowerCase()
    case 'neq':
      return String(actual ?? '').trim().toLowerCase() !== String(cond.value ?? '').trim().toLowerCase()
    case 'contains':
      if (Array.isArray(actual)) {
        return actual.some(
          (item) => String(item).toLowerCase() === String(cond.value ?? '').trim().toLowerCase(),
        )
      }
      return String(actual ?? '')
        .toLowerCase()
        .includes(String(cond.value ?? '').trim().toLowerCase())
    case 'gt': {
      const aNum = Number(actual ?? 0)
      const bNum = Number(cond.value ?? 0)
      return Number.isFinite(aNum) && Number.isFinite(bNum) && aNum > bNum
    }
    default:
      return true
  }
}

export function evaluateFieldRule(
  rule: VisibilityRule | null | undefined,
  ctx: FieldEvaluationContext,
): boolean {
  if (!rule || !Array.isArray(rule.conditions) || rule.conditions.length === 0) {
    return true
  }
  if (rule.match === 'ANY') {
    return rule.conditions.some((c) => evalSingleCond(c, ctx))
  }
  return rule.conditions.every((c) => evalSingleCond(c, ctx))
}

function isTruthyValue(val: unknown): boolean {
  if (val === null || val === undefined || val === false) return false
  if (typeof val === 'number') return val !== 0
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase()
    return s !== '' && s !== '-' && s !== 'false'
  }
  if (Array.isArray(val)) return val.length > 0
  if (typeof val === 'object') return Object.keys(val as Record<string, unknown>).length > 0
  return Boolean(val)
}

function evalTemplateIfExpr(exprRaw: string, ctx: FieldEvaluationContext): boolean {
  const expr = exprRaw.trim()
  // Support: path == "val" | path = "val" | path != "val" | path > num | path < num | path
  const cmpMatch = expr.match(
    /^([a-zA-Z0-9_.]+)\s*(==|!=|>=|<=|>|<|=)\s*(?:"([^"]*)"|'([^']*)'|(.+))$/,
  )
  if (cmpMatch) {
    const [, path, op, dqVal, sqVal, rawVal] = cmpMatch
    const actual = resolveCtxPath(ctx, path)
    const target = (dqVal ?? sqVal ?? rawVal ?? '').trim()
    if (op === '==' || op === '=') {
      return String(actual ?? '').trim().toLowerCase() === target.toLowerCase()
    }
    if (op === '!=') {
      return String(actual ?? '').trim().toLowerCase() !== target.toLowerCase()
    }
    const aNum = Number(actual ?? 0)
    const bNum = Number(target)
    if (!Number.isFinite(aNum) || !Number.isFinite(bNum)) return false
    if (op === '>') return aNum > bNum
    if (op === '<') return aNum < bNum
    if (op === '>=') return aNum >= bNum
    if (op === '<=') return aNum <= bNum
  }

  // Negation: !path
  if (expr.startsWith('!')) {
    return !isTruthyValue(resolveCtxPath(ctx, expr.slice(1).trim()))
  }

  return isTruthyValue(resolveCtxPath(ctx, expr))
}

function processTemplateIfBlocks(template: string, ctx: FieldEvaluationContext): string {
  // Evaluasi blok {{#if expr}}...{{else}}...{{/if}} dari terdalam ke terluar (mendukung nested IF)
  const innerBlockRegex = /\{\{#if\s+([^}]+)\}\}((?:(?!\{\{#if)[\s\S])*?)\{\{\/if\}\}/g
  let output = template
  let guard = 0

  while (output.includes('{{#if') && guard < 20) {
    guard++
    const next = output.replace(innerBlockRegex, (_match, expr: string, body: string) => {
      const parts = body.split(/\{\{\s*else\s*\}\}/)
      const truthyPart = parts[0] ?? ''
      const falsyPart = parts[1] ?? ''
      const chosen = evalTemplateIfExpr(expr, ctx) ? truthyPart : falsyPart
      // Hilangkan 1 newline pembuka/penutup ekstra agar baris kosong tidak menumpuk
      return chosen.replace(/^\r?\n/, '').replace(/\r?\n$/, '')
    })
    if (next === output) break
    output = next
  }

  // Rapikan baris kosong berlebih (>= 3 newline berturut-turut jadi 2)
  return output.replace(/\n{3,}/g, '\n\n')
}

export function resolvePlaceholders(text: string | undefined, ctx: FieldEvaluationContext): string {
  if (!text || !text.includes('{{')) return text || ''
  const afterIf = text.includes('{{#if') ? processTemplateIfBlocks(text, ctx) : text
  return afterIf.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, path: string) => {
    const val = resolveCtxPath(ctx, path)
    if (val === undefined || val === null || val === '') return '-'
    if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak'
    if (Array.isArray(val)) return val.length > 0 ? val.join(', ') : '-'
    if (typeof val === 'object') {
      const obj = val as Record<string, unknown>
      if (typeof obj.summary === 'string' && obj.summary.trim() !== '') return obj.summary
      return JSON.stringify(obj)
    }
    return String(val)
  })
}

function resolveRowOrCtxValue(
  token: string,
  row: Record<string, unknown>,
  ctx: FieldEvaluationContext,
): unknown {
  const t = token.trim()
  if (t.startsWith('row.')) {
    return row[t.slice(4)]
  }
  if (t.startsWith('field.') || t.startsWith('dealer.') || t.startsWith('unit.') || t.startsWith('user.')) {
    return resolveCtxPath(ctx, t)
  }
  return t
}

function evalSingleRowClause(
  clauseRaw: string,
  row: Record<string, unknown>,
  ctx: FieldEvaluationContext,
): boolean {
  const clause = clauseRaw.trim()
  if (!clause || clause.toLowerCase() === 'true' || clause.toLowerCase() === 'all') return true
  if (clause.toLowerCase() === 'false') return false

  // Support: row.xxx == "val" | row.xxx != field.yyy | row.xxx > 0 | row.xxx contains "abc"
  const cmpMatch = clause.match(
    /^([a-zA-Z0-9_.]+)\s*(==|!=|>=|<=|>|<|=|contains)\s*(?:"([^"]*)"|'([^']*)'|(.+))$/i,
  )
  if (cmpMatch) {
    const [, lhsPath, opRaw, dqVal, sqVal, rawVal] = cmpMatch
    const op = opRaw.toLowerCase()
    const actual = resolveRowOrCtxValue(lhsPath, row, ctx)
    const rhsRaw = dqVal ?? sqVal ?? rawVal ?? ''
    const isQuoted = dqVal !== undefined || sqVal !== undefined
    const targetVal = isQuoted
      ? rhsRaw
      : resolveRowOrCtxValue(rhsRaw, row, ctx)

    if (op === '==' || op === '=') {
      if (typeof actual === 'boolean') {
        const tStr = String(targetVal ?? '').trim().toLowerCase()
        if (tStr === 'true' || tStr === 'ya' || tStr === '1') return actual === true
        if (tStr === 'false' || tStr === 'tidak' || tStr === '0') return actual === false
      }
      return String(actual ?? '').trim().toLowerCase() === String(targetVal ?? '').trim().toLowerCase()
    }
    if (op === '!=') {
      return String(actual ?? '').trim().toLowerCase() !== String(targetVal ?? '').trim().toLowerCase()
    }
    if (op === 'contains') {
      return String(actual ?? '')
        .toLowerCase()
        .includes(String(targetVal ?? '').trim().toLowerCase())
    }
    const aNum = Number(actual ?? 0)
    const bNum = Number(targetVal ?? 0)
    if (!Number.isFinite(aNum) || !Number.isFinite(bNum)) return false
    if (op === '>') return aNum > bNum
    if (op === '<') return aNum < bNum
    if (op === '>=') return aNum >= bNum
    if (op === '<=') return aNum <= bNum
  }

  if (clause.startsWith('!')) {
    return !isTruthyValue(resolveRowOrCtxValue(clause.slice(1), row, ctx))
  }
  return isTruthyValue(resolveRowOrCtxValue(clause, row, ctx))
}

/**
 * Evaluasi formula filter baris dropdown (m_dealer / m_facility_unit).
 * Mendukung {{#if ...}}...{{else}}...{{/if}} + ekspresi row.* dengan && dan ||.
 */
export function evaluateRowFilterFormula(
  formula: string | undefined,
  row: Record<string, unknown>,
  ctx: FieldEvaluationContext,
): boolean {
  if (!formula || formula.trim() === '') return true
  const resolvedExpr = formula.includes('{{#if')
    ? processTemplateIfBlocks(formula, ctx).trim()
    : formula.trim()

  if (!resolvedExpr) return true
  if (resolvedExpr === '"-"' || resolvedExpr === "'-'" || resolvedExpr === '-') return false

  // Normalisasi kata kunci natural " and " -> " && " dan " or " -> " || "
  const normalized = resolvedExpr
    .replace(/\s+and\s+/gi, ' && ')
    .replace(/\s+or\s+/gi, ' || ')

  // Split OR (||) lalu AND (&&)
  const orGroups = normalized.split('||').map((s) => s.trim()).filter(Boolean)
  if (orGroups.length === 0) return true

  return orGroups.some((orPart) => {
    const andClauses = orPart.split('&&').map((s) => s.trim()).filter(Boolean)
    return andClauses.every((c) => evalSingleRowClause(c, row, ctx))
  })
}

/**
 * Evaluasi opsi dropdown manual dengan dukungan {{#if ...}}...{{else}}...{{/if}}.
 */
export function resolveManualOptionsWithIf(
  rawOptions: string[] | undefined,
  optionsFormula: string | undefined,
  ctx: FieldEvaluationContext,
): { value: string; label: string }[] {
  if (optionsFormula && optionsFormula.trim() !== '') {
    const resolved = resolvePlaceholders(optionsFormula, ctx)
    const items = resolved
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean)
    return Array.from(new Set(items)).map((o) => ({ value: o, label: o }))
  }
  return (rawOptions ?? [])
    .map((o) => o.trim())
    .filter(Boolean)
    .map((o) => ({ value: o, label: o }))
}

export function filterFacilitiesByConfig(
  units: FacilityUnitItem[],
  config?: FacilitySegmentConfig | null,
): FacilityUnitItem[] {
  const mode = config?.contractFilter || 'LIVE_EXPIRED_GPS'
  return units.filter((u) => {
    const st = String(u.contract_status || '').toUpperCase()
    const hasGps = hasValidImei(u.imei_gps)
    const ovd = Number(u.overdue_days || 0)

    let contractOk = true
    if (mode === 'LIVE') {
      contractOk = st.includes('LIVE') || st.includes('EXTEND')
    } else if (mode === 'LIVE_EXPIRED') {
      contractOk = st.includes('LIVE') || st.includes('EXTEND') || st.includes('EXPIRED')
    } else if (mode === 'LIVE_EXPIRED_GPS') {
      contractOk = st.includes('LIVE') || st.includes('EXTEND') || (st.includes('EXPIRED') && hasGps)
    } else if (mode === 'ON_PROCESS') {
      contractOk = st.includes('PROCESS')
    }

    if (!contractOk) return false
    if (config?.onlyOverdue && ovd <= 0) return false
    if (config?.onlyWithGps && !hasGps) return false
    if (config?.onlyNearJto && !(ovd <= 0 && isUnitNearJTO(u))) return false
    return true
  })
}

export const PREVIEW_SAMPLE_FACILITIES: FacilityUnitItem[] = [
  {
    no_fasilitas: 'DC-202605120001',
    dealer_name: 'AB Mobilindo (Contoh)',
    nopol: 'F1595PZ',
    unit: 'HONDA JAZZ GK5 1.5 RS CVT CKD (2017)',
    contract_status: 'LIVE',
    jto_date: null,
    overdue_days: 3,
    lifetime_days: 60,
    imei_gps: '353549092719001',
    gps_status: 'ONLINE',
    last_visit_date: null,
    aging_visit_unit: 5,
    aging_gps_maint: 0,
    priority_level: 'Sangat Penting',
    priority_score: 3,
    priority_reason: 'Overdue 3 Hari',
    unit_concern: null,
  },
  {
    no_fasilitas: 'DC-202610050002',
    dealer_name: 'AB Mobilindo (Contoh)',
    nopol: 'DD1853RO',
    unit: 'MITSUBISHI ECLIPSE CROSS 1.5L AT (2019)',
    contract_status: 'EXPIRED',
    jto_date: null,
    overdue_days: 0,
    lifetime_days: 90,
    imei_gps: '353549092719002',
    gps_status: 'OFFLINE',
    last_visit_date: null,
    aging_visit_unit: 10,
    aging_gps_maint: 0,
    priority_level: 'Penting',
    priority_score: 2,
    priority_reason: 'Expired dengan GPS',
    unit_concern: null,
  },
  {
    no_fasilitas: 'DC-202612030001',
    dealer_name: 'AB Mobilindo (Contoh)',
    nopol: 'DT8232GE',
    unit: 'TOYOTA HILUX 2.4G DOUBLE CABIN MT (2023)',
    contract_status: 'LIVE',
    jto_date: null,
    overdue_days: 0,
    lifetime_days: 20,
    imei_gps: '353549092719003',
    gps_status: 'ONLINE',
    last_visit_date: null,
    aging_visit_unit: 2,
    aging_gps_maint: 0,
    priority_level: 'Normal',
    priority_score: 0,
    priority_reason: '',
    unit_concern: null,
  },
]
