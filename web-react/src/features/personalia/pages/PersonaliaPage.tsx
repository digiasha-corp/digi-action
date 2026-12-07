import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, History, IdCard, Network, Users } from 'lucide-react'
import { useState } from 'react'
import { OrgChartTab } from '@/features/organization/components/OrgChartTab'
import { AttendanceRecapTab } from '@/features/personalia/components/AttendanceRecapTab'
import { EmployeeDirectoryTab } from '@/features/personalia/components/EmployeeDirectoryTab'
import { EmployeeTransactionsTab } from '@/features/personalia/components/EmployeeTransactionsTab'
import { fetchEmployeeDirectory } from '@/features/personalia/services/personaliaService'

type PersonaliaTab = 'detail' | 'chart' | 'history' | 'attendance'

const TABS: { id: PersonaliaTab; label: string; icon: typeof IdCard; iconColor: string }[] = [
  { id: 'chart', label: 'Bagan Organisasi', icon: Network, iconColor: 'text-indigo-600' },
  { id: 'detail', label: 'Data Karyawan', icon: IdCard, iconColor: 'text-emerald-600' },
  { id: 'history', label: 'Riwayat Transaksi', icon: History, iconColor: 'text-amber-500' },
  { id: 'attendance', label: 'Rekap Absensi', icon: CalendarCheck, iconColor: 'text-teal-600' },
]

export function PersonaliaPage() {
  const [activeTab, setActiveTab] = useState<PersonaliaTab>('detail')

  const { data: employees = [], isLoading } = useQuery({
    queryKey: ['personalia-employees'],
    queryFn: fetchEmployeeDirectory,
  })

  return (
    <div className="space-y-4">
      {/* Header Modul Personalia — identik screens/personalia.html */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-4 sm:p-5 shadow-sm border border-slate-700/80 flex justify-between items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
            <span className="px-2.5 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded-full bg-indigo-500/25 text-indigo-300 border border-indigo-500/40">
              Core HR &amp; Personalia
            </span>
            <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
              Bagan &amp; Master Pegawai
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black mt-1.5 leading-tight truncate">
            Data Karyawan &amp; Personalia
          </h3>
          <p className="text-[11px] text-slate-300 truncate mt-0.5">
            Bagan Hirarki Organisasi, Buku Induk Kepegawaian &amp; Detail Personalia Sipil
          </p>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center text-indigo-300 shrink-0 border border-white/10 shadow-inner">
          <Users className="h-5 w-5" />
        </div>
      </div>

      {/* 4 Tab Utama */}
      <div className="flex space-x-1.5 p-1.5 bg-slate-200/90 rounded-2xl text-xs font-bold shadow-inner overflow-x-auto">
        {TABS.map(({ id, label, icon: Icon, iconColor }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex-1 min-w-fit py-2.5 px-3 rounded-xl transition flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      {activeTab === 'detail' && (
        <EmployeeDirectoryTab employees={employees} isLoading={isLoading} />
      )}
      {activeTab === 'chart' && <OrgChartTab />}
      {activeTab === 'history' && <EmployeeTransactionsTab employees={employees} />}
      {activeTab === 'attendance' && <AttendanceRecapTab employees={employees} />}
    </div>
  )
}
