import { Smartphone } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/app/layouts/AppShell'
import { Card, CardTitle } from '@/components/ui/Card'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage'
import { MenuPage } from '@/features/dashboard/pages/MenuPage'
import { ProfilePage } from '@/features/profile/pages/ProfilePage'
import { platform } from '@/lib/platform'

function PlaceholderModule({ title }: { title: string }) {
  return (
    <Card className="rounded-3xl">
      <CardTitle>{title}</CardTitle>
      <p className="text-xs sm:text-sm text-slate-500 mt-1">
        Modul ini sedang dalam antrean migrasi Fase 2–3 sesuai Roadmap Digi-Action v2.
      </p>
    </Card>
  )
}

function AbsensiRoutePlaceholder() {
  const isNative = platform.isNative()

  return (
    <>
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
      <div className={isNative ? 'block' : 'block md:hidden'}>
        <PlaceholderModule title="Presensi Kehadiran" />
      </div>
    </>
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
          <Route path="/absensi" element={<AbsensiRoutePlaceholder />} />
          <Route path="/priority" element={<PlaceholderModule title="Priority FAC" />} />
          <Route path="/visit" element={<PlaceholderModule title="Form Visit FAC" />} />
          <Route path="/priority_md" element={<PlaceholderModule title="Priority Visit MD" />} />
          <Route path="/visit_md" element={<PlaceholderModule title="Form Visit MD" />} />
          <Route path="/pipeline" element={<PlaceholderModule title="Pipeline Onboarding" />} />
          <Route path="/gps" element={<PlaceholderModule title="GPS Maintenance" />} />
          <Route path="/fac" element={<PlaceholderModule title="Report GPS" />} />
          <Route path="/assignment" element={<PlaceholderModule title="Assign Concern Visit" />} />
          <Route path="/history" element={<PlaceholderModule title="Riwayat Aktivitas PIC" />} />
          <Route path="/laporan_activity" element={<PlaceholderModule title="Laporan Activity" />} />
          <Route path="/izin" element={<PlaceholderModule title="Pengajuan Izin" />} />
          <Route path="/persetujuan" element={<PlaceholderModule title="Pusat Persetujuan" />} />
          <Route path="/rekap_absen" element={<PlaceholderModule title="Rekap Presensi" />} />
          <Route path="/rekap_tim" element={<PlaceholderModule title="Presensi Tim" />} />
          <Route path="/slip_gaji" element={<PlaceholderModule title="E-Slip Gaji Karyawan" />} />
          <Route path="/personalia" element={<PlaceholderModule title="Data Karyawan & Personalia" />} />
          <Route path="/ketentuan" element={<PlaceholderModule title="Ketentuan & SOP" />} />
          <Route path="/support/:type" element={<PlaceholderModule title="Layanan & Support Karyawan" />} />
          <Route path="/cover_area_management" element={<PlaceholderModule title="Manajemen Cover Area" />} />
          <Route path="/sop_management" element={<PlaceholderModule title="SOP Management" />} />
          <Route path="/organization_setting" element={<PlaceholderModule title="Organization Setting" />} />
          <Route path="/settings" element={<PlaceholderModule title="In-App Management" />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
