export interface AnnouncementBanner {
  banner_id: string
  title: string
  description: string
  image_url: string
  order_seq: number
  is_active: boolean
  updated_at?: string | null
}

export interface GpsDevice {
  imei: string
  status_device: string
  posisi_stock: string | null
  last_updated?: string | null
}
