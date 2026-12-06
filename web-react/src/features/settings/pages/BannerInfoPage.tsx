import { Megaphone } from 'lucide-react'
import { BannerSettingsTab } from '@/features/settings/components/BannerSettingsTab'

export function BannerInfoPage() {
  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white rounded-2xl p-4 shadow-sm border border-slate-700 flex justify-between items-center gap-2">
        <div className="min-w-0">
          <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded bg-teal-500/20 text-teal-300 border border-teal-500/30">
            Administrasi &amp; Sistem
          </span>
          <h3 className="text-sm sm:text-base font-bold mt-1 leading-tight truncate">
            Banner Info
          </h3>
          <p className="text-[11px] text-slate-300 truncate">
            Kelola Banner Slideshow, Informasi &amp; Pengumuman Halaman Home
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-teal-300 shrink-0">
          <Megaphone className="h-5 w-5" />
        </div>
      </div>

      <BannerSettingsTab />
    </div>
  )
}
