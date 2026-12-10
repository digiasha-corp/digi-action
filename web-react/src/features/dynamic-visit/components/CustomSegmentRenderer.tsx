import {
  Camera,
  Check,
  Crosshair,
  Info,
  Layers,
  Minus,
  Plus,
  RotateCw,
  Star,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type {
  FieldAccentColor,
  FieldColSpan,
  VisitSegment,
} from '@/features/dynamic-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'

interface CustomSegmentRendererProps {
  segment: VisitSegment
  values: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
}

function colSpanClass(span?: FieldColSpan): string {
  if (span === 'half') return 'sm:col-span-3'
  if (span === 'third') return 'sm:col-span-2'
  return 'sm:col-span-6'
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
}: CustomSegmentRendererProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null)
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({})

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

  async function handleTakePhoto(key: string) {
    setBusyKey(key)
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) setVal(key, res.previewUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuka kamera')
    } finally {
      setBusyKey(null)
    }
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

  return (
    <div className="bg-white p-4 rounded-2xl border border-indigo-200 shadow-sm space-y-3">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center space-x-2">
          <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Layers className="h-3 w-3" />
          </span>
          <h3 className="text-xs font-bold text-slate-800 uppercase">{segment.title}</h3>
        </div>
        <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
          CUSTOM
        </span>
      </div>

      {segment.description && (
        <p className="text-[11px] text-slate-500">{segment.description}</p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs">
        {segment.fields_schema.map((field) => {
          const val = values[field.key]
          const spanCls = colSpanClass(field.colSpan)
          const style = field.displayStyle || 'default'
          const accent = ACCENT_HEADER_CLASSES[field.accentColor || 'indigo']

          if (field.type === 'section_header') {
            return (
              <div
                key={field.key}
                className="sm:col-span-6 pt-1.5 border-t border-slate-100 first:border-t-0 first:pt-0"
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

          if (field.type === 'number' && style === 'stepper') {
            const num = Number(val || 0)
            return (
              <div key={field.key} className={spanCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <div className="flex items-center bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setVal(field.key, Math.max(0, num - 1))}
                    className="px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    type="number"
                    value={val === undefined || val === '' ? '' : num}
                    onChange={(e) => setVal(field.key, e.target.value)}
                    placeholder="0"
                    className="w-full bg-transparent text-center text-xs font-extrabold text-slate-900 outline-none py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setVal(field.key, num + 1)}
                    className="px-3 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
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
              <div key={field.key} className={spanCls}>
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
              <div key={field.key} className={spanCls}>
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
              <div key={field.key} className={spanCls}>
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
            const opts = field.options ?? []
            if (style === 'radio_cards') {
              return (
                <div key={field.key} className={spanCls}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {opts.map((opt) => {
                      const active = String(val ?? '') === opt
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setVal(field.key, opt)}
                          className={`p-2.5 rounded-xl border text-left text-[11px] font-bold flex items-center justify-between gap-1.5 transition cursor-pointer ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-800 shadow-2xs'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                          }`}
                        >
                          <span className="truncate">{opt}</span>
                          {active && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                        </button>
                      )
                    })}
                  </div>
                  {field.helperText && (
                    <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                  )}
                </div>
              )
            }

            if (style === 'segmented') {
              return (
                <div key={field.key} className={spanCls}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    {field.label} {field.required && <span className="text-red-500">*</span>}
                  </label>
                  <div className="flex flex-wrap p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
                    {opts.map((opt) => {
                      const active = String(val ?? '') === opt
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setVal(field.key, opt)}
                          className={`flex-1 min-w-[70px] py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                          }`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                  {field.helperText && (
                    <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                  )}
                </div>
              )
            }

            return (
              <div key={field.key} className={spanCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <select
                  value={String(val ?? '')}
                  onChange={(e) => setVal(field.key, e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800"
                >
                  <option value="">-- Pilih {field.label} --</option>
                  {opts.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                {field.helperText && (
                  <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>
                )}
              </div>
            )
          }

          if (field.type === 'multiselect') {
            const arr = Array.isArray(val) ? (val as string[]) : []
            return (
              <div key={field.key} className={spanCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(field.options ?? []).map((opt) => {
                    const active = arr.includes(opt)
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() =>
                          setVal(
                            field.key,
                            active ? arr.filter((x) => x !== opt) : [...arr, opt],
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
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
              <div key={field.key} className={spanCls}>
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

          if (field.type === 'photo') {
            const imgUrl = typeof val === 'string' ? val : ''
            return (
              <div key={field.key} className={spanCls}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                {!imgUrl ? (
                  <button
                    type="button"
                    disabled={busyKey === field.key}
                    onClick={() => handleTakePhoto(field.key)}
                    className="w-full border-2 border-dashed border-slate-300 rounded-xl p-3.5 text-center hover:bg-slate-50 cursor-pointer"
                  >
                    <Camera className="h-5 w-5 text-indigo-500 mx-auto mb-1" />
                    <span className="text-xs font-semibold text-slate-700 block">
                      {busyKey === field.key ? 'Membuka Kamera...' : `Ambil Foto ${field.label}`}
                    </span>
                  </button>
                ) : (
                  <div className="space-y-1.5">
                    <img
                      src={imgUrl}
                      alt={field.label}
                      className="w-full h-40 object-cover rounded-xl border border-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => handleTakePhoto(field.key)}
                      className="text-[11px] font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="h-3 w-3" /> Ambil Ulang
                    </button>
                  </div>
                )}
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

          return null
        })}
      </div>
    </div>
  )
}
