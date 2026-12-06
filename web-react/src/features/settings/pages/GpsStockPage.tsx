import { SatelliteDish } from 'lucide-react'
import { GpsStockTab } from '@/features/settings/components/GpsStockTab'

export function GpsStockPage() {
  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 text-white rounded-2xl p-4 shadow-sm border border-slate-700 flex justify-between items-center gap-2">
        <div className="min-w-0">
          <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
            Administrasi &amp; Sistem
          </span>
          <h3 className="text-sm sm:text-base font-bold mt-1 leading-tight truncate">
            Stok GPS
          </h3>
          <p className="text-[11px] text-slate-300 truncate">
            Kelola Inventori IMEI GPS, Status Perangkat &amp; Transfer Work Location
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-cyan-300 shrink-0">
          <SatelliteDish className="h-5 w-5" />
        </div>
      </div>

      <GpsStockTab />
    </div>
  )
}
