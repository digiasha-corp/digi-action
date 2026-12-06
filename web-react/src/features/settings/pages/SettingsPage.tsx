import { Megaphone, SatelliteDish, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { BannerSettingsTab } from '@/features/settings/components/BannerSettingsTab'
import { GpsStockTab } from '@/features/settings/components/GpsStockTab'

type SettingsTab = 'banner' | 'gps'

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>('banner')

  return (
    <div className="space-y-4">
      {/* Header Modul Pengaturan */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-4 shadow-sm border border-slate-700 flex justify-between items-center gap-2">
        <div className="min-w-0">
          <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            Super Admin
          </span>
          <h3 className="text-sm sm:text-base font-bold mt-1 leading-tight truncate">
            In-App Management
          </h3>
          <p className="text-[11px] text-slate-300 truncate">
            Kelola Banner Informasi &amp; Inventori Stok GPS
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-indigo-300 shrink-0">
          <SlidersHorizontal className="h-5 w-5" />
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex space-x-1.5 p-1 bg-slate-200/80 rounded-2xl text-xs font-bold overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('banner')}
          className={`flex-1 py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'banner'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900 font-bold'
          }`}
        >
          <Megaphone className="h-3.5 w-3.5 text-teal-600" />
          <span>Banner Info</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('gps')}
          className={`flex-1 py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'gps'
              ? 'bg-white text-slate-900 shadow-sm font-bold'
              : 'text-slate-600 hover:text-slate-900 font-bold'
          }`}
        >
          <SatelliteDish className="h-3.5 w-3.5 text-cyan-600" />
          <span>Stok GPS</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'banner' ? <BannerSettingsTab /> : <GpsStockTab />}
    </div>
  )
}
