import { Camera, CheckCircle2, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useState } from 'react'
import { capturePhoto } from '@/lib/native'

interface GpsPhotoUploaderProps {
  label: string
  promptText: string
  readyText: string
  accent: 'amber' | 'emerald'
  value: string | null
  onChange: (dataUrl: string | null) => void
}

export function GpsPhotoUploader({
  label,
  promptText,
  readyText,
  accent,
  value,
  onChange,
}: GpsPhotoUploaderProps) {
  const [capturing, setCapturing] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [scale, setScale] = useState(1)

  async function handleCapture() {
    setCapturing(true)
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) onChange(res.previewUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuka kamera')
    } finally {
      setCapturing(false)
    }
  }

  const borderCls =
    accent === 'amber'
      ? 'border-amber-300 hover:bg-amber-50/40'
      : 'border-emerald-300 hover:bg-emerald-50/40'
  const iconCls = accent === 'amber' ? 'text-amber-500' : 'text-emerald-600'

  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
        {label} <span className="text-red-500">* (Kamera)</span>
      </label>

      {!value ? (
        <button
          type="button"
          disabled={capturing}
          onClick={handleCapture}
          className={`w-full border-2 border-dashed ${borderCls} rounded-2xl p-4 text-center cursor-pointer transition`}
        >
          {capturing ? (
            <Loader2 className={`h-6 w-6 mx-auto mb-1 animate-spin ${iconCls}`} />
          ) : (
            <Camera className={`h-6 w-6 mx-auto mb-1 ${iconCls}`} />
          )}
          <p className="text-xs text-slate-700 font-semibold">
            {capturing ? 'Membuka Kamera...' : promptText}
          </p>
        </button>
      ) : (
        <div className="mt-1 space-y-1.5">
          <div className="relative rounded-2xl overflow-hidden border border-slate-300 bg-slate-900 shadow-sm flex items-center justify-center group">
            <img
              src={value}
              alt={label}
              onClick={() => {
                setScale(1)
                setZoomOpen(true)
              }}
              className="w-full h-48 object-cover cursor-zoom-in"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onChange(null)
              }}
              title="Hapus Foto"
              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-rose-600/90 hover:bg-rose-700 text-white shadow-lg flex items-center justify-center transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1 pointer-events-none">
              <ZoomIn className="h-3 w-3 text-amber-400" />
              <span>Klik foto untuk zoom</span>
            </div>
          </div>
          <div className="flex items-center justify-between px-1">
            <span className="text-emerald-700 font-semibold text-[11px] flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {readyText}
            </span>
          </div>
        </div>
      )}

      {/* Zoomable Lightbox Modal */}
      {zoomOpen && value && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="p-3 bg-slate-900/90 text-white flex items-center justify-between border-b border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-xs font-bold truncate">{label}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(1, Number((s - 0.5).toFixed(1))))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="text-[11px] font-mono w-10 text-center">
                {Math.round(scale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(4, Number((s + 0.5).toFixed(1))))}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 ml-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div
            className="flex-1 overflow-auto flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={value}
              alt={label}
              style={{ transform: `scale(${scale})`, transformOrigin: 'center center' }}
              className="max-w-full max-h-full rounded-xl transition-transform"
            />
          </div>
        </div>
      )}
    </div>
  )
}
