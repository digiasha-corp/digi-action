import { platform } from '@/lib/platform'

export interface GeoCoordinates {
  latitude: number
  longitude: number
  accuracy: number
  timestamp: number
}

export interface GeoOptions {
  enableHighAccuracy?: boolean
  timeoutMs?: number
}

/**
 * Single Native Adapter untuk GPS / Geolocation.
 * - Web / Safari iPhone: navigator.geolocation
 * - Capacitor APK (Fase 4): cukup sambungkan @capacitor/geolocation di sini tanpa mengubah fitur.
 */
export async function getCurrentPosition(
  options: GeoOptions = {},
): Promise<GeoCoordinates> {
  const { enableHighAccuracy = true, timeoutMs = 15000 } = options

  if (platform.isNative()) {
    // TODO(Fase 4 - Capacitor): Integrasikan @capacitor/geolocation di sini
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    throw new Error('Perangkat ini tidak mendukung layanan lokasi (GPS).')
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        })
      },
      (error) => {
        const messageMap: Record<number, string> = {
          1: 'Izin lokasi ditolak. Mohon aktifkan izin GPS untuk Digi Action.',
          2: 'Informasi lokasi tidak tersedia. Pastikan GPS perangkat aktif.',
          3: 'Waktu pencarian lokasi habis. Silakan coba lagi di area terbuka.',
        }
        reject(new Error(messageMap[error.code] || error.message))
      },
      {
        enableHighAccuracy,
        timeout: timeoutMs,
        maximumAge: 0,
      },
    )
  })
}
