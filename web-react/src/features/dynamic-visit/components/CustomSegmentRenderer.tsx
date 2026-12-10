import { Camera, Crosshair, Layers, RotateCw } from 'lucide-react'
import { useState } from 'react'
import type { VisitSegment } from '@/features/dynamic-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'

interface CustomSegmentRendererProps {
  segment: VisitSegment
  values: Record<string, unknown>
  onChange: (next: Record<string, unknown>) => void
}

export function CustomSegmentRenderer({
  segment,
  values,
  onChange,
}: CustomSegmentRendererProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null)

  function setVal(key: string, val: unknown) {
    onChange({ ...values, [key]: val })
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

      <div className="space-y-3 text-xs">
        {segment.fields_schema.map((field) => {
          const val = values[field.key]

          if (field.type === 'text' || field.type === 'number' || field.type === 'date') {
            return (
              <div key={field.key}>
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
              </div>
            )
          }

          if (field.type === 'textarea') {
            return (
              <div key={field.key}>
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
              </div>
            )
          }

          if (field.type === 'select') {
            return (
              <div key={field.key}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                <select
                  value={String(val ?? '')}
                  onChange={(e) => setVal(field.key, e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800"
                >
                  <option value="">-- Pilih {field.label} --</option>
                  {(field.options ?? []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            )
          }

          if (field.type === 'multiselect') {
            const arr = Array.isArray(val) ? (val as string[]) : []
            return (
              <div key={field.key}>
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
              </div>
            )
          }

          if (field.type === 'checkbox') {
            return (
              <label
                key={field.key}
                className="flex items-center gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={Boolean(val)}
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
              <div key={field.key}>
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
                className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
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
