import {
  Building2,
  KeyRound,
  Layers,
  MapPin,
  Network,
  UserCog,
} from 'lucide-react'
import { useState } from 'react'
import { JobPositionTab } from '@/features/organization/components/JobPositionTab'
import { MasterLevelTab } from '@/features/organization/components/MasterLevelTab'
import { OrgChartTab } from '@/features/organization/components/OrgChartTab'
import { OrgUnitTab } from '@/features/organization/components/OrgUnitTab'
import { SsoIntegrationTab } from '@/features/organization/components/SsoIntegrationTab'
import { WorkLocationTab } from '@/features/organization/components/WorkLocationTab'

type OrgTabId = 'unit' | 'position' | 'level' | 'chart' | 'workloc' | 'sso'

const TABS: { id: OrgTabId; label: string; icon: typeof Building2; activeIconColor: string }[] = [
  { id: 'unit', label: 'Unit Organisasi', icon: Building2, activeIconColor: 'text-indigo-600' },
  { id: 'position', label: 'Master Jabatan', icon: UserCog, activeIconColor: 'text-indigo-600' },
  { id: 'level', label: 'Master Level (Grade)', icon: Layers, activeIconColor: 'text-indigo-600' },
  { id: 'chart', label: 'Bagan Visual', icon: Network, activeIconColor: 'text-indigo-600' },
  { id: 'workloc', label: 'Work Location', icon: MapPin, activeIconColor: 'text-emerald-600' },
  { id: 'sso', label: 'Integrasi SSO', icon: KeyRound, activeIconColor: 'text-amber-600' },
]

export function OrganizationSettingPage() {
  const [activeTab, setActiveTab] = useState<OrgTabId>('unit')

  return (
    <div className="space-y-4">
      {/* Header Modul Organization Setting — identik screens/organization_setting.html */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-700/80 flex justify-between items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            <span className="px-2.5 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded-full bg-indigo-500/25 text-indigo-300 border border-indigo-500/40">
              Core HR &amp; SSO Hub
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Digiasha Ecosystem
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black mt-1.5 leading-tight truncate">
            Organization Setting
          </h3>
          <p className="text-[11px] text-slate-300 truncate mt-0.5">
            Kelola Struktur Hirarki, Tempat Kerja Fisik, Matriks Akses &amp; SSO Terpusat
          </p>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-indigo-300 shrink-0 border border-white/10 shadow-inner">
          <Network className="h-5 w-5" />
        </div>
      </div>

      {/* Navigasi 6 Tab */}
      <div className="flex space-x-1.5 p-1.5 bg-slate-200/90 rounded-2xl text-xs font-bold overflow-x-auto shadow-inner">
        {TABS.map(({ id, label, icon: Icon, activeIconColor }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`py-2 px-3.5 rounded-xl transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-indigo-700 shadow-sm border border-slate-200/80 font-bold'
                  : 'text-slate-600 hover:text-slate-900 font-bold'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${isActive ? activeIconColor : 'text-slate-500'}`} />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {/* Konten Tab Aktif */}
      {activeTab === 'unit' && <OrgUnitTab />}
      {activeTab === 'position' && <JobPositionTab />}
      {activeTab === 'level' && <MasterLevelTab />}
      {activeTab === 'chart' && <OrgChartTab />}
      {activeTab === 'workloc' && <WorkLocationTab />}
      {activeTab === 'sso' && <SsoIntegrationTab />}
    </div>
  )
}
