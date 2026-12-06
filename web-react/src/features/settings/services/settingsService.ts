import type { AnnouncementBanner, GpsDevice } from '@/features/settings/types'
import { SUPABASE_MEDIA_BUCKET, supabase } from '@/lib/supabase'

export async function fetchAllBanners(): Promise<AnnouncementBanner[]> {
  const { data, error } = await supabase
    .from('m_announcement')
    .select('*')
    .order('order_seq', { ascending: true })

  if (error || !Array.isArray(data)) return []

  return data.map((row) => ({
    banner_id: String(row.banner_id || ''),
    title: String(row.title || ''),
    description: String(row.description || ''),
    image_url: String(row.image_url || ''),
    order_seq: Number(row.order_seq || 1),
    is_active: row.is_active !== false && String(row.is_active) !== 'false',
    updated_at: (row.updated_at as string | null) ?? null,
  }))
}

async function compressBannerImage(file: File, maxWidth = 1200, quality = 0.85): Promise<Blob> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/')) return file
  try {
    const objectUrl = URL.createObjectURL(file)
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal memuat gambar'))
      el.src = objectUrl
    })
    URL.revokeObjectURL(objectUrl)

    const scale = Math.min(1, maxWidth / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    )
    return blob || file
  } catch {
    return file
  }
}

export async function uploadBannerImage(file: File): Promise<string> {
  const blob = await compressBannerImage(file)
  const filePath = `banners/banner_${Date.now()}.jpg`

  const { error } = await supabase.storage.from(SUPABASE_MEDIA_BUCKET).upload(filePath, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  })
  if (error) {
    throw new Error(`Gagal mengunggah foto banner: ${error.message}`)
  }

  const { data } = supabase.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(filePath)
  return data.publicUrl
}

export async function saveBanner(banner: Omit<AnnouncementBanner, 'updated_at'>): Promise<void> {
  const payload = {
    banner_id: banner.banner_id || `BNR-${Date.now().toString().slice(-6)}`,
    title: banner.title.trim(),
    description: banner.description.trim(),
    image_url: banner.image_url.trim(),
    order_seq: banner.order_seq || 1,
    is_active: banner.is_active,
    updated_at: new Date().toISOString(),
  }

  const { error } = await supabase.from('m_announcement').upsert([payload])
  if (error) throw new Error(error.message)
}

export async function deleteBanner(bannerId: string): Promise<void> {
  const { error } = await supabase.from('m_announcement').delete().eq('banner_id', bannerId)
  if (error) throw new Error(error.message)
}

export async function fetchGpsDevices(): Promise<GpsDevice[]> {
  const { data, error } = await supabase
    .from('gps_devices')
    .select('*')
    .order('last_updated', { ascending: false })

  if (error || !Array.isArray(data)) return []
  return data.map((row) => ({
    imei: String(row.imei || ''),
    status_device: String(row.status_device || 'TERSEDIA'),
    posisi_stock: (row.posisi_stock as string | null) ?? 'Head Office',
    last_updated: (row.last_updated as string | null) ?? null,
  }))
}

export async function addGpsDevice(imei: string, posisiStock: string): Promise<void> {
  const cleanImei = imei.trim()
  if (!cleanImei) throw new Error('Nomor IMEI GPS wajib diisi!')

  const { error } = await supabase.from('gps_devices').upsert(
    {
      imei: cleanImei,
      status_device: 'TERSEDIA',
      posisi_stock: posisiStock,
      last_updated: new Date().toISOString(),
    },
    { onConflict: 'imei' },
  )

  if (error) throw new Error(error.message)
}

export async function transferGpsDevice(
  imei: string,
  posisiStock: string,
  statusDevice: string,
): Promise<void> {
  const { error } = await supabase
    .from('gps_devices')
    .update({
      posisi_stock: posisiStock,
      status_device: statusDevice,
      last_updated: new Date().toISOString(),
    })
    .eq('imei', imei)

  if (error) throw new Error(error.message)
}
