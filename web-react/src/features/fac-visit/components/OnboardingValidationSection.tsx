import {
  Briefcase,
  Camera,
  CheckCircle2,
  Crosshair,
  FileText,
  Home,
  Landmark,
  MoreHorizontal,
  RotateCw,
  Store,
  UserCheck,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import {
  PresetFloatingCombobox,
  type PresetOptionItem,
} from '@/features/fac-visit/components/VisitFloatingDropdowns'
import type { OnboardingValidationState } from '@/features/fac-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'

interface OnboardingValidationSectionProps {
  value: OnboardingValidationState
  onChange: (next: OnboardingValidationState) => void
}

const OWNERSHIP_PRESETS: PresetOptionItem[] = [
  {
    value: 'Milik Sendiri',
    label: 'Milik Sendiri',
    desc: 'Milik pribadi / atas nama sendiri atau pasangan',
    icon: <Home className="h-4 w-4" />,
  },
  {
    value: 'Milik Keluarga / Orang Tua',
    label: 'Milik Keluarga / Orang Tua',
    desc: 'Milik orang tua / keluarga dekat',
    icon: <Users className="h-4 w-4" />,
  },
  {
    value: 'Sewa / Kontrak',
    label: 'Sewa / Kontrak',
    desc: 'Berstatus sewa tahunan / kontrak aktif',
    icon: <FileText className="h-4 w-4" />,
  },
  {
    value: 'KPR / Kredit',
    label: 'KPR / Kredit',
    desc: 'Dalam masa angsuran KPR / kredit',
    icon: <Landmark className="h-4 w-4" />,
  },
  {
    value: 'Rumah Dinas',
    label: 'Rumah Dinas',
    desc: 'Fasilitas tempat tinggal dinas / instansi',
    icon: <Briefcase className="h-4 w-4" />,
  },
  {
    value: 'Lainnya',
    label: 'Lainnya',
    desc: 'Status kepemilikan lainnya',
    icon: <MoreHorizontal className="h-4 w-4" />,
  },
]

export function OnboardingValidationSection({
  value,
  onChange,
}: OnboardingValidationSectionProps) {
  const [tagging, setTagging] = useState<'domisili' | 'showroom' | null>(null)
  const [capturing, setCapturing] = useState(false)

  async function handleTagGeo(target: 'domisili' | 'showroom') {
    setTagging(target)
    try {
      const pos = await getCurrentPosition()
      if (target === 'domisili') {
        onChange({ ...value, domisiliLat: pos.latitude, domisiliLng: pos.longitude })
      } else {
        onChange({ ...value, showroomLat: pos.latitude, showroomLng: pos.longitude })
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mendapatkan koordinat GPS')
    } finally {
      setTagging(null)
    }
  }

  async function handleCaptureDomisiliPhoto() {
    setCapturing(true)
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) {
        onChange({ ...value, domisiliPhotoDataUrl: res.previewUrl })
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengambil foto domisili')
    } finally {
      setCapturing(false)
    }
  }

  return (
    <div className="bg-teal-50/40 p-4 rounded-2xl border border-teal-300 shadow-sm space-y-3">
      <div className="flex justify-between items-center border-b border-teal-200/70 pb-2">
        <div className="flex items-center space-x-2">
          <span className="w-5 h-5 rounded-full bg-teal-700 text-white flex items-center justify-center">
            <UserCheck className="h-3 w-3" />
          </span>
          <h3 className="text-xs font-bold text-teal-950 uppercase">Validasi Onboarding</h3>
        </div>
        <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 border border-teal-300">
          New Mitra
        </span>
      </div>

      <div className="p-2.5 bg-white/90 border border-teal-200 rounded-xl text-[11px] text-teal-950 leading-relaxed">
        Parameter <strong>New Mitra</strong> akan berstatus <strong>Done / Clear</strong> apabila
        kedua lokasi (<strong>Lokasi Rumah</strong> &amp; <strong>Lokasi Showroom</strong>) sudah
        tervalidasi lengkap (dapat diinput sekaligus atau bertahap dalam 2x kunjungan).
      </div>

      {/* Checkbox Independen Rumah & Showroom */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label
          className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition shadow-2xs select-none ${
            value.visitRumah
              ? 'border-teal-700 bg-teal-900 text-white'
              : 'border-slate-300 bg-white text-slate-800 hover:border-teal-600'
          }`}
        >
          <div className="flex items-center space-x-2.5 min-w-0">
            <input
              type="checkbox"
              checked={value.visitRumah}
              onChange={(e) => onChange({ ...value, visitRumah: e.target.checked })}
              className="w-4 h-4 rounded accent-teal-600 shrink-0"
            />
            <div className="text-xs font-bold flex items-center gap-1.5 truncate">
              <Home className="h-3.5 w-3.5" />
              <span>Visit Lokasi Rumah</span>
            </div>
          </div>
          <span
            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
              value.prevRumahValidated
                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-amber-100 text-amber-800 border-amber-200'
            }`}
          >
            {value.prevRumahValidated ? 'Sudah' : 'Belum'}
          </span>
        </label>

        <label
          className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition shadow-2xs select-none ${
            value.visitShowroom
              ? 'border-teal-700 bg-teal-900 text-white'
              : 'border-slate-300 bg-white text-slate-800 hover:border-teal-600'
          }`}
        >
          <div className="flex items-center space-x-2.5 min-w-0">
            <input
              type="checkbox"
              checked={value.visitShowroom}
              onChange={(e) => onChange({ ...value, visitShowroom: e.target.checked })}
              className="w-4 h-4 rounded accent-teal-600 shrink-0"
            />
            <div className="text-xs font-bold flex items-center gap-1.5 truncate">
              <Store className="h-3.5 w-3.5" />
              <span>Visit Lokasi Showroom</span>
            </div>
          </div>
          <span
            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
              value.prevShowroomValidated
                ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                : 'bg-amber-100 text-amber-800 border-amber-200'
            }`}
          >
            {value.prevShowroomValidated ? 'Sudah' : 'Belum'}
          </span>
        </label>
      </div>

      {/* Sub-form Rumah */}
      {value.visitRumah && (
        <div className="bg-white p-3.5 rounded-xl border border-teal-200 space-y-3 text-xs">
          <div className="text-[11px] font-bold text-teal-900 border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
            <Home className="h-3.5 w-3.5 text-teal-600" />
            <span>Detail Validasi Lokasi Rumah (Domisili)</span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Status Kepemilikan Domisili <span className="text-red-500">*</span>
            </label>
            <PresetFloatingCombobox
              options={OWNERSHIP_PRESETS}
              value={value.domisiliStatus}
              onChange={(v) => onChange({ ...value, domisiliStatus: v })}
              placeholder="Pilih atau ketik status kepemilikan domisili..."
              leftIcon={<Home className="h-3.5 w-3.5" />}
              accentFocusClass="focus:border-teal-700 focus:ring-teal-700"
            />
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">
                  Tagging Geolokasi Domisili <span className="text-red-500">*</span>
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                    value.domisiliLat
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {value.domisiliLat ? 'Terkunci' : 'Belum Di-tag'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 block truncate mt-0.5 font-mono">
                {value.domisiliLat && value.domisiliLng
                  ? `${value.domisiliLat.toFixed(6)}, ${value.domisiliLng.toFixed(6)}`
                  : 'Klik tombol Tag Lokasi untuk mengunci koordinat domisili'}
              </span>
            </div>
            <button
              type="button"
              disabled={tagging === 'domisili'}
              onClick={() => handleTagGeo('domisili')}
              className="px-3 py-1.5 bg-teal-800 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>{tagging === 'domisili' ? '...' : 'Tag Lokasi'}</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Take Picture Domisili <span className="text-red-500">* (Kamera)</span>
            </label>
            {!value.domisiliPhotoDataUrl ? (
              <button
                type="button"
                disabled={capturing}
                onClick={handleCaptureDomisiliPhoto}
                className="w-full border-2 border-dashed border-slate-300 rounded-xl p-3.5 text-center hover:bg-slate-50 transition cursor-pointer"
              >
                <Camera className="h-5 w-5 text-teal-600 mx-auto mb-1" />
                <span className="text-xs text-slate-700 font-semibold block">
                  {capturing ? 'Membuka Kamera...' : 'Buka Kamera & Ambil Foto Domisili'}
                </span>
              </button>
            ) : (
              <div className="space-y-2">
                <img
                  src={value.domisiliPhotoDataUrl}
                  alt="Foto Domisili"
                  className="w-full h-40 object-cover rounded-xl border border-slate-300"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Foto Domisili Siap
                  </span>
                  <button
                    type="button"
                    onClick={handleCaptureDomisiliPhoto}
                    className="text-xs font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="h-3 w-3" /> Ambil Ulang
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Note Domisili
            </label>
            <textarea
              rows={2}
              value={value.domisiliNote}
              onChange={(e) => onChange({ ...value, domisiliNote: e.target.value })}
              placeholder="Tuliskan catatan hasil verifikasi domisili rumah mitra..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs outline-none focus:bg-white focus:border-teal-700"
            />
          </div>
        </div>
      )}

      {/* Sub-form Showroom */}
      {value.visitShowroom && (
        <div className="bg-white p-3.5 rounded-xl border border-teal-200 space-y-3 text-xs">
          <div className="text-[11px] font-bold text-teal-900 border-b border-slate-100 pb-1.5 flex items-center gap-1.5">
            <Store className="h-3.5 w-3.5 text-teal-600" />
            <span>Detail Validasi Lokasi Showroom</span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Status Kepemilikan Showroom <span className="text-red-500">*</span>
            </label>
            <PresetFloatingCombobox
              options={OWNERSHIP_PRESETS}
              value={value.showroomStatus}
              onChange={(v) => onChange({ ...value, showroomStatus: v })}
              placeholder="Pilih atau ketik status kepemilikan showroom..."
              leftIcon={<Store className="h-3.5 w-3.5" />}
              accentFocusClass="focus:border-teal-700 focus:ring-teal-700"
            />
          </div>

          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">
                  Tagging Geolokasi Showroom <span className="text-red-500">*</span>
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                    value.showroomLat
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {value.showroomLat ? 'Terkunci' : 'Belum Di-tag'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 block truncate mt-0.5 font-mono">
                {value.showroomLat && value.showroomLng
                  ? `${value.showroomLat.toFixed(6)}, ${value.showroomLng.toFixed(6)}`
                  : 'Klik tombol Tag Lokasi untuk mengunci koordinat showroom'}
              </span>
            </div>
            <button
              type="button"
              disabled={tagging === 'showroom'}
              onClick={() => handleTagGeo('showroom')}
              className="px-3 py-1.5 bg-teal-800 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>{tagging === 'showroom' ? '...' : 'Tag Lokasi'}</span>
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Note Showroom
            </label>
            <textarea
              rows={2}
              value={value.showroomNote}
              onChange={(e) => onChange({ ...value, showroomNote: e.target.value })}
              placeholder="Tuliskan catatan hasil verifikasi lokasi showroom mitra..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs outline-none focus:bg-white focus:border-teal-700"
            />
          </div>
        </div>
      )}
    </div>
  )
}
