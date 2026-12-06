import { Camera, FilePenLine, Fingerprint } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { TodayAbsenStatus } from '@/features/dashboard/types'
import { platform } from '@/lib/platform'

interface PresensiBannerProps {
  status: TodayAbsenStatus
}

/**
 * Bar Presensi Cepat:
 * Hanya tampil pada mode Mobile (< 768px) atau Aplikasi Native Capacitor (Android/iOS).
 * Disembunyikan otomatis pada mode Desktop Web.
 */
export function PresensiBanner({ status }: PresensiBannerProps) {
  const navigate = useNavigate()
  const isNative = platform.isNative()

  const label =
    status === 'SUDAH_PULANG'
      ? 'Presensi Selesai'
      : status === 'SUDAH_DATANG'
        ? 'Sudah Absen Datang'
        : 'Kehadiran Hari Ini'

  const subtitle =
    status === 'SUDAH_PULANG'
      ? 'Anda telah absen datang & pulang hari ini'
      : status === 'SUDAH_DATANG'
        ? 'Siap untuk Absen Pulang kerja'
        : 'Presensi & Perizinan Karyawan'

  const btnText =
    status === 'SUDAH_PULANG'
      ? 'Presensi Selesai'
      : status === 'SUDAH_DATANG'
        ? 'Absen Pulang'
        : 'Presensi Online'

  return (
    <div
      className={`${isNative ? 'flex' : 'flex md:hidden'} bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-3xl p-4 text-white shadow-lg border border-teal-500/20 flex-col sm:flex-row sm:items-center justify-between gap-3 relative overflow-hidden`}
    >
      <div className="absolute -right-8 -top-8 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

      <div className="flex items-center space-x-3 min-w-0 z-10">
        <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0 shadow-inner">
          <Fingerprint className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] text-emerald-300 uppercase tracking-wider font-bold">
              {label}
            </span>
          </div>
          <h4 className="text-xs sm:text-sm font-bold truncate text-white">{subtitle}</h4>
        </div>
      </div>

      <div className="flex items-center space-x-2 z-10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/absensi')}
          className="flex-1 sm:flex-initial px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold shadow-md flex items-center justify-center space-x-2 transition active:scale-95 cursor-pointer"
        >
          <Camera className="h-4 w-4 text-slate-900" />
          <span>{btnText}</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/izin')}
          className="px-3 py-2.5 bg-white/10 hover:bg-white/20 text-teal-200 border border-white/10 rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer"
          title="Ajukan Izin / WFA"
        >
          <FilePenLine className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
