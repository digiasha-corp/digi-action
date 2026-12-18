import { Camera, Film, Plus, RotateCw, Trash2, Video } from 'lucide-react'
import { useState } from 'react'
import { captureMedia } from '@/lib/native'

interface CustomMediaFieldProps {
  kind: 'photo' | 'video' | 'media'
  label: string
  required: boolean
  helperText?: string
  allowMultiple?: boolean
  value: unknown
  onChange: (next: string | string[]) => void
}

function isVideoUrl(url: string, mimeHint?: string): boolean {
  if (mimeHint && mimeHint.startsWith('video/')) return true
  return /\.(mp4|webm|mov|m4v|3gp)(\?|$)/i.test(url)
}

export function CustomMediaField({
  kind,
  label,
  required,
  helperText,
  allowMultiple = false,
  value,
  onChange,
}: CustomMediaFieldProps) {
  const [busy, setBusy] = useState(false)
  const [mimeMap, setMimeMap] = useState<Record<string, string>>({})

  const items: string[] = Array.isArray(value)
    ? value.map((v) => String(v || '')).filter(Boolean)
    : typeof value === 'string' && value.trim() !== ''
      ? [value]
      : []

  const kindText =
    kind === 'photo' ? 'Foto' : kind === 'video' ? 'Video' : 'Foto / Video'

  const cleanActionLabel = (() => {
    const low = label.toLowerCase()
    if (kind === 'photo' && low.startsWith('foto')) return `Ambil ${label}`
    if (kind === 'video' && low.startsWith('video')) return `Rekam ${label}`
    return `${kind === 'video' ? 'Rekam' : 'Ambil'} ${kindText} ${label}`
  })()

  async function handlePick(useCameraDirect: boolean) {
    setBusy(true)
    try {
      const picked = await captureMedia({
        kind,
        multiple: allowMultiple && !useCameraDirect,
        facingMode: 'environment',
        useCameraCapture: useCameraDirect,
      })
      if (picked.length === 0) return

      setMimeMap((prev) => {
        const next = { ...prev }
        picked.forEach((p) => {
          next[p.previewUrl] = p.mimeType
        })
        return next
      })

      if (allowMultiple) {
        onChange([...items, ...picked.map((p) => p.previewUrl)])
      } else {
        onChange(picked[0].previewUrl)
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : `Gagal membuka ${kindText.toLowerCase()}`)
    } finally {
      setBusy(false)
    }
  }

  function handleRemove(idx: number) {
    if (allowMultiple) {
      onChange(items.filter((_, i) => i !== idx))
    } else {
      onChange('')
    }
  }

  const IconComp = kind === 'video' ? Video : kind === 'media' ? Film : Camera

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold text-slate-600">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        <div className="flex items-center gap-1">
          {kind !== 'photo' && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
              {kindText}
            </span>
          )}
          {allowMultiple && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
              Multi ({items.length})
            </span>
          )}
        </div>
      </div>

      {/* Preview untuk Single Mode */}
      {!allowMultiple && items.length > 0 && (
        <div className="space-y-1.5">
          {isVideoUrl(items[0], mimeMap[items[0]]) ? (
            <video
              src={items[0]}
              controls
              playsInline
              className="w-full max-h-52 rounded-xl border border-slate-300 bg-black"
            />
          ) : (
            <img
              src={items[0]}
              alt={label}
              className="w-full h-40 object-cover rounded-xl border border-slate-300 bg-white"
            />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePick(true)}
              className="text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg border border-indigo-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="h-3 w-3" /> Ambil Ulang
            </button>
            <button
              type="button"
              onClick={() => handleRemove(0)}
              className="text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg border border-rose-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="h-3 w-3" /> Hapus
            </button>
          </div>
        </div>
      )}

      {/* Preview Grid untuk Multiple Mode */}
      {allowMultiple && items.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {items.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="relative rounded-xl overflow-hidden border border-slate-200 bg-white group"
            >
              {isVideoUrl(url, mimeMap[url]) ? (
                <video
                  src={url}
                  controls
                  playsInline
                  className="w-full h-24 object-cover bg-black"
                />
              ) : (
                <img src={url} alt={`${label} ${idx + 1}`} className="w-full h-24 object-cover" />
              )}
              <button
                type="button"
                onClick={() => handleRemove(idx)}
                className="absolute top-1 right-1 p-1 rounded-lg bg-rose-600/90 hover:bg-rose-700 text-white shadow cursor-pointer"
                title="Hapus"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tombol Ambil / Tambah */}
      {(allowMultiple || items.length === 0) && (
        <div className={allowMultiple ? 'grid grid-cols-2 gap-2' : ''}>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePick(true)}
            className="w-full bg-white border-2 border-dashed border-slate-300 hover:border-indigo-400 hover:bg-indigo-50/30 rounded-xl p-3 text-center transition cursor-pointer"
          >
            <IconComp className="h-5 w-5 text-indigo-500 mx-auto mb-1" />
            <span className="text-[11px] font-semibold text-slate-700 block">
              {busy
                ? 'Membuka Kamera...'
                : allowMultiple
                  ? `Kamera (${kindText})`
                  : cleanActionLabel}
            </span>
          </button>

          {allowMultiple && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePick(false)}
              className="w-full bg-white border-2 border-dashed border-teal-300 hover:border-teal-500 hover:bg-teal-50/40 rounded-xl p-3 text-center transition cursor-pointer"
            >
              <Plus className="h-5 w-5 text-teal-600 mx-auto mb-1" />
              <span className="text-[11px] font-semibold text-teal-800 block">
                Pilih Banyak ({kindText})
              </span>
            </button>
          )}
        </div>
      )}

      {helperText && <p className="text-[10px] text-slate-400">{helperText}</p>}
    </div>
  )
}
