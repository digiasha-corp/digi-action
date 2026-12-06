import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  CalendarCheck,
  Camera,
  CheckCircle2,
  Clock,
  FilePenLine,
  Hospital,
  Laptop,
  Loader2,
  RotateCw,
  Send,
  UserCheck,
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { fetchLiveSupervisor, submitIzin } from '@/features/izin/services/izinService'
import type { IzinCategory } from '@/features/izin/types'
import { capturePhoto, getCurrentPosition, type GeoCoordinates } from '@/lib/native'

interface CenterNotifState {
  type: 'success' | 'error' | 'warning'
  title: string
  message: string
}

const CATEGORIES: {
  id: IzinCategory
  label: string
  desc: string
  icon: typeof Laptop
  iconBg: string
}[] = [
  { id: 'WFA', label: 'WFA', desc: 'Kerja remote', icon: Laptop, iconBg: 'bg-teal-100 text-teal-700' },
  {
    id: 'Datang Terlambat',
    label: 'Terlambat',
    desc: 'Datang telat',
    icon: Clock,
    iconBg: 'bg-amber-100 text-amber-700',
  },
  {
    id: 'Cuti',
    label: 'Cuti',
    desc: 'Izin cuti kerja',
    icon: CalendarCheck,
    iconBg: 'bg-blue-100 text-blue-700',
  },
  {
    id: 'Sakit',
    label: 'Sakit',
    desc: 'Izin sakit',
    icon: Hospital,
    iconBg: 'bg-rose-100 text-rose-700',
  },
]

export function IzinPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const todayStr = new Date().toISOString().slice(0, 10)

  const [category, setCategory] = useState<IzinCategory>('WFA')
  const [catatan, setCatatan] = useState('')
  const [tglMulai, setTglMulai] = useState(todayStr)
  const [tglSelesai, setTglSelesai] = useState(todayStr)
  const [jamTiba, setJamTiba] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [centerNotif, setCenterNotif] = useState<CenterNotifState | null>(null)

  const [geo, setGeo] = useState<GeoCoordinates | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)

  const { data: supervisor, isLoading: spvLoading } = useQuery({
    queryKey: ['live-supervisor', user?.nip],
    queryFn: () => fetchLiveSupervisor(user?.nip ?? null),
    enabled: Boolean(user?.nip),
  })

  const acquireLocation = useCallback(async () => {
    setGeoLoading(true)
    try {
      const coords = await getCurrentPosition({ enableHighAccuracy: true, timeoutMs: 8000 })
      setGeo(coords)
    } catch {
      setGeo(null)
    } finally {
      setGeoLoading(false)
    }
  }, [])

  useEffect(() => {
    void acquireLocation()
  }, [acquireLocation])

  const requiresSelfie = category === 'WFA' || category === 'Datang Terlambat'
  const requiresDateRange = category === 'Cuti' || category === 'Sakit'
  const requiresJamTiba = category === 'Datang Terlambat'

  const catatanLabel =
    category === 'WFA'
      ? 'Rencana Aktivitas & Catatan WFA'
      : category === 'Datang Terlambat'
        ? 'Alasan Datang Terlambat'
        : category === 'Cuti'
          ? 'Alasan & Keterangan Cuti'
          : 'Keterangan Sakit / Gejala'

  async function processSubmit(selfieFile?: File | null) {
    if (!user) return
    setIsSubmitting(true)

    try {
      const res = await submitIzin({
        nip: user.nip || '-',
        nama: user.nama,
        cabang: user.cabang || '-',
        jenisIzin: category,
        tglMulai: requiresDateRange ? tglMulai : todayStr,
        tglSelesai: requiresDateRange ? tglSelesai : todayStr,
        catatan: catatan.trim(),
        jamTiba: requiresJamTiba ? jamTiba : undefined,
        lat: geo?.latitude ?? 0,
        long: geo?.longitude ?? 0,
        picApprovalNip: supervisor?.nip || '-',
        picApprovalNama: supervisor?.nama || 'Atasan Langsung',
        selfieFile,
      })

      await queryClient.invalidateQueries({ queryKey: ['dashboard-pending-approvals'] })
      setCenterNotif({
        type: 'success',
        title: 'Pengajuan Izin Terkirim',
        message: res.message,
      })
    } catch (err) {
      setCenterNotif({
        type: 'error',
        title: 'Gagal Mengirim Pengajuan',
        message: err instanceof Error ? err.message : 'Silakan periksa koneksi dan coba lagi.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleTakeSelfieAndSubmit() {
    if (!catatan.trim()) {
      setCenterNotif({
        type: 'warning',
        title: 'Catatan Wajib Diisi',
        message: 'Silakan tuliskan catatan/alasan pengajuan terlebih dahulu sebelum mengambil foto selfie.',
      })
      return
    }
    if (requiresJamTiba && !jamTiba) {
      setCenterNotif({
        type: 'warning',
        title: 'Estimasi Jam Tiba Wajib Diisi',
        message: 'Mohon isi estimasi jam tiba di kantor terlebih dahulu.',
      })
      return
    }

    const photo = await capturePhoto({ facingMode: 'user' })
    if (!photo) return

    setPreviewUrl(photo.previewUrl)
    await processSubmit(photo.file)
  }

  async function handleManualSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!catatan.trim()) {
      setCenterNotif({
        type: 'warning',
        title: 'Catatan Wajib Diisi',
        message: 'Mohon isi keterangan/alasan pengajuan izin terlebih dahulu.',
      })
      return
    }
    if (requiresDateRange && tglSelesai < tglMulai) {
      setCenterNotif({
        type: 'warning',
        title: 'Periode Tanggal Tidak Valid',
        message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
      })
      return
    }
    await processSubmit(null)
  }

  function handleCloseNotif() {
    const wasSuccess = centerNotif?.type === 'success'
    setCenterNotif(null)
    if (wasSuccess) {
      navigate('/', { replace: true })
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-teal-700 to-slate-900 text-white rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-teal-200 block">
            Layanan Personalia
          </span>
          <h3 className="text-sm font-bold">Formulir Pengajuan Izin</h3>
          <p className="text-[11px] text-slate-300 mt-0.5 truncate">
            {user?.nama || '-'} ({user?.nip || '-'}) • {user?.cabang || '-'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-teal-200 shrink-0">
          <FilePenLine className="h-5 w-5" />
        </div>
      </div>

      {/* Pilihan Kategori Izin */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
        <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
          Pilih Kategori Izin <span className="text-red-500">*</span>
        </label>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((item) => {
            const Icon = item.icon
            const isSelected = category === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                className={`p-3 rounded-xl text-left flex items-center space-x-2.5 transition cursor-pointer ${
                  isSelected
                    ? 'border-2 border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg ${item.iconBg} flex items-center justify-center shrink-0`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold block text-slate-800">{item.label}</span>
                  <span className="text-[9px] text-slate-400 leading-tight">{item.desc}</span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* Info Geotag GPS */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="text-xs font-bold text-slate-800 uppercase">Titik Lokasi Geotag</span>
          <span
            className={`text-[9px] px-2 py-0.5 rounded font-bold ${
              geoLoading
                ? 'bg-slate-100 text-slate-600'
                : geo
                  ? 'bg-teal-100 text-teal-800'
                  : 'bg-rose-100 text-rose-700'
            }`}
          >
            {geoLoading ? 'Mencari GPS...' : geo ? 'GPS Terkunci' : 'GPS Mati/Ditolak'}
          </span>
        </div>
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="text-[10px] text-slate-400 block">Koordinat GPS Anda:</span>
            <span className="font-mono font-bold text-slate-800 truncate block">
              {geo
                ? `${geo.latitude.toFixed(6)}, ${geo.longitude.toFixed(6)} (±${Math.round(geo.accuracy)}m)`
                : geoLoading
                  ? 'Mencari sinyal...'
                  : 'Akses GPS Tidak Aktif / Ditolak'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void acquireLocation()}
            disabled={geoLoading}
            className="px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-lg text-[10px] shrink-0 flex items-center gap-1 transition cursor-pointer"
          >
            <RotateCw className={`h-3 w-3 ${geoLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Info PIC Approval */}
      <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-2xl flex items-center space-x-3 text-xs">
        <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <UserCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-indigo-700 font-semibold block">
            Diteruskan ke PIC Approval (Atasan Langsung):
          </span>
          <span className="font-bold text-indigo-950 block truncate">
            {spvLoading
              ? 'Memuat data atasan...'
              : `${supervisor?.nama || 'Atasan Langsung'} (${supervisor?.nip || '-'})`}
          </span>
        </div>
      </div>

      {/* Dynamic Form */}
      <form onSubmit={handleManualSubmit} className="space-y-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5">
          <label className="block text-xs font-bold text-slate-800">
            {catatanLabel} <span className="text-red-500">*</span>
          </label>
          <textarea
            rows={3}
            required
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Jelaskan alasan atau keperluan permohonan izin..."
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {requiresDateRange && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
              Periode Tanggal Izin <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Mulai Tanggal:
                </label>
                <input
                  type="date"
                  required
                  value={tglMulai}
                  onChange={(e) => setTglMulai(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Sampai Tanggal:
                </label>
                <input
                  type="date"
                  required
                  value={tglSelesai}
                  onChange={(e) => setTglSelesai(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        )}

        {requiresJamTiba && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">
              Estimasi Jam Tiba di Kantor <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              required
              value={jamTiba}
              onChange={(e) => setJamTiba(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        )}

        {requiresSelfie ? (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
            <div className="border-b border-slate-100 pb-2">
              <span className="text-xs font-bold text-slate-800 uppercase block">
                Foto Selfie Verifikasi <span className="text-red-500">*</span>
              </span>
              <p className="text-[10px] text-amber-700 font-semibold mt-0.5">
                Setelah foto diambil, permohonan langsung terkirim otomatis ke atasan.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleTakeSelfieAndSubmit()}
              disabled={isSubmitting}
              className="w-full border-2 border-dashed border-teal-400 bg-teal-50/40 hover:bg-teal-50 rounded-2xl p-6 text-center cursor-pointer transition"
            >
              <div className="w-10 h-10 bg-white rounded-xl shadow-sm text-teal-600 flex items-center justify-center mx-auto mb-1.5">
                <Camera className="h-5 w-5" />
              </div>
              <p className="text-xs text-slate-800 font-bold">Ambil Foto Selfie</p>
              <span className="text-[10px] text-slate-500">
                Klik untuk foto &amp; kirim otomatis
              </span>
            </button>

            {previewUrl && (
              <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900">
                <img src={previewUrl} alt="Selfie Preview" className="w-full h-56 object-cover" />
              </div>
            )}
          </div>
        ) : (
          <div className="pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-2xl text-xs shadow-md flex items-center justify-center space-x-2 transition active:scale-95 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{category === 'Cuti' ? 'Kirim Pengajuan Cuti' : 'Kirim Pengajuan Izin Sakit'}</span>
            </button>
          </div>
        )}
      </form>

      {/* Overlay Loading */}
      {isSubmitting && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white p-5 rounded-3xl shadow-2xl flex flex-col items-center space-y-3 max-w-xs w-full text-center">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800">Mengirim Pengajuan Izin...</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Meneruskan permohonan ke PIC Approval
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Center Notification Modal */}
      {centerNotif && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xs w-full p-5 text-center space-y-3">
            <div
              className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
                centerNotif.type === 'success'
                  ? 'bg-emerald-50 text-emerald-600'
                  : centerNotif.type === 'warning'
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-rose-50 text-rose-600'
              }`}
            >
              {centerNotif.type === 'success' ? (
                <CheckCircle2 className="h-7 w-7" />
              ) : (
                <AlertTriangle className="h-7 w-7" />
              )}
            </div>
            <div>
              <h4 className="text-sm font-bold text-slate-900">{centerNotif.title}</h4>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{centerNotif.message}</p>
            </div>
            <button
              type="button"
              onClick={handleCloseNotif}
              className={`w-full py-2.5 rounded-xl text-xs font-bold text-white shadow transition cursor-pointer ${
                centerNotif.type === 'success'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              {centerNotif.type === 'success' ? 'OK, Kembali ke Home' : 'Tutup'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
