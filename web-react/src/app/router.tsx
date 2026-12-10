import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/app/layouts/AppShell'
import { Card, CardTitle } from '@/components/ui/Card'
import { AbsensiPage } from '@/features/absensi/pages/AbsensiPage'
import { HistoryPage } from '@/features/activity/pages/HistoryPage'
import { LaporanActivityPage } from '@/features/activity/pages/LaporanActivityPage'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { CoverAreaPage } from '@/features/cover-area/pages/CoverAreaPage'
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage'
import { MenuPage } from '@/features/dashboard/pages/MenuPage'
import { DynamicVisitPage } from '@/features/dynamic-visit/pages/DynamicVisitPage'
import { VisitFormBuilderPage } from '@/features/dynamic-visit/pages/VisitFormBuilderPage'
import { PriorityFacPage } from '@/features/fac-visit/pages/PriorityFacPage'
import { VisitFacPage } from '@/features/fac-visit/pages/VisitFacPage'
import { FacReportGpsPage } from '@/features/gps/pages/FacReportGpsPage'
import { GpsMaintainPage } from '@/features/gps/pages/GpsMaintainPage'
import { IzinPage } from '@/features/izin/pages/IzinPage'
import { PriorityMdPage } from '@/features/md-visit/pages/PriorityMdPage'
import { VisitMdPage } from '@/features/md-visit/pages/VisitMdPage'
import { OrganizationSettingPage } from '@/features/organization/pages/OrganizationSettingPage'
import { PersonaliaPage } from '@/features/personalia/pages/PersonaliaPage'
import { PersetujuanPage } from '@/features/persetujuan/pages/PersetujuanPage'
import { ProfilePage } from '@/features/profile/pages/ProfilePage'
import { RekapAbsenPage } from '@/features/rekap/pages/RekapAbsenPage'
import { RekapTimPage } from '@/features/rekap/pages/RekapTimPage'
import { BannerInfoPage } from '@/features/settings/pages/BannerInfoPage'
import { GpsStockPage } from '@/features/settings/pages/GpsStockPage'
import { KetentuanPage } from '@/features/sop/pages/KetentuanPage'
import { SopManagementPage } from '@/features/sop/pages/SopManagementPage'

function PlaceholderModule({ title }: { title: string }) {
  return (
    <Card className="rounded-3xl">
      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-extrabold uppercase mb-2">
        Under Construction
      </div>
      <CardTitle>{title}</CardTitle>
      <p className="text-xs sm:text-sm text-slate-500 mt-1">
        Modul ini sedang dalam tahap pengembangan (Under Construction) dan akan segera tersedia.
      </p>
    </Card>
  )
}

function ProtectedShell() {
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }
  return <AppShell />
}

function PublicOnlyLogin() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }
  return <LoginPage />
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<PublicOnlyLogin />} />

        <Route element={<ProtectedShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/absensi" element={<AbsensiPage />} />
          <Route path="/priority" element={<PriorityFacPage />} />
          <Route path="/visit" element={<VisitFacPage />} />
          <Route path="/visit_dynamic" element={<DynamicVisitPage />} />
          <Route path="/visit_form_builder" element={<VisitFormBuilderPage />} />
          <Route path="/priority_md" element={<PriorityMdPage />} />
          <Route path="/visit_md" element={<VisitMdPage />} />
          <Route path="/pipeline" element={<PlaceholderModule title="Pipeline Onboarding" />} />
          <Route path="/gps" element={<GpsMaintainPage />} />
          <Route path="/fac" element={<FacReportGpsPage />} />
          <Route path="/assignment" element={<PlaceholderModule title="Assign Concern Visit" />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/laporan_activity" element={<LaporanActivityPage />} />
          <Route path="/izin" element={<IzinPage />} />
          <Route path="/persetujuan" element={<PersetujuanPage />} />
          <Route path="/rekap_absen" element={<RekapAbsenPage />} />
          <Route path="/rekap_tim" element={<RekapTimPage />} />
          <Route path="/slip_gaji" element={<PlaceholderModule title="E-Slip Gaji Karyawan" />} />
          <Route path="/personalia" element={<PersonaliaPage />} />
          <Route path="/ketentuan" element={<KetentuanPage />} />
          <Route path="/support/:type" element={<PlaceholderModule title="Layanan & Support Karyawan" />} />
          <Route path="/cover_area_management" element={<CoverAreaPage />} />
          <Route path="/sop_management" element={<SopManagementPage />} />
          <Route path="/organization_setting" element={<OrganizationSettingPage />} />
          <Route path="/banner_info" element={<BannerInfoPage />} />
          <Route path="/stok_gps" element={<GpsStockPage />} />
          <Route path="/settings" element={<Navigate to="/banner_info" replace />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
