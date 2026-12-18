import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Layers, MapPin, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { PicAssignmentTab } from '@/features/cover-area/components/PicAssignmentTab'
import { SetupAreaTab } from '@/features/cover-area/components/SetupAreaTab'
import {
  fetchCoverAreas,
  fetchDealersForCoverArea,
  fetchPicEmployees,
} from '@/features/cover-area/services/coverAreaService'
import { fetchOrgUnits } from '@/features/organization/services/organizationService'

type CoverAreaTab = 'setup' | 'pic'

export function CoverAreaPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<CoverAreaTab>('setup')

  const {
    data: areaRes = { areas: [], multiPicTableReady: true },
    isLoading: areasLoading,
  } = useQuery({
    queryKey: ['cover-areas'],
    queryFn: fetchCoverAreas,
  })
  const areas = areaRes.areas
  const multiPicTableReady = areaRes.multiPicTableReady
  const { data: dealers = [] } = useQuery({
    queryKey: ['cover-area-dealers'],
    queryFn: fetchDealersForCoverArea,
  })
  const { data: employees = [] } = useQuery({
    queryKey: ['cover-area-employees'],
    queryFn: fetchPicEmployees,
  })
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })

  return (
    <div className="space-y-4">
      {/* Header Modul Manajemen Cover Area — identik index.html v1 */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-700/80 flex justify-between items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            <span className="px-2.5 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
              Operasional Lapangan
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-white/10 text-slate-200 border border-white/10">
              Cabang: {user?.cabang || '-'}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black mt-1.5 leading-tight truncate">
            Manajemen Cover Area
          </h3>
          <p className="text-[11px] text-slate-300 truncate mt-0.5">
            Bagi wilayah cabang, kelompokkan mitra &amp; tugaskan PIC lapangan
          </p>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-teal-300 shrink-0 border border-white/10 shadow-inner">
          <MapPin className="h-5 w-5" />
        </div>
      </div>

      {!multiPicTableReady && (
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 flex items-start gap-2.5">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Tabel Multi-PIC Cover Area Belum Aktif di Supabase</p>
            <p className="text-[11px] text-amber-900">
              Jalankan file SQL{' '}
              <code className="px-1.5 py-0.5 bg-amber-100 rounded font-mono font-bold">
                supabase/45_cover_area_multi_pic.sql
              </code>{' '}
              di Supabase SQL Editor untuk mengaktifkan penugasan Multi-PIC lintas jabatan (data lama
              FAC &amp; MD otomatis dimigrasikan).
            </p>
          </div>
        </div>
      )}

      {/* Navigasi 2 Tab */}
      <div className="flex space-x-1.5 p-1.5 bg-slate-200/90 rounded-2xl text-xs font-bold shadow-inner">
        <button
          type="button"
          onClick={() => setActiveTab('setup')}
          className={`flex-1 py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'setup'
              ? 'bg-white text-teal-800 shadow-sm border border-slate-200 font-bold'
              : 'text-slate-600 hover:text-slate-900 font-bold'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-teal-600" />
          <span>Setup Wilayah &amp; Mitra</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pic')}
          className={`flex-1 py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
            activeTab === 'pic'
              ? 'bg-white text-indigo-800 shadow-sm border border-slate-200 font-bold'
              : 'text-slate-600 hover:text-slate-900 font-bold'
          }`}
        >
          <UserCheck className="h-3.5 w-3.5 text-indigo-600" />
          <span>Penugasan PIC</span>
        </button>
      </div>

      {activeTab === 'setup' ? (
        <SetupAreaTab
          areas={areas}
          dealers={dealers}
          employees={employees}
          units={units}
          isLoading={areasLoading}
        />
      ) : (
        <PicAssignmentTab
          areas={areas}
          employees={employees}
          isLoading={areasLoading}
          tableReady={multiPicTableReady}
        />
      )}
    </div>
  )
}
