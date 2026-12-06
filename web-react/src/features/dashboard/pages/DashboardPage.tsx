import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { BannerCarousel } from '@/features/dashboard/components/BannerCarousel'
import { MainMenuSection } from '@/features/dashboard/components/MainMenuSection'
import { PresensiBanner } from '@/features/dashboard/components/PresensiBanner'
import { usePinnedMenus } from '@/features/dashboard/hooks/usePinnedMenus'
import {
  DEFAULT_BANNER_SLIDES,
  fetchBannerSlides,
  fetchPendingApprovalCount,
  fetchTodayAbsenStatus,
} from '@/features/dashboard/services/dashboardService'

/**
 * Halaman Home (3 Segmen):
 * 1) Presensi (Hanya tampil di Mobile / Native APK)
 * 2) Informasi & Pengumuman (Carousel)
 * 3) Main Menu (Menu favorit pilihan user, tersinkron ke Supabase)
 */
export function DashboardPage() {
  const { user, permissions } = useAuth()
  const userKey = user?.nip || user?.id || 'default'

  const { pinnedKeys, pinnedItems, isSaving, toggleMenu, resetDefaults } = usePinnedMenus(
    user,
    permissions,
  )

  const { data: slides = DEFAULT_BANNER_SLIDES } = useQuery({
    queryKey: ['dashboard-banners'],
    queryFn: fetchBannerSlides,
  })

  const { data: absenStatus = 'BELUM_ABSEN' } = useQuery({
    queryKey: ['dashboard-absen-status', userKey],
    queryFn: () => fetchTodayAbsenStatus(user!),
    enabled: Boolean(user),
  })

  const canApprove = permissions.includes('persetujuan')
  const { data: pendingApprovalCount = 0 } = useQuery({
    queryKey: ['dashboard-pending-approvals', user?.nip],
    queryFn: () => fetchPendingApprovalCount(user?.nip ?? null),
    enabled: Boolean(user?.nip) && canApprove,
  })

  return (
    <div className="space-y-4">
      {/* 1. BAR PRESENSI CEPAT (Mobile & Native APK Only) */}
      <PresensiBanner status={absenStatus} />

      {/* 2. INFORMASI & PENGUMUMAN */}
      <BannerCarousel slides={slides} />

      {/* 3. MAIN MENU (PILIHAN USER) */}
      <MainMenuSection
        pinnedItems={pinnedItems}
        pinnedKeys={pinnedKeys}
        allowedKeys={permissions}
        pendingApprovalCount={pendingApprovalCount}
        isSaving={isSaving}
        onToggleMenu={toggleMenu}
        onResetDefaults={resetDefaults}
      />
    </div>
  )
}
