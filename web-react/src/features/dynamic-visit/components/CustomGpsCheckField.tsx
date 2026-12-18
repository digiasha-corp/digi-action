import { useState } from 'react'
import { GpsRealtimeCheckBox } from '@/features/gps/components/GpsRealtimeCheckBox'
import {
  checkGpsRealtimeMcEasy,
  formatGpsDistanceLabel,
} from '@/features/gps/services/gpsMaintainService'
import type { McEasyCheckState } from '@/features/gps/types'
import { getCurrentPosition } from '@/lib/native'

export interface GpsCheckFieldValue {
  imei: string
  checked: boolean
  passed: boolean
  status: 'ONLINE' | 'OFFLINE' | 'UNKNOWN'
  battery: number | null
  distance_m: number | null
  gmaps_url: string
  warnings: string[]
  warning_confirmed: boolean
  summary: string
  raw_state?: McEasyCheckState
}

interface CustomGpsCheckFieldProps {
  label: string
  required: boolean
  helperText?: string
  defaultImei?: string
  isPreview?: boolean
  value: GpsCheckFieldValue | null
  onChange: (next: GpsCheckFieldValue) => void
}

const EMPTY_STATE: McEasyCheckState = {
  imei: '',
  checked: false,
  passed: false,
  warnings: [],
  data: null,
  distanceMeters: null,
}

function buildSummary(state: McEasyCheckState, imei: string, confirmed: boolean): string {
  const d = state.data
  if (!state.checked) return `Belum dicek (IMEI: ${imei || '-'})`
  if (!d) {
    return `IMEI ${imei || '-'} tidak ditemukan / gagal cek${confirmed ? ' (Dikonfirmasi)' : ''}`
  }
  const st = d.is_offline ? 'OFFLINE' : 'ONLINE'
  const bat = d.battery !== null ? `${d.battery}%` : 'N/A'
  const dist =
    state.distanceMeters !== null ? formatGpsDistanceLabel(state.distanceMeters) : 'N/A'
  const suffix = state.passed ? 'NORMAL' : confirmed ? 'PERINGATAN (Dikonfirmasi)' : 'PERINGATAN'
  return `${st} • Baterai ${bat} • Jarak ${dist} • ${suffix}`
}

export function CustomGpsCheckField({
  label,
  required,
  helperText,
  defaultImei = '',
  isPreview = false,
  value,
  onChange,
}: CustomGpsCheckFieldProps) {
  const cleanDefault =
    defaultImei && defaultImei !== '-' && defaultImei.toUpperCase() !== 'N/A'
      ? defaultImei.trim()
      : ''

  const [manualImei, setManualImei] = useState(value?.imei || cleanDefault)
  const [checking, setChecking] = useState(false)

  const activeImei = cleanDefault || manualImei.trim()
  const currentState: McEasyCheckState = value?.raw_state ?? {
    ...EMPTY_STATE,
    imei: activeImei,
    checked: Boolean(value?.checked),
    passed: Boolean(value?.passed),
    warnings: value?.warnings ?? [],
    distanceMeters: value?.distance_m ?? null,
  }
  const warningConfirmed = Boolean(value?.warning_confirmed)

  function emitValue(state: McEasyCheckState, imei: string, confirmed: boolean) {
    const d = state.data
    const gmapsUrl =
      d?.gmaps_url ||
      (typeof d?.latitude === 'number' && typeof d?.longitude === 'number'
        ? `https://www.google.com/maps?q=${d.latitude},${d.longitude}`
        : '')

    onChange({
      imei,
      checked: state.checked,
      passed: state.passed,
      status: d ? (d.is_offline ? 'OFFLINE' : 'ONLINE') : 'UNKNOWN',
      battery: d?.battery ?? null,
      distance_m: state.distanceMeters,
      gmaps_url: gmapsUrl,
      warnings: state.warnings,
      warning_confirmed: confirmed,
      summary: buildSummary(state, imei, confirmed),
      raw_state: state,
    })
  }

  async function handleCheckNow() {
    const targetImei = activeImei || (isPreview ? '353549092719001' : '')
    if (!targetImei) {
      alert('Nomor IMEI GPS belum tersedia. Masukkan IMEI terlebih dahulu.')
      return
    }

    setChecking(true)
    try {
      if (isPreview) {
        // Simulasi cepat di Live Preview Builder (tidak perlu endpoint serverless)
        const sampleState: McEasyCheckState = {
          imei: targetImei,
          checked: true,
          passed: true,
          warnings: [],
          distanceMeters: 24,
          data: {
            imei: targetImei,
            license_plate: 'PREVIEW-GPS',
            latitude: -6.175392,
            longitude: 106.827153,
            battery: 88,
            signal_strength: 4,
            is_offline: false,
            last_receive: new Date().toISOString(),
            last_packet: new Date().toISOString(),
            latest_status_alert: {
              alertType: 'Vehicle is back Online',
              date: new Date().toISOString(),
            },
            gmaps_url: 'https://www.google.com/maps?q=-6.175392,106.827153',
          },
        }
        emitValue(sampleState, targetImei, false)
        return
      }

      let userCoords: { lat: number; lng: number } | null = null
      try {
        const pos = await getCurrentPosition()
        userCoords = { lat: pos.latitude, lng: pos.longitude }
      } catch {
        // Lanjut cek McEasy meski GPS HP belum terkunci
      }

      const result = await checkGpsRealtimeMcEasy(targetImei, userCoords)
      emitValue(result, targetImei, false)
    } finally {
      setChecking(false)
    }
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-[11px] font-semibold text-slate-600">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
        {cleanDefault && (
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
            IMEI: {cleanDefault}
          </span>
        )}
      </div>

      {!cleanDefault && (
        <input
          type="text"
          value={manualImei}
          onChange={(e) => setManualImei(e.target.value)}
          placeholder="Masukkan Nomor IMEI GPS (otomatis terisi pada Mode Per-Fasilitas)..."
          className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs font-mono font-semibold text-slate-800 focus:bg-white focus:border-sky-600 outline-none"
        />
      )}

      <GpsRealtimeCheckBox
        imei={activeImei || (isPreview ? '353549092719001' : '-')}
        checking={checking}
        state={currentState}
        warningConfirmed={warningConfirmed}
        onWarningConfirmedChange={(confirmed) => emitValue(currentState, activeImei, confirmed)}
        onCheckNow={() => {
          void handleCheckNow()
        }}
      />

      {helperText && <p className="text-[10px] text-slate-400">{helperText}</p>}
    </div>
  )
}
