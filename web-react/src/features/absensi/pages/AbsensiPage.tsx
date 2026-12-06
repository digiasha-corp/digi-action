import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Ban,
  Building2,
  Camera,
  CheckCircle2,
  Crosshair,
  DoorOpen,
  Info,
  Loader2,
  Lock,
  Smartphone,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, CardTitle } from '@/components/ui/Card'
import {
  fetchWorkLocations,
  findNearestOffice,
  submitAbsensi,
} from '@/features/absensi/services/absensiService'
import type { AbsenType, NearestOfficeResult } from '@/features/absensi/types'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { fetchTodayAbsenStatus } from '@/features/dashboard/services/dashboardService'
import { capturePhoto, getCurrentPosition, type GeoCoordinates } from '@/lib/native'
import { platform } from '@/lib/platform'

interface CenterNotifState {
  type: 'success' | 'error'
  title: string
  message: string
}

export function AbsensiPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isNative = platform.isNative()

  const userKey = user?.nip || user?.id || 'default'

  const { data: todayStatus = 'BELUM_ABSEN' } = useQuery({
    queryKey: ['dashboard-absen-status', userKey],
    queryFn: () => fetchTodayAbsenStatus(user!),
    enabled: Boolean(user),
  })

  const { data: workLocations = [] } = useQuery({
    queryKey: ['hr-work-locations'],
    queryFn: fetchWorkLocations,
  })

  const absenType: AbsenType = todayStatus === 'SUDAH_DATANG' ? 'Absen Pulang' : 'Absen Datang'
  const isDatang = absenType === 'Absen Datang'
  const isCompletedToday = todayStatus === 'SUDAH_PULANG'

  const [geo, setGeo] = useState<GeoCoordinates | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [nearest, setNearest] = useState<NearestOfficeResult | null>(null)

  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [centerNotif, setCenterNotif] = useState<CenterNotifState | null>(null)

  const acquireLocation = useCallback(async () => {
    setGeoLoading(true)
    setGeoError(null)
    setGeo(null)
    setNearest(null)

    try {
      const coords = await getCurrentPosition({ enableHighAccuracy: true, timeoutMs: 15000 })
      setGeo(coords)
      if (workLocations.length > 0) {
        setNearest(findNearestOffice(coords.latitude, coords.longitude, workLocations))
      }
    } catch (err) {
      setGeoError(
        err instanceof Error
          ? err.message
          : 'Akses lokasi (GPS) ditolak atau tidak tersedia.',
      )
    } finally {
      setGeoLoading(false)
    }
  }, [workLocations])

  useEffect(() => {
    if (geo && workLocations.length > 0 && !nearest) {
      setNearest(findNearestOffice(geo.latitude, geo.longitude, workLocations))
    }
  }, [geo, workLocations, nearest])

  useEffect(() => {
    void acquireLocation()
  }, [acquireLocation])

  const isInsideRadius = isDatang ? Boolean(nearest?.isInsideRadius) : true
  const canTakePhoto = Boolean(geo) && isInsideRadius && !isCompletedToday && !isSubmitting

  async function handleTakeSelfie() {
    if (isCompletedToday) {
      setCenterNotif({
        type: 'success',
        title: 'Presensi Sudah Lengkap',
        message: 'Anda sudah menyelesaikan Absen Datang & Pulang hari ini.',
      })
      return
    }

    if (!geo) {
      setGeoError(
        'Akses lokasi (GPS) wajib diizinkan terlebih dahulu. Tekan "Perbarui Titik GPS" setelah mengaktifkan GPS.',
      )
      return
    }

    if (isDatang && !isInsideRadius) {
      setCenterNotif({
        type: 'error',
        title: 'Di Luar Radius Kantor',
        message: `Lokasi Anda berada sejauh ${nearest?.distanceMeter ?? '-'} Meter dari ${nearest?.office.name || 'kantor'} (Batas maksimum: ${nearest?.office.maxRadiusMeter ?? 100}m).`,
      })
      return
    }

    const photo = await capturePhoto({ facingMode: 'user' })
    if (!photo || !user) return

    setPreviewUrl(photo.previewUrl)
    setIsSubmitting(true)

    try {
      const result = await submitAbsensi({
        nip: user.nip || '-',
        nama: user.nama,
        cabang: user.cabang || '-',
        jenisAbsen: absenType,
        lat: geo.latitude,
        long: geo.longitude,
        nearestOfficeName: nearest?.office.name || user.cabang || '-',
        distanceMeter: nearest?.distanceMeter ?? 0,
        maxRadiusMeter: nearest?.office.maxRadiusMeter ?? 100,
        selfieFile: photo.file,
      })

      if (result.success) {
        await queryClient.invalidateQueries({ queryKey: ['dashboard-absen-status'] })
        setCenterNotif({
          type: 'success',
          title: 'Presensi Berhasil',
          message: result.message,
        })
      } else {
        setCenterNotif({
          type: 'error',
          title: 'Presensi Ditolak',
          message: result.message,
        })
      }
    } catch (err) {
      setCenterNotif({
        type: 'error',
        title: 'Gagal Mengirim Presensi',
        message:
          err instanceof Error ? err.message : 'Gagal mengirim presensi. Silakan coba lagi.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleCloseNotif() {
    const wasSuccess = centerNotif?.type === 'success'
    setCenterNotif(null)
    if (wasSuccess) {
      navigate('/', { replace: true })
    }
  }

  return (
    <>
      {/* Guard khusus Desktop Web: Presensi hanya untuk Mobile / Native APK */}
      {!isNative && (
        <Card className="hidden md:flex flex-col items-center text-center py-10 rounded-3xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
            <Smartphone className="h-6 w-6" />
          </div>
          <CardTitle>Presensi Khusus Perangkat Mobile</CardTitle>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mt-1">
            Fitur Presensi Online hanya tersedia pada tampilan Mobile (HP) atau Aplikasi Native
            Android/iOS Digi Action.
          </p>
        </Card>
      )}

      {/* Tampilan Mobile / Native APK — 100% mengikuti screens/absensi.html v1 */}
      <div className={`${isNative ? 'block' : 'block md:hidden'} space-y-3.5 relative`}>
        {/* Banner Jenis Absen */}
        <div className="p-3.5 rounded-2xl text-white shadow-sm flex items-center justify-between bg-slate-900">
          <div>
            <span className="text-[10px] uppercase font-bold opacity-80 block">
              Presensi Kehadiran
            </span>
            <h3 className="text-sm font-bold">
              {isCompletedToday ? 'Presensi Hari Ini Selesai' : absenType}
            </h3>
          </div>
          {isCompletedToday ? (
            <CheckCircle2 className="h-6 w-6 text-emerald-400" />
          ) : isDatang ? (
            <Building2 className="h-6 w-6 text-emerald-400" />
          ) : (
            <DoorOpen className="h-6 w-6 text-amber-400" />
          )}
        </div>

        {/* Verifikasi Lokasi & Geotag */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-bold text-slate-800 uppercase">
              Verifikasi Lokasi &amp; Geotag
            </span>
            <span
              className={`text-[9px] px-2 py-0.5 rounded font-bold ${
                geoLoading
                  ? 'bg-slate-100 text-slate-600'
                  : !geo
                    ? 'bg-rose-100 text-rose-800'
                    : isInsideRadius
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
              }`}
            >
              {geoLoading
                ? 'Mengecek Lokasi...'
                : !geo
                  ? 'GPS Belum Aktif'
                  : isDatang
                    ? isInsideRadius
                      ? 'Radius Valid'
                      : 'Di Luar Radius'
                    : 'Bebas Radius'}
            </span>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <div className="flex justify-between text-xs gap-2">
              <span className="text-slate-500">Koordinat Anda:</span>
              <span className="font-mono font-bold text-slate-800 text-right">
                {geoLoading
                  ? 'Mencari sinyal GPS...'
                  : geo
                    ? `${geo.latitude.toFixed(6)}, ${geo.longitude.toFixed(6)}`
                    : '-'}
              </span>
            </div>
            <div className="text-xs pt-1.5 border-t border-slate-200 space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Kantor Terdekat:</span>
                <span className="font-bold text-slate-800 text-right">
                  {nearest?.office.name || (geoLoading ? 'Mendeteksi...' : '-')}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Jarak ke Kantor:</span>
                <span className="font-bold text-slate-800 text-right">
                  {nearest
                    ? `${nearest.distanceMeter} Meter (Maks ${nearest.office.maxRadiusMeter}m)`
                    : '-'}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void acquireLocation()}
            disabled={geoLoading}
            className="w-full py-2 bg-slate-200 hover:bg-slate-300 disabled:opacity-60 text-slate-700 font-bold rounded-xl text-xs flex items-center justify-center space-x-1.5 transition active:scale-95 cursor-pointer"
          >
            {geoLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Crosshair className="h-3.5 w-3.5" />
            )}
            <span>Perbarui Titik GPS</span>
          </button>

          {geoError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-2 text-xs">
              <div className="flex items-start space-x-2 text-rose-800">
                <AlertTriangle className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
                <div>
                  <strong className="font-bold block">Akses Lokasi (GPS) Wajib Diizinkan!</strong>
                  <p className="text-[11px] text-rose-700 leading-snug mt-0.5">{geoError}</p>
                </div>
              </div>
              <div className="p-2.5 bg-white/80 rounded-lg border border-rose-100 text-[10px] text-slate-600 space-y-1">
                <p className="font-bold text-slate-700 flex items-center gap-1">
                  <Info className="h-3 w-3 text-teal-600" />
                  Cara Mengaktifkan Izin Lokasi:
                </p>
                <ol className="list-decimal pl-4 space-y-0.5">
                  <li>Klik ikon Gembok / Setelan Situs di sebelah kiri alamat URL browser.</li>
                  <li>Pilih Izin Situs → Lokasi (Location) → pilih Izinkan (Allow).</li>
                  <li>Pastikan GPS di HP Android / iPhone Anda aktif (ON).</li>
                  <li>Tekan tombol &quot;Perbarui Titik GPS&quot; di atas.</li>
                </ol>
              </div>
            </div>
          )}
        </div>

        {/* Kamera Selfie & Auto-Submit */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5">
          <div className="border-b border-slate-100 pb-2">
            <span className="text-xs font-bold text-slate-800 uppercase block">
              Foto Selfie Presensi <span className="text-red-500">*</span>
            </span>
            <p className="text-[10px] text-amber-700 font-semibold mt-0.5">
              Ambil foto selfie jelas kelihatan badan / wajah. Presensi langsung tersimpan otomatis.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleTakeSelfie()}
            disabled={isSubmitting}
            className={`w-full border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition ${
              canTakePhoto
                ? isDatang
                  ? 'border-teal-500 bg-teal-50/60 hover:bg-teal-50 shadow-sm'
                  : 'border-amber-500 bg-amber-50/60 hover:bg-amber-50 shadow-sm'
                : !geo
                  ? 'border-rose-300 bg-rose-50/40'
                  : 'border-amber-300 bg-amber-50/40'
            }`}
          >
            <div
              className={`w-12 h-12 bg-white rounded-2xl shadow-sm flex items-center justify-center mx-auto mb-2 ${
                canTakePhoto
                  ? isDatang
                    ? 'text-teal-600'
                    : 'text-amber-600'
                  : !geo
                    ? 'text-rose-500'
                    : 'text-amber-600'
              }`}
            >
              {canTakePhoto ? (
                <Camera className="h-6 w-6" />
              ) : !geo ? (
                <Lock className="h-6 w-6" />
              ) : (
                <Ban className="h-6 w-6" />
              )}
            </div>
            <p className="text-xs font-bold text-slate-800">
              {isCompletedToday
                ? 'Presensi Hari Ini Sudah Lengkap'
                : canTakePhoto
                  ? `Buka Kamera Selfie (${absenType})`
                  : !geo
                    ? 'Kamera Terkunci (Wajib Izinkan GPS)'
                    : `Kamera Terkunci (Di Luar Radius: ${nearest?.distanceMeter ?? '-'}m)`}
            </p>
            <span className="text-[10px] text-slate-500 mt-0.5 block">
              {isCompletedToday
                ? 'Terima kasih, Anda sudah absen datang & pulang'
                : canTakePhoto
                  ? isDatang
                    ? 'Radius kantor valid • Klik untuk ambil foto & kirim otomatis'
                    : 'Bebas radius kantor • Klik untuk ambil foto selfie & pulang'
                  : !geo
                    ? 'Aktifkan GPS lalu tekan Perbarui Titik GPS'
                    : 'Wajib berada di dalam batas radius kantor resmi'}
            </span>
          </button>

          {previewUrl && (
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-slate-900">
              <img src={previewUrl} alt="Selfie Preview" className="w-full h-64 object-cover" />
            </div>
          )}
        </div>
      </div>

      {/* OVERLAY LOADING PROSES SUBMIT (Identik v1) */}
      {isSubmitting && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white p-5 rounded-3xl shadow-2xl flex flex-col items-center space-y-3 max-w-xs w-full text-center">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-slate-800">Menyimpan Presensi...</h4>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Mengunggah foto selfie &amp; memverifikasi titik lokasi
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CENTER NOTIFICATION MODAL (Identik showCenterAlertModal v1) */}
      {centerNotif && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-xs w-full p-5 text-center space-y-3">
            <div
              className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
                centerNotif.type === 'success'
                  ? 'bg-emerald-50 text-emerald-600'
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
    </>
  )
}
