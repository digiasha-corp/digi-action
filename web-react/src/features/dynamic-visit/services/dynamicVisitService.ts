import type { AuthUser } from '@/features/auth/types'
import {
  CORE_SEGMENTS_FALLBACK,
  type CustomFieldDef,
  type FacilitySegmentConfig,
  type PositionSegmentConfig,
  type ResolvedPositionSegment,
  type SegmentDisplayMode,
  type VisibilityRule,
  type VisitSegment,
  type VisitSubmissionAnswerRecord,
  type VisitSubmissionRecord,
} from '@/features/dynamic-visit/types'
import { supabase } from '@/lib/supabase'

const MEDIA_BUCKET = import.meta.env.VITE_SUPABASE_MEDIA_BUCKET || 'digiasha-media'

export async function fetchVisitSegments(): Promise<{
  segments: VisitSegment[]
  tableReady: boolean
  sessionMissing?: boolean
}> {
  const { data: sessionData } = await supabase.auth.getSession()
  const hasSession = Boolean(sessionData?.session)

  const { data, error } = await supabase
    .from('visit_segments')
    .select('*')
    .order('segment_type', { ascending: true })
    .order('title', { ascending: true })

  if (error) {
    return { segments: CORE_SEGMENTS_FALLBACK, tableReady: false, sessionMissing: !hasSession }
  }

  const rows = (data ?? []).map((row): VisitSegment => {
    const rawSchema = row.fields_schema
    const isWrapped =
      rawSchema !== null &&
      typeof rawSchema === 'object' &&
      !Array.isArray(rawSchema) &&
      'fields' in rawSchema
    const fieldsSchema = Array.isArray(rawSchema)
      ? (rawSchema as CustomFieldDef[])
      : isWrapped && Array.isArray((rawSchema as { fields?: unknown }).fields)
        ? (rawSchema as { fields: CustomFieldDef[] }).fields
        : []
    const allowNoInfo = isWrapped
      ? Boolean((rawSchema as { allow_no_info?: unknown }).allow_no_info)
      : false
    const segmentMode: SegmentDisplayMode =
      isWrapped && (rawSchema as { segment_mode?: unknown }).segment_mode === 'facility_list'
        ? 'facility_list'
        : 'standard'
    const facilityConfig =
      isWrapped && (rawSchema as { facility_config?: unknown }).facility_config
        ? ((rawSchema as { facility_config: FacilitySegmentConfig }).facility_config)
        : null
    const waTemplate =
      isWrapped && typeof (rawSchema as { wa_template?: unknown }).wa_template === 'string'
        ? ((rawSchema as { wa_template: string }).wa_template)
        : ''

    return {
      segment_code: String(row.segment_code),
      title: String(row.title || row.segment_code),
      description: String(row.description || ''),
      segment_type: row.segment_type === 'CORE' ? 'CORE' : 'CUSTOM',
      icon_name: String(row.icon_name || 'Layers'),
      fields_schema: fieldsSchema,
      allow_no_info: allowNoInfo,
      segment_mode: segmentMode,
      facility_config: facilityConfig,
      wa_template: waTemplate,
      is_active: row.is_active !== false,
    }
  })

  return {
    segments: rows.length > 0 ? rows : CORE_SEGMENTS_FALLBACK,
    tableReady: true,
    sessionMissing: rows.length === 0 && !hasSession,
  }
}

export async function upsertVisitSegment(seg: VisitSegment): Promise<void> {
  const code = seg.segment_code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, '_')
  if (!code) throw new Error('Kode segmen wajib diisi!')
  if (!seg.title.trim()) throw new Error('Judul segmen wajib diisi!')

  const needsMetaWrapper =
    Boolean(seg.allow_no_info) ||
    seg.segment_mode === 'facility_list' ||
    Boolean(seg.facility_config) ||
    Boolean(seg.wa_template && seg.wa_template.trim() !== '')

  const serializedSchema = needsMetaWrapper
    ? {
        allow_no_info: Boolean(seg.allow_no_info),
        segment_mode: seg.segment_mode || 'standard',
        facility_config: seg.facility_config ?? null,
        wa_template: seg.wa_template?.trim() || '',
        fields: seg.fields_schema,
      }
    : seg.fields_schema

  const { error } = await supabase.from('visit_segments').upsert(
    {
      segment_code: code,
      title: seg.title.trim(),
      description: seg.description.trim(),
      segment_type: seg.segment_type,
      icon_name: seg.icon_name || 'Layers',
      fields_schema: serializedSchema,
      is_active: seg.is_active,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'segment_code' },
  )
  if (error) throw new Error(error.message)
}

export async function deleteCustomVisitSegment(segmentCode: string): Promise<void> {
  const { error } = await supabase
    .from('visit_segments')
    .delete()
    .eq('segment_code', segmentCode)
    .eq('segment_type', 'CUSTOM')
  if (error) throw new Error(error.message)
}

export async function fetchPositionSegmentConfigs(
  positionId: string,
): Promise<PositionSegmentConfig[]> {
  if (!positionId) return []
  const { data, error } = await supabase
    .from('visit_position_segments')
    .select('*')
    .eq('position_id', positionId)
    .order('sort_order', { ascending: true })

  if (error || !Array.isArray(data)) return []

  return data.map((row) => ({
    id: String(row.id),
    position_id: String(row.position_id),
    segment_code: String(row.segment_code),
    sort_order: Number(row.sort_order || 1),
    is_required: row.is_required !== false,
    visibility_rule: (row.visibility_rule as VisibilityRule | null) ?? null,
  }))
}

export async function savePositionSegmentConfigs(
  positionId: string,
  configs: PositionSegmentConfig[],
): Promise<void> {
  if (!positionId) throw new Error('Jabatan belum dipilih.')

  const { error: delErr } = await supabase
    .from('visit_position_segments')
    .delete()
    .eq('position_id', positionId)
  if (delErr) throw new Error(delErr.message)

  if (configs.length === 0) return

  const now = new Date().toISOString()
  const rows = configs.map((c, idx) => ({
    position_id: positionId,
    segment_code: c.segment_code,
    sort_order: idx + 1,
    is_required: c.is_required,
    visibility_rule:
      c.visibility_rule && c.visibility_rule.conditions.length > 0 ? c.visibility_rule : null,
    created_at: now,
    updated_at: now,
  }))

  const { error: insErr } = await supabase.from('visit_position_segments').insert(rows)
  if (insErr) throw new Error(insErr.message)
}

export async function fetchResolvedSegmentsForPosition(
  positionId: string | null,
): Promise<{ items: ResolvedPositionSegment[]; isConfigured: boolean; tableReady: boolean }> {
  const { segments, tableReady } = await fetchVisitSegments()
  const segMap = new Map(segments.filter((s) => s.is_active).map((s) => [s.segment_code, s]))

  if (!tableReady || !positionId) {
    return { items: [], isConfigured: false, tableReady }
  }

  const configs = await fetchPositionSegmentConfigs(positionId)
  const resolved: ResolvedPositionSegment[] = []
  for (const cfg of configs) {
    const seg = segMap.get(cfg.segment_code)
    if (seg) {
      resolved.push({ ...cfg, segment: seg })
    }
  }

  return {
    items: resolved.sort((a, b) => a.sort_order - b.sort_order),
    isConfigured: resolved.length > 0,
    tableReady,
  }
}

export async function uploadDynamicVisitPhoto(
  previewUrlOrDataUrl: string,
  prefix: string,
): Promise<string> {
  const res = await fetch(previewUrlOrDataUrl)
  const blob = await res.blob()
  const mime = blob.type || 'image/jpeg'
  const ext = mime.includes('mp4')
    ? 'mp4'
    : mime.includes('webm')
      ? 'webm'
      : mime.includes('quicktime')
        ? 'mov'
        : mime.includes('png')
          ? 'png'
          : 'jpg'
  const safe = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'DYN'
  const path = `dynamic_visits/${safe}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, {
    contentType: mime,
    upsert: true,
  })
  if (error) throw new Error(`Gagal upload media (${prefix}): ${error.message}`)
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

function isLocalMediaUrl(val: unknown): val is string {
  return (
    typeof val === 'string' &&
    (val.startsWith('blob:') || val.startsWith('data:image') || val.startsWith('data:video'))
  )
}

export interface SubmitDynamicVisitInput {
  user: AuthUser
  dealerId: string | null
  dealerName: string | null
  lokasi: string | null
  bertemu: string | null
  lat: number | null
  lng: number | null
  selfieDataUrl: string | null
  segmentAnswers: {
    segment_code: string
    segment_title: string
    payload: Record<string, unknown>
    wa_block?: string
  }[]
}

export async function submitDynamicVisit(
  input: SubmitDynamicVisitInput,
): Promise<{ visitCode: string; waText: string }> {
  const visitCode = `DVST-${Date.now()}-${Math.floor(Math.random() * 1000)}`

  let selfieUrl: string | null = null
  if (input.selfieDataUrl) {
    selfieUrl = await uploadDynamicVisitPhoto(input.selfieDataUrl, `SELFIE-${input.user.nip || 'PIC'}`)
  }

  // Upload foto/video di dalam custom segment payloads (single, multiple array, dan nested array units)
  const processedAnswers: SubmitDynamicVisitInput['segmentAnswers'] = []
  for (const ans of input.segmentAnswers) {
    const cloned: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(ans.payload)) {
      if (isLocalMediaUrl(v)) {
        cloned[k] = await uploadDynamicVisitPhoto(v, `${ans.segment_code}-${k}`)
      } else if (Array.isArray(v)) {
        const nextArr: unknown[] = []
        for (let i = 0; i < v.length; i++) {
          const item = v[i]
          if (isLocalMediaUrl(item)) {
            nextArr.push(await uploadDynamicVisitPhoto(item, `${ans.segment_code}-${k}-${i}`))
          } else if (item && typeof item === 'object' && !Array.isArray(item)) {
            const itemObj: Record<string, unknown> = {}
            for (const [ik, iv] of Object.entries(item as Record<string, unknown>)) {
              if (isLocalMediaUrl(iv)) {
                itemObj[ik] = await uploadDynamicVisitPhoto(iv, `${ans.segment_code}-${i}-${ik}`)
              } else if (Array.isArray(iv)) {
                const subArr: unknown[] = []
                for (let j = 0; j < iv.length; j++) {
                  subArr.push(
                    isLocalMediaUrl(iv[j])
                      ? await uploadDynamicVisitPhoto(iv[j], `${ans.segment_code}-${i}-${ik}-${j}`)
                      : iv[j],
                  )
                }
                itemObj[ik] = subArr
              } else {
                itemObj[ik] = iv
              }
            }
            nextArr.push(itemObj)
          } else {
            nextArr.push(item)
          }
        }
        cloned[k] = nextArr
      } else {
        cloned[k] = v
      }
    }
    processedAnswers.push({ ...ans, payload: cloned })
  }

  const { data: created, error: subErr } = await supabase
    .from('visit_submissions')
    .insert([
      {
        visit_code: visitCode,
        employee_id: input.user.id,
        nip: input.user.nip || '-',
        employee_name: input.user.nama,
        position_id: input.user.role_id || null,
        position_name: input.user.jabatan || input.user.role || null,
        dealer_id: input.dealerId,
        dealer_name: input.dealerName,
        lokasi: input.lokasi,
        bertemu: input.bertemu,
        lat: input.lat,
        lng: input.lng,
        selfie_url: selfieUrl,
      },
    ])
    .select('id')
    .single()

  if (subErr || !created?.id) {
    throw new Error(subErr?.message || 'Gagal menyimpan header kunjungan dinamis.')
  }

  if (processedAnswers.length > 0) {
    const answerRows = processedAnswers.map((a) => ({
      submission_id: created.id,
      segment_code: a.segment_code,
      segment_title: a.segment_title,
      payload: a.payload,
    }))
    const { error: ansErr } = await supabase.from('visit_submission_answers').insert(answerRows)
    if (ansErr) throw new Error(ansErr.message)
  }

  // Susun Rekap WhatsApp otomatis dari seluruh segmen aktif yang terisi
  let waText = `*LAPORAN KUNJUNGAN (${input.user.jabatan || 'DINAMIS'})*\n------------------------------------\n`
  waText += `*Kode:* ${visitCode}\n`
  waText += `*PIC:* ${input.user.nama} (${input.user.nip || '-'})\n`
  if (input.dealerName) waText += `*Mitra:* ${input.dealerName}\n`
  if (input.lokasi) waText += `*Lokasi:* ${input.lokasi}\n`
  if (input.bertemu) waText += `*Bertemu:* ${input.bertemu}\n`
  if (selfieUrl) waText += `*Selfie:* ${selfieUrl}\n`
  if (input.lat && input.lng) {
    waText += `*GPS:* https://maps.google.com/?q=${input.lat.toFixed(5)},${input.lng.toFixed(5)}\n`
  }

  for (const ans of processedAnswers) {
    if (ans.segment_code === 'IDENTITAS_KUNJUNGAN' || ans.segment_code === 'BUKTI_LAPANGAN') continue

    // Jika segmen memiliki Format Laporan WA kustom (dari Form Builder), gabungkan langsung
    if (ans.wa_block && ans.wa_block.trim() !== '') {
      waText += `\n${ans.wa_block.trim()}\n`
      continue
    }

    const entries = Object.entries(ans.payload).filter(
      ([k, v]) => !k.startsWith('_') && v !== null && v !== undefined && String(v).trim() !== '',
    )
    if (entries.length === 0) continue
    waText += `\n*${ans.segment_title.toUpperCase()}:*\n`
    for (const [k, v] of entries) {
      if (k === 'units' && Array.isArray(v)) {
        for (const u of v) {
          if (u && typeof u === 'object') {
            const uObj = u as Record<string, unknown>
            const nopol = String(uObj.nopol || '-')
            const unitName = String(uObj.unit || '')
            waText += `• *${nopol}*${unitName ? ` (${unitName})` : ''}\n`
            for (const [uk, uv] of Object.entries(uObj)) {
              if (
                uk.startsWith('_') ||
                ['no_fasilitas', 'nopol', 'unit', 'contract_status', 'overdue_days'].includes(uk) ||
                uv === null ||
                uv === undefined ||
                String(uv).trim() === ''
              ) {
                continue
              }
              const uvStr = Array.isArray(uv)
                ? uv.join(', ')
                : typeof uv === 'object' && typeof (uv as { summary?: unknown }).summary === 'string'
                  ? String((uv as { summary: string }).summary)
                  : typeof uv === 'object'
                    ? JSON.stringify(uv)
                    : String(uv)
              waText += `  - ${uk}: ${uvStr}\n`
            }
          }
        }
        continue
      }
      const displayVal = Array.isArray(v)
        ? v.join(', ')
        : typeof v === 'object' && typeof (v as { summary?: unknown }).summary === 'string'
          ? String((v as { summary: string }).summary)
          : typeof v === 'object'
            ? JSON.stringify(v)
            : String(v)
      waText += `• ${k}: ${displayVal}\n`
    }
  }

  return { visitCode, waText }
}

export async function fetchDynamicVisitSubmissions(): Promise<VisitSubmissionRecord[]> {
  const { data, error } = await supabase
    .from('visit_submissions')
    .select('*, visit_submission_answers(*)')
    .order('submitted_at', { ascending: false })
    .limit(100)

  if (error || !Array.isArray(data)) return []

  return data.map((row) => ({
    id: String(row.id),
    visit_code: String(row.visit_code || ''),
    employee_id: (row.employee_id as string | null) ?? null,
    nip: String(row.nip || '-'),
    employee_name: (row.employee_name as string | null) ?? null,
    position_id: (row.position_id as string | null) ?? null,
    position_name: (row.position_name as string | null) ?? null,
    dealer_id: (row.dealer_id as string | null) ?? null,
    dealer_name: (row.dealer_name as string | null) ?? null,
    lokasi: (row.lokasi as string | null) ?? null,
    bertemu: (row.bertemu as string | null) ?? null,
    lat: row.lat != null ? Number(row.lat) : null,
    lng: row.lng != null ? Number(row.lng) : null,
    selfie_url: (row.selfie_url as string | null) ?? null,
    submitted_at: String(row.submitted_at || row.created_at || ''),
    answers: Array.isArray(row.visit_submission_answers)
      ? (row.visit_submission_answers as VisitSubmissionAnswerRecord[])
      : [],
  }))
}
