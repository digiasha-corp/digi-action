import type {
  NearestOfficeResult,
  SubmitAbsensiInput,
  SubmitAbsensiResult,
  WorkLocation,
} from '@/features/absensi/types'
import { SUPABASE_MEDIA_BUCKET, supabase } from '@/lib/supabase'

/** Hitung jarak antara dua titik koordinat dalam meter (Haversine) */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371e3
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2)
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}

export function resolveClientTimeZone(cabang: string, officeName: string): string {
  const text = `${cabang} ${officeName}`.toUpperCase()
  if (text.includes('JAYAPURA') || text.includes('PAPUA') || text.includes('AMBON') || text.includes('MALUKU')) {
    return 'Asia/Jayapura'
  }
  if (
    text.includes('MAKASSAR') ||
    text.includes('BALIKPAPAN') ||
    text.includes('BANJARMASIN') ||
    text.includes('SAMARINDA') ||
    text.includes('MANADO') ||
    text.includes('PALU') ||
    text.includes('KENDARI') ||
    text.includes('GORONTALO') ||
    text.includes('DENPASAR') ||
    text.includes('BALI') ||
    text.includes('MATARAM') ||
    text.includes('LOMBOK') ||
    text.includes('KUPANG') ||
    text.includes('SULAWESI') ||
    text.includes('KALIMANTAN') ||
    text.includes('NTB') ||
    text.includes('NTT')
  ) {
    return 'Asia/Makassar'
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
}

interface RawWorkLocationRow {
  id?: string
  location_id?: string
  nama_lokasi?: string
  name?: string
  office_name?: string
  lat?: number | string | null
  latitude?: number | string | null
  long?: number | string | null
  lng?: number | string | null
  longitude?: number | string | null
  radius_meter?: number | string | null
  max_radius?: number | string | null
}

export async function fetchWorkLocations(): Promise<WorkLocation[]> {
  const { data, error } = await supabase.from('hr_work_locations').select('*')
  if (error || !Array.isArray(data)) return []

  return (data as RawWorkLocationRow[])
    .map((row, idx): WorkLocation | null => {
      const lat = Number(row.lat ?? row.latitude)
      const long = Number(row.long ?? row.lng ?? row.longitude)
      if (!Number.isFinite(lat) || !Number.isFinite(long) || (lat === 0 && long === 0)) {
        return null
      }
      return {
        id: String(row.id || row.location_id || `LOC-${idx}`),
        name: String(row.nama_lokasi || row.name || row.office_name || 'Kantor'),
        lat,
        long,
        maxRadiusMeter: Number(row.radius_meter || row.max_radius || 100) || 100,
      }
    })
    .filter((item): item is WorkLocation => item !== null)
}

export function findNearestOffice(
  userLat: number,
  userLong: number,
  locations: WorkLocation[],
): NearestOfficeResult | null {
  if (locations.length === 0) return null

  let nearest: NearestOfficeResult | null = null
  for (const office of locations) {
    const distanceMeter = calculateDistanceMeters(userLat, userLong, office.lat, office.long)
    if (!nearest || distanceMeter < nearest.distanceMeter) {
      nearest = {
        office,
        distanceMeter,
        isInsideRadius: distanceMeter <= office.maxRadiusMeter,
      }
    }
  }
  return nearest
}

async function compressImageIfNeeded(file: File, maxDimension = 1280, quality = 0.8): Promise<Blob> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/')) {
    return file
  }
  try {
    const objectUrl = URL.createObjectURL(file)
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal memuat gambar'))
      el.src = objectUrl
    })
    URL.revokeObjectURL(objectUrl)

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height))
    const width = Math.round(img.width * scale)
    const height = Math.round(img.height * scale)

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    )
    return blob || file
  } catch {
    return file
  }
}

async function uploadSelfiePhoto(file: File, nip: string): Promise<string> {
  const safeNip = (nip || 'USER').replace(/[^a-zA-Z0-9_-]/g, '')
  const filePath = `absensi/ABS-${safeNip}-${Date.now()}.jpg`
  const compressedBlob = await compressImageIfNeeded(file)

  const { error: uploadError } = await supabase.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(filePath, compressedBlob, {
      contentType: 'image/jpeg',
      upsert: false,
    })

  if (uploadError) {
    throw new Error(`Gagal mengunggah foto selfie: ${uploadError.message}`)
  }

  const { data } = supabase.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(filePath)
  return data.publicUrl
}

/**
 * Kirim Presensi ke hr_absensi_log — mengikuti skema & aturan jam masuk 09:00 di app.js v1.
 */
export async function submitAbsensi(input: SubmitAbsensiInput): Promise<SubmitAbsensiResult> {
  const isDatang = input.jenisAbsen === 'Absen Datang'

  if (isDatang && input.distanceMeter > input.maxRadiusMeter) {
    return {
      success: false,
      message: `Lokasi Anda berada di luar radius kantor terdaftar (${input.distanceMeter} Meter / Maks ${input.maxRadiusMeter}m).`,
    }
  }

  const timeZone = resolveClientTimeZone(input.cabang, input.nearestOfficeName)
  const tzAbbr =
    timeZone === 'Asia/Jayapura' ? 'WIT' : timeZone === 'Asia/Makassar' ? 'WITA' : 'WIB'

  const now = new Date()
  const timeFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
  const [hourStr, minStr] = timeFormatter.format(now).split(':')
  const currentMinutes = parseInt(hourStr, 10) * 60 + parseInt(minStr, 10)
  const targetMinutes = 9 * 60 // Batas jam masuk 09:00

  const isLate = isDatang && currentMinutes > targetMinutes
  const lateMinutes = isLate ? currentMinutes - targetMinutes : 0
  const timeStr = `${hourStr}:${minStr} ${tzAbbr}`

  let statusKehadiran: 'TEPAT_WAKTU' | 'TERLAMBAT' | 'PULANG' = 'PULANG'
  let messageText = `Absensi Kepulangan Berhasil (${timeStr})`

  if (isDatang) {
    if (isLate) {
      statusKehadiran = 'TERLAMBAT'
      messageText = `Absensi Kedatangan Berhasil, Anda Terlambat ${lateMinutes} Menit (${timeStr})`
    } else {
      statusKehadiran = 'TEPAT_WAKTU'
      messageText = `Absensi Kedatangan Berhasil (Tepat Waktu - ${timeStr})`
    }
  }

  const absenId = `ABS-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  const selfieUrl = await uploadSelfiePhoto(input.selfieFile, input.nip)

  const insertPayload = {
    absen_id: absenId,
    timestamp: now.toISOString(),
    nip: input.nip || '-',
    nama_karyawan: input.nama || '-',
    jenis_absen: input.jenisAbsen,
    cabang: input.cabang || '-',
    lat: Number(input.lat || 0),
    long: Number(input.long || 0),
    nearest_office: input.nearestOfficeName || '-',
    distance_meter: input.distanceMeter,
    status_geofence: isDatang
      ? input.distanceMeter <= input.maxRadiusMeter
        ? 'VALID'
        : 'OUTSIDE_RADIUS'
      : 'BEBAS_RADIUS',
    menit_terlambat: lateMinutes,
    status_kehadiran: statusKehadiran,
    selfie_photo_url: selfieUrl,
  }

  const { error } = await supabase.from('hr_absensi_log').insert([insertPayload])
  if (error) {
    throw new Error(`Gagal menyimpan presensi ke database: ${error.message}`)
  }

  return {
    success: true,
    message: messageText,
    absenId,
    statusKehadiran,
  }
}
