import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/app/layouts/AppShell'
import { Card, CardTitle } from '@/components/ui/Card'
import { DashboardPage } from '@/features/dashboard/pages/DashboardPage'

function PlaceholderModule({ title }: { title: string }) {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      <p className="text-sm text-slate-500 mt-1">
        Modul ini akan dimigrasi pada Fase 1–2 sesuai Roadmap Migrasi Digi-Action.
      </p>
    </Card>
  )
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/absensi" element={<PlaceholderModule title="Absensi" />} />
          <Route path="/visit" element={<PlaceholderModule title="Visit & Kunjungan" />} />
          <Route path="/profile" element={<PlaceholderModule title="Profil Karyawan" />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
