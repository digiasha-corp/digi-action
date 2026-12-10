import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  Radio,
  Search,
} from 'lucide-react'
import {
  formatGpsDistanceLabel,
  formatGpsTimeWib,
} from '@/features/gps/services/gpsMaintainService'
import type { McEasyCheckState } from '@/features/gps/types'

interface GpsRealtimeCheckBoxProps {
  imei: string
  checking: boolean
  state: McEasyCheckState
  warningConfirmed: boolean
  onWarningConfirmedChange: (val: boolean) => void
  onCheckNow: () => void
}

export function GpsRealtimeCheckBox({
  imei,
  checking,
  state,
  warningConfirmed,
  onWarningConfirmedChange,
  onCheckNow,
}: GpsRealtimeCheckBoxProps) {
  const d = state.data
  const distOk = state.distanceMeters !== null && state.distanceMeters <= 100
  const onlineOk = d ? !d.is_offline : false
  const batOk = d !== null && d.battery !== null && d.battery >= 30
  const isBatteryFull = d !== null && d.battery !== null && d.battery >= 80
  const gmapsLink =
    d?.gmaps_url ||
    (typeof d?.latitude === 'number' && typeof d?.longitude === 'number'
      ? `https://www.google.com/maps?q=${d.latitude},${d.longitude}`
      : '')

  return (
    <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <span className="w-6 h-6 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0">
            <Radio className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-slate-800 leading-tight">
              Cek Status GPS Real-Time (McEasy)
            </p>
            <p className="text-[10px] text-slate-500">
              Validasi jarak &lt; 100m, status online, dan baterai ≥ 30%
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={checking}
          onClick={onCheckNow}
          className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white text-[11px] font-bold shadow-xs flex items-center space-x-1.5 shrink-0 transition cursor-pointer"
        >
          {checking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Search className="h-3.5 w-3.5" />
          )}
          <span>{checking ? 'Mengecek...' : 'Cek GPS'}</span>
        </button>
      </div>

      {checking && (
        <div className="p-3 rounded-xl bg-white border border-sky-200 flex items-center space-x-2.5 text-xs text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-sky-600 shrink-0" />
          <span>
            Menghubungi server McEasy secara real-time untuk IMEI{' '}
            <b className="font-mono">{imei}</b>...
          </span>
        </div>
      )}

      {!checking && state.checked && !d && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 space-y-2">
          <div className="flex items-center space-x-2 text-rose-800 font-bold text-xs">
            <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            <span>
              {state.errorMessage
                ? 'Gagal Cek Status GPS'
                : 'Peringatan: IMEI Tidak Ditemukan di McEasy'}
            </span>
          </div>
          <ul className="list-disc pl-4 text-[11px] text-rose-700 space-y-0.5">
            {state.warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
          <label className="flex items-start space-x-2 pt-1.5 border-t border-rose-200 cursor-pointer">
            <input
              type="checkbox"
              checked={warningConfirmed}
              onChange={(e) => onWarningConfirmedChange(e.target.checked)}
              className="mt-0.5 rounded accent-rose-600"
            />
            <span className="text-[11px] font-semibold text-rose-900">
              Saya memahami peringatan di atas dan yakin tetap menggunakan GPS ini.
            </span>
          </label>
        </div>
      )}

      {!checking && state.checked && d && (
        <div
          className={`rounded-xl border overflow-hidden shadow-xs bg-white ${
            state.passed ? 'border-emerald-300' : 'border-amber-300'
          }`}
        >
          <div
            className={`px-3 py-2 flex items-center justify-between text-[11px] font-bold text-white ${
              state.passed ? 'bg-emerald-600' : 'bg-amber-600'
            }`}
          >
            <span className="flex items-center space-x-1.5">
              {state.passed ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {state.passed
                  ? 'GPS SIAP DIGUNAKAN — SEMUA PARAMETER NORMAL'
                  : 'PERINGATAN STATUS GPS — PERLU KONFIRMASI'}
              </span>
            </span>
            <span className="text-[10px] opacity-90 font-mono">
              {d.license_plate || d.imei}
            </span>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div
                className={`p-2 rounded-xl border ${
                  distOk ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                }`}
              >
                <p className="text-[10px] font-semibold text-slate-500">Jarak Lokasi</p>
                <p
                  className={`text-xs font-extrabold mt-0.5 ${
                    distOk ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {state.distanceMeters !== null
                    ? formatGpsDistanceLabel(state.distanceMeters)
                    : 'N/A'}
                </p>
                <p
                  className={`text-[9px] font-bold mt-0.5 ${
                    distOk ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {distOk ? '✓ < 100m' : '✗ > 100m / N/A'}
                </p>
              </div>

              <div
                className={`p-2 rounded-xl border ${
                  onlineOk ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                }`}
              >
                <p className="text-[10px] font-semibold text-slate-500">Status GPS</p>
                <p
                  className={`text-xs font-extrabold mt-0.5 ${
                    onlineOk ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {onlineOk ? 'ONLINE' : 'OFFLINE'}
                </p>
                <p
                  className={`text-[9px] font-bold mt-0.5 ${
                    onlineOk ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {onlineOk ? '✓ Hidup' : '✗ Offline Alert'}
                </p>
              </div>

              <div
                className={`p-2 rounded-xl border ${
                  batOk ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                }`}
              >
                <p className="text-[10px] font-semibold text-slate-500">Baterai</p>
                <p
                  className={`text-xs font-extrabold mt-0.5 ${
                    batOk ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {d.battery !== null ? `${d.battery}%` : 'N/A'}
                </p>
                <p
                  className={`text-[9px] font-bold mt-0.5 ${
                    batOk ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {isBatteryFull
                    ? '✓ Penuh'
                    : batOk
                      ? '✓ Cukup (≥30%)'
                      : '✗ Lemah (<30%)'}
                </p>
              </div>
            </div>

            <div className="text-[10px] text-slate-600 bg-slate-50 rounded-lg p-2 space-y-1 border border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span>
                  Komunikasi GSM:{' '}
                  <b>{formatGpsTimeWib(d.last_receive || d.last_packet)}</b>
                </span>
                <span>
                  Sinyal GSM: <b>{d.signal_strength ?? '-'}/5</b>
                </span>
              </div>
              {d.last_packet && (
                <div className="text-slate-500">
                  Titik Satelit Terakhir: <b>{formatGpsTimeWib(d.last_packet)}</b>
                </div>
              )}
              {d.latest_status_alert && (
                <div className="text-slate-500">
                  Alert Terakhir: <b>{d.latest_status_alert.alertType}</b> (
                  {formatGpsTimeWib(d.latest_status_alert.date)})
                </div>
              )}
              {gmapsLink && (
                <div className="pt-0.5">
                  <a
                    href={gmapsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1 text-sky-700 hover:text-sky-900 font-bold underline"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>Lihat Posisi GPS di Google Maps</span>
                  </a>
                </div>
              )}
            </div>

            {state.warnings.length > 0 && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                <p className="text-[11px] font-bold text-rose-800 flex items-center space-x-1.5">
                  <AlertCircle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                  <span>Detail Peringatan Spesifik:</span>
                </p>
                <ul className="list-disc pl-4 text-[11px] text-rose-700 space-y-0.5">
                  {state.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
                <label className="flex items-start space-x-2 pt-1.5 border-t border-rose-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={warningConfirmed}
                    onChange={(e) => onWarningConfirmedChange(e.target.checked)}
                    className="mt-0.5 rounded accent-rose-600"
                  />
                  <span className="text-[11px] font-semibold text-rose-900">
                    Saya memahami peringatan di atas dan yakin tetap akan menggunakan GPS ini.
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
