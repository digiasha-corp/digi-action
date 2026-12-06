import { CheckCircle2, Smartphone, ShieldCheck, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/Card'
import { platform } from '@/lib/platform'
import { SUPABASE_MEDIA_BUCKET } from '@/lib/supabase'

export function DashboardPage() {
  const isEnvConfigured = Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Digi Action v2 (React)</h1>
          <p className="text-xs text-slate-500">
            Fondasi Fase 0 — Standar Ekosistem DigiasHa (Web + Safari iPhone + Capacitor APK)
          </p>
        </div>
        <Badge tone="success">Fase 0 Ready</Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Smartphone className="h-4 w-4 text-indigo-600" />
              Platform Runtime
            </CardTitle>
          </CardHeader>
          <p className="text-lg font-bold capitalize text-slate-900">
            {platform.getPlatform()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {platform.isNative()
              ? 'Berjalan dalam Native Capacitor'
              : platform.isIOSBrowser()
                ? 'Safari / Browser iOS'
                : 'Browser Web'}
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Koneksi Supabase
            </CardTitle>
          </CardHeader>
          <div className="flex items-center gap-2">
            <Badge tone={isEnvConfigured ? 'success' : 'warning'}>
              {isEnvConfigured ? 'Configured (.env)' : 'Belum diset'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Bucket: <code className="font-mono text-slate-700">{SUPABASE_MEDIA_BUCKET}</code>
          </p>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-indigo-600" />
              Arsitektur
            </CardTitle>
          </CardHeader>
          <p className="text-sm font-semibold text-slate-900">Feature-Based Modular</p>
          <p className="text-xs text-slate-500 mt-1">
            Single Native Adapter di <code className="font-mono">src/lib/native/</code>
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Status Fondasi Fase 0</CardTitle>
        </CardHeader>
        <ul className="space-y-2 text-sm text-slate-700">
          {[
            'Vite + React + TypeScript + Tailwind CSS v4 terpasang',
            'React Router + TanStack Query + Supabase Client siap',
            'Layout responsif (Sidebar Desktop + BottomNav Mobile + Safe-Area Safari iOS)',
            'Single Native Adapter (Kamera, GPS, Share/PDF) siap untuk Web & Capacitor APK',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}
