import { MessageCircle, Sparkles, Wand2 } from 'lucide-react'
import type { CustomFieldDef, SegmentDisplayMode } from '@/features/dynamic-visit/types'
import {
  buildFieldEvalContext,
  PLACEHOLDER_CHIPS,
  PREVIEW_SAMPLE_FACILITIES,
  resolvePlaceholders,
} from '@/features/dynamic-visit/utils/fieldContextEngine'

interface WaTemplateEditorBoxProps {
  title: string
  segmentMode: SegmentDisplayMode
  fields: CustomFieldDef[]
  value: string
  onChange: (next: string) => void
}

export function WaTemplateEditorBox({
  title,
  segmentMode,
  fields,
  value,
  onChange,
}: WaTemplateEditorBoxProps) {
  const usableFields = fields.filter(
    (f) =>
      f.label.trim() !== '' &&
      f.type !== 'section_header' &&
      f.type !== 'info_box' &&
      f.type !== 'master_info',
  )

  const dbChips = PLACEHOLDER_CHIPS.filter((c) =>
    segmentMode === 'facility_list' ? true : c.group !== 'unit',
  )

  function formatFieldLine(f: CustomFieldDef, prefix: string): string {
    const hasRule = Boolean(f.visibilityRule && f.visibilityRule.conditions.length > 0)
    const line = `${prefix}${f.label.trim()}: {{field.${f.key}}}`
    if (hasRule || !f.required) {
      return `{{#if field.${f.key}}}\n${line}\n{{/if}}`
    }
    return line
  }

  function handleAutoGenerate() {
    if (segmentMode === 'facility_list') {
      const lines = [
        `• *{{unit.nopol}}* ({{unit.unit}})`,
        `{{#if unit.overdue_days > 0}}\n  ⚠️ Overdue {{unit.overdue_days}} Hari\n{{/if}}`,
        ...usableFields.map((f) => formatFieldLine(f, '  - ')),
      ]
      onChange(lines.join('\n'))
    } else {
      const lines = [
        `*${(title || 'SEGMEN').trim().toUpperCase()}:*`,
        ...usableFields.map((f) => formatFieldLine(f, '• ')),
      ]
      onChange(lines.join('\n'))
    }
  }

  function handleInsertIfSnippet() {
    const firstField = usableFields[0]
    const snippet = firstField
      ? firstField.options && firstField.options.length > 0
        ? `{{#if field.${firstField.key} == "${firstField.options[0]}"}}\n  - Teks jika ${firstField.options[0]}\n{{else}}\n  - Teks alternatif\n{{/if}}`
        : `{{#if field.${firstField.key}}}\n  - ${firstField.label.trim()}: {{field.${firstField.key}}}\n{{/if}}`
      : `{{#if unit.overdue_days > 0}}\n  - Overdue {{unit.overdue_days}} hari\n{{/if}}`
    onChange(`${value}${value && !value.endsWith('\n') ? '\n' : ''}${snippet}`)
  }

  function insertToken(token: string) {
    onChange(`${value}${value && !value.endsWith(' ') && !value.endsWith('\n') ? ' ' : ''}${token}`)
  }

  // Live preview sample rendering
  const sampleValues: Record<string, unknown> = {}
  usableFields.forEach((f) => {
    if (f.type === 'gps_check') {
      sampleValues[f.key] = { summary: 'ONLINE • Baterai 88% • Jarak 24 m • NORMAL' }
    } else if (f.type === 'number') {
      sampleValues[f.key] = 12
    } else if (f.type === 'checkbox') {
      sampleValues[f.key] = true
    } else if (f.options && f.options.length > 0) {
      sampleValues[f.key] = f.options[0]
    } else {
      sampleValues[f.key] = `[Contoh ${f.label.trim()}]`
    }
  })

  const previewCtx = buildFieldEvalContext({
    values: sampleValues,
    unit: segmentMode === 'facility_list' ? PREVIEW_SAMPLE_FACILITIES[0] : null,
  })
  const renderedPreview = value.trim() ? resolvePlaceholders(value, previewCtx) : ''

  return (
    <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" />
          <div>
            <p className="font-bold text-emerald-950 text-xs leading-tight">
              Format Laporan WhatsApp Segmen Ini (Opsional)
            </p>
            <p className="text-[10px] text-emerald-800/80">
              {segmentMode === 'facility_list'
                ? 'Template ini akan diulang otomatis untuk setiap unit fasilitas yang diperiksa, lalu digabung ke laporan WA utama.'
                : 'Template ini akan otomatis digabungkan ke teks Laporan WA sesuai urutan segmen yang aktif.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInsertIfSnippet}
            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
            title="Sisipkan blok logika IF / ELSE"
          >
            + Logika IF
          </button>
          <button
            type="button"
            onClick={handleAutoGenerate}
            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Wand2 className="h-3 w-3" /> Buat Template Otomatis
          </button>
        </div>
      </div>

      <textarea
        rows={4}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={
          segmentMode === 'facility_list'
            ? 'Contoh:\n• *{{unit.nopol}}* ({{unit.unit}})\n  - Terlihat: {{field.apa_unit_terlihat}}\n  - GPS: {{field.cek_gps}}'
            : 'Kosongkan jika ingin memakai format daftar otomatis, atau ketik format WA dengan *tebal*, _miring_, dan {{placeholder}}...'
        }
        className="w-full bg-white border border-emerald-300 rounded-xl p-2.5 font-mono text-[11px] text-slate-800 outline-none focus:border-emerald-600"
      />

      {/* Clickable Placeholder Chips */}
      <div className="space-y-1.5">
        {usableFields.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[10px] font-bold text-emerald-900 flex items-center gap-0.5 mr-0.5">
              <Sparkles className="h-2.5 w-2.5" /> Field Segmen:
            </span>
            {usableFields.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => insertToken(`{{field.${f.key}}}`)}
                className="px-1.5 py-0.5 rounded-md bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-mono cursor-pointer transition"
                title={`Sisipkan {{field.${f.key}}}`}
              >
                +{f.label.trim()}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1">
          <span className="text-[10px] font-bold text-slate-600 mr-0.5">Data DB:</span>
          {dbChips.map((chip) => (
            <button
              key={chip.token}
              type="button"
              onClick={() => insertToken(chip.token)}
              className="px-1.5 py-0.5 rounded-md bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono cursor-pointer transition"
              title={`Sisipkan ${chip.token}`}
            >
              +{chip.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-2.5 py-1.5 text-[10px] text-amber-900 leading-relaxed">
        <strong>Mendukung Logika IF:</strong>{' '}
        <code className="bg-white px-1 rounded border border-amber-200">
          {'{{#if field.xxx}}...{{/if}}'}
        </code>{' '}
        (tampil jika terisi) atau{' '}
        <code className="bg-white px-1 rounded border border-amber-200">
          {'{{#if field.xxx == "Terlihat"}}...{{else}}...{{/if}}'}
        </code>{' '}
        (juga bisa <code className="bg-white px-1 rounded border border-amber-200">!=</code>,{' '}
        <code className="bg-white px-1 rounded border border-amber-200">&gt;</code>,{' '}
        <code className="bg-white px-1 rounded border border-amber-200">&lt;</code>).
      </div>

      {renderedPreview && (
        <div className="bg-white/90 border border-emerald-200 rounded-xl p-2.5 space-y-1">
          <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-700 block">
            Contoh Hasil Teks WhatsApp:
          </span>
          <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
            {renderedPreview}
          </pre>
        </div>
      )}
    </div>
  )
}
