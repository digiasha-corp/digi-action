import {
  Camera,
  CheckCircle2,
  Crosshair,
  Images,
  Loader2,
  Store,
  Trash2,
} from 'lucide-react'
import { useRef, useState } from 'react'
import { MD_TUJUAN_OPTIONS } from '@/features/md-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'

interface MdOnboardingSegmentsProps {
  isNew: boolean
  namaCalon: string
  onNamaCalonChange: (v: string) => void
  penanggungJawab: string
  onPenanggungJawabChange: (v: string) => void
  usahaGeo: { lat: number | null; lng: number | null }
  onUsahaGeoChange: (geo: { lat: number | null; lng: number | null }) => void
  usahaPhoto: { dataUrl: string | null; source: string }
  onUsahaPhotoChange: (val: { dataUrl: string | null; source: string }) => void
  tujuanList: string[]
  onTujuanToggle: (tujuan: string) => void
  statusProses: string
  onStatusProsesChange: (v: string) => void
  kendala: string
  onKendalaChange: (v: string) => void
  planNext: string
  onPlanNextChange: (v: string) => void
}

export function MdOnboardingSegments({
  isNew,
  namaCalon,
  onNamaCalonChange,
  penanggungJawab,
  onPenanggungJawabChange,
  usahaGeo,
  onUsahaGeoChange,
  usahaPhoto,
  onUsahaPhotoChange,
  tujuanList,
  onTujuanToggle,
  statusProses,
  onStatusProsesChange,
  kendala,
  onKendalaChange,
  planNext,
  onPlanNextChange,
}: MdOnboardingSegmentsProps) {
  const [fetchingGeo, setFetchingGeo] = useState(false)
  const [capturingCam, setCapturingCam] = useState(false)
  const galleryRef = useRef<HTMLInputElement>(null)

  async function handleTagUsahaGeo() {
    setFetchingGeo(true)
    try {
      const pos = await getCurrentPosition()
      onUsahaGeoChange({ lat: pos.latitude, lng: pos.longitude })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengambil koordinat GPS')
    } finally {
      setFetchingGeo(false)
    }
  }

  async function handleTakeUsahaPhoto() {
    setCapturingCam(true)
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) {
        onUsahaPhotoChange({ dataUrl: res.previewUrl, source: 'Kamera Langsung' })
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuka kamera')
    } finally {
      setCapturingCam(false)
    }
  }

  function handleGallerySelect(file: File | undefined) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUsahaPhotoChange({ dataUrl: reader.result, source: 'Galeri' })
      }
    }
    reader.readAsDataURL(file)
  }

  return (
    <>
      {/* SEGMEN 2: PROFIL CALON MITRA BARU */}
      {isNew && (
        <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center space-x-2">
              <span className="w-5 h-5 rounded-full bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">
                Profil &amp; Lokasi Calon Mitra Baru
              </h3>
            </div>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
              New Calon Mitra
            </span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Nama Calon Mitra <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={namaCalon}
              onChange={(e) => onNamaCalonChange(e.target.value)}
              placeholder="Contoh: Berkah Jaya Mobilindo"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-teal-700 outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Penanggung Jawab <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={penanggungJawab}
              onChange={(e) => onPenanggungJawabChange(e.target.value)}
              placeholder="Nama lengkap Owner / Penanggung Jawab"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-teal-700 outline-none"
            />
          </div>

          {/* Geo Location Tempat Usaha */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">
                  Geo Location Tempat Usaha <span className="text-red-500">*</span>
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                    usahaGeo.lat && usahaGeo.lng
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {usahaGeo.lat && usahaGeo.lng ? 'Terkunci' : 'Belum Diambil'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 block truncate mt-0.5 font-mono">
                {usahaGeo.lat && usahaGeo.lng
                  ? `${usahaGeo.lat.toFixed(6)}, ${usahaGeo.lng.toFixed(6)}`
                  : 'Tekan tombol Ambil Koordinat untuk mengunci lokasi usaha'}
              </span>
            </div>
            <button
              type="button"
              disabled={fetchingGeo}
              onClick={handleTagUsahaGeo}
              className="px-3 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 active:scale-95 text-white rounded-xl text-xs font-bold shrink-0 transition shadow-xs flex items-center space-x-1 cursor-pointer"
            >
              {fetchingGeo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crosshair className="h-3.5 w-3.5" />
              )}
              <span>Ambil Koordinat</span>
            </button>
          </div>

          {/* Foto Tempat Usaha (Take Picture + Select Gallery) */}
          <div className="space-y-2">
            <label className="block text-[11px] font-semibold text-slate-600">
              Foto Tempat Usaha <span className="text-red-500">*</span>
            </label>
            {!usahaPhoto.dataUrl ? (
              <div className="grid grid-cols-2 gap-2.5 border-2 border-dashed border-slate-300 rounded-2xl p-3 bg-slate-50/60">
                <button
                  type="button"
                  disabled={capturingCam}
                  onClick={handleTakeUsahaPhoto}
                  className="flex flex-col items-center justify-center py-3 px-2 rounded-xl border border-slate-300 bg-white hover:bg-teal-700 hover:text-white hover:border-teal-700 text-slate-800 transition shadow-2xs active:scale-95 group cursor-pointer"
                >
                  {capturingCam ? (
                    <Loader2 className="h-5 w-5 animate-spin text-teal-600 mb-1" />
                  ) : (
                    <Camera className="h-5 w-5 text-teal-600 group-hover:text-white mb-1" />
                  )}
                  <span className="text-xs font-bold">Take Picture</span>
                  <span className="text-[9px] text-slate-400 group-hover:text-teal-100">
                    Kamera Langsung
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => galleryRef.current?.click()}
                  className="flex flex-col items-center justify-center py-3 px-2 rounded-xl border border-slate-300 bg-white hover:bg-indigo-700 hover:text-white hover:border-indigo-700 text-slate-800 transition shadow-2xs active:scale-95 group cursor-pointer"
                >
                  <Images className="h-5 w-5 text-indigo-600 group-hover:text-white mb-1" />
                  <span className="text-xs font-bold">Select Gallery</span>
                  <span className="text-[9px] text-slate-400 group-hover:text-indigo-100">
                    Pilih dari Galeri
                  </span>
                </button>
                <input
                  ref={galleryRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleGallerySelect(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative rounded-2xl overflow-hidden border border-slate-300 bg-slate-900 shadow-sm flex items-center justify-center">
                  <img
                    src={usahaPhoto.dataUrl}
                    alt="Foto Tempat Usaha"
                    className="w-full h-44 object-cover"
                  />
                  <div className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Store className="h-3 w-3 text-emerald-400" />
                    <span>Foto Tempat Usaha ({usahaPhoto.source})</span>
                  </div>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Foto Tempat Usaha Tersimpan
                  </span>
                  <button
                    type="button"
                    onClick={() => onUsahaPhotoChange({ dataUrl: null, source: '' })}
                    className="text-xs font-bold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg border border-red-200 transition inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" /> Ganti Foto
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SEGMEN 3: PROGRES ONBOARDING */}
      <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-sm space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center space-x-2">
            <span className="w-5 h-5 rounded-full bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center">
              3
            </span>
            <h3 className="text-xs font-bold text-slate-800 uppercase">
              Tujuan &amp; Progres Onboarding
            </h3>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
            Tujuan Kunjungan <span className="text-red-500">*</span>{' '}
            <span className="text-[10px] font-normal text-slate-400">(Bisa pilih lebih dari 1)</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {MD_TUJUAN_OPTIONS.map((t) => {
              const checked = tujuanList.includes(t)
              return (
                <label
                  key={t}
                  className={`border rounded-xl p-2.5 text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer transition select-none ${
                    checked
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'border-slate-300 text-slate-700 hover:border-teal-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => onTujuanToggle(t)}
                    className="w-3.5 h-3.5 rounded accent-white shrink-0"
                  />
                  <span>{t}</span>
                </label>
              )
            })}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Status Proses Onboarding <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={2}
            value={statusProses}
            onChange={(e) => onStatusProsesChange(e.target.value)}
            placeholder="Jabarkan progres proses onboarding saat ini..."
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs focus:bg-white focus:border-teal-700 outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Kendala Onboarding <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={2}
            value={kendala}
            onChange={(e) => onKendalaChange(e.target.value)}
            placeholder="Jabarkan kendala yang dihadapi (atau ketik 'Tidak ada' jika lancar)..."
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs focus:bg-white focus:border-teal-700 outline-none"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Plan Selanjutnya <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={2}
            value={planNext}
            onChange={(e) => onPlanNextChange(e.target.value)}
            placeholder="Jabarkan rencana tindak lanjut berikutnya..."
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs focus:bg-white focus:border-teal-700 outline-none"
          />
        </div>
      </div>
    </>
  )
}
