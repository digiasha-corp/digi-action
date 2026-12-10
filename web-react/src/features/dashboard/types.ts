import type { LucideIcon } from 'lucide-react'

export type TodayAbsenStatus = 'BELUM_ABSEN' | 'SUDAH_DATANG' | 'SUDAH_PULANG'

export interface BannerSlide {
  banner_id: string
  title: string
  description: string
  image_url: string
  tag: string
  tag_bg: string
}

export interface DashboardMenuItem {
  key: string
  label: string
  subtitle: string
  to: string
  icon: LucideIcon
  gradientClass: string
  hoverBgClass: string
  hoverTextClass: string
  underConstruction?: boolean
}

export interface DashboardMenuGroup {
  id: string
  title: string
  badgeText: string
  accentBarClass: string
  badgeClass: string
  items: DashboardMenuItem[]
}
