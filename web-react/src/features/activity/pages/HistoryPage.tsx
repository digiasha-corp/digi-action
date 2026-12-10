import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Briefcase,
  Calendar,
  CalendarX2,
  ClipboardCheck,
  Clock,
  Eye,
  History,
  Loader2,
  PenLine,
  RefreshCw,
  RotateCcw,
  Satellite,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { ActivityDetailModal } from '@/features/activity/components/ActivityDetailModal'
import {
  fetchPersonalActivityHistory,
  formatDisplayDateTime,
} from '@/features/activity/services/activityHistoryService'
import type {
  ActivityHistoryItem,
  HistoryTypeFilter,
} from '@/features/activity/types'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { getTodayWibIso } from '@/features/fac-visit/services/facMasterService'

function getIconConfig(type: ActivityHistoryItem['type']) {
  if (type === 'VISIT') {
    return { Icon: ClipboardCheck, colorCls: 'text-blue-600 bg-blue-50 border-blue-200' }
  }
  if (type === 'VISIT_MD_MAINTAIN') {
    return { Icon: Briefcase, colorCls: 'text-indigo-600 bg-indigo-50 border-indigo-200' }
  }
  if (type === 'VISIT_MD_ONBOARDING' || type === 'ONBOARDING') {
    return { Icon: UserPlus, colorCls: 'text-teal-600 bg-teal-50 border-teal-200' }
  }
  return { Icon: Satellite, colorCls: 'text-emerald-600 bg-emerald-50 border-emerald-200' }
}

export function HistoryPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const todayIso = getTodayWibIso()
  const [typeFilter, setTypeFilter] = useState<HistoryTypeFilter>('ALL')
  const [startDate, setStartDate] = useState(todayIso)
  const [endDate, setEndDate] = useState(todayIso)
  const [selectedItem, setSelectedItem] = useState<ActivityHistoryItem | null>(null)

  const {
    data: items = [],
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ['personal-activity-history', user?.nip],
    queryFn: () => fetchPersonalActivityHistory(user?.nip ?? null),
    enabled: Boolean(user),
  })

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'ALL') {
        if (typeFilter === 'ONBOARDING') {
          if (item.type !== 'ONBOARDING' && item.type !== 'VISIT_MD_ONBOARDING') return false
        } else if (item.type !== typeFilter) {
          return false
        }
      }
      if (startDate && item.dateStrWib && item.dateStrWib < startDate) return false
      if (endDate && item.dateStrWib && item.dateStrWib > endDate) return false
      return true
    })
  }, [items, typeFilter, startDate, endDate])

  function handleResetToday() {
    const t = getTodayWibIso()
    setStartDate(t)
    setEndDate(t)
  }

  return (
    <div className="space-y-3 max-w-2xl mx-auto">
      {/* Banner Header */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-800 border border-slate-700 p-3.5 rounded-2xl text-white shadow-sm flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center space-x-1.5 mb-0.5">
            <History className="h-3.5 w-3.5 text-amber-400" />
            <span className="text-xs font-bold block leading-tight">
              Riwayat Aktivitas PIC (FAC &amp; MD)
            </span>
          </div>
          <p className="text-[10px] text-slate-300">
            Visit FAC • Maintain MD • Onboarding • GPS Maintenance
          </p>
        </div>
        <button
          type="button"
          onClick={() => queryClient.invalidateQueries({ queryKey: ['personal-activity-history'] })}
          title="Muat Ulang Riwayat"
          className="w-8 h-8 bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 rounded-xl flex items-center justify-center shadow-xs transition shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Info Aturan Edit Hari Ini */}
      <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-xl text-[11px] text-amber-900 flex items-start space-x-2">
        <ShieldCheck className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
        <div className="leading-relaxed">
          <strong className="font-bold text-amber-950">Aturan Same-Day Edit:</strong> Transaksi
          hari ini dapat diedit untuk update catatan dan hasil follow-up. Geotag lokasi dan foto
          bukti fisik terkunci permanen. Transaksi hari sebelumnya bersifat{' '}
          <strong>FINAL / Terkunci</strong>.
        </div>
      </div>

      {/* Filter Jenis Aktivitas */}
      <div>
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
          Jenis Aktivitas
        </span>
        <div className="grid grid-cols-5 gap-1 text-[10px] sm:text-[11px] font-bold">
          {(
            [
              { value: 'ALL', label: 'Semua' },
              { value: 'VISIT', label: 'Visit FAC' },
              { value: 'VISIT_MD_MAINTAIN', label: 'Maintain MD' },
              { value: 'ONBOARDING', label: 'Onboarding' },
              { value: 'GPS', label: 'GPS Maint.' },
            ] as { value: HistoryTypeFilter; label: string }[]
          ).map((btn) => {
            const active = typeFilter === btn.value
            return (
              <button
                key={btn.value}
                type="button"
                onClick={() => setTypeFilter(btn.value)}
                className={`py-1.5 px-1 rounded-xl text-center transition truncate cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                {btn.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Filter Rentang Tanggal */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
            <Calendar className="h-3 w-3 text-slate-400" />
            <span>Rentang Tanggal</span>
          </span>
          <button
            type="button"
            onClick={handleResetToday}
            className="text-[10px] font-bold text-emerald-600 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200 transition flex items-center space-x-1 cursor-pointer"
          >
            <RotateCcw className="h-2.5 w-2.5" />
            <span>Hari Ini</span>
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <label className="block text-[9px] font-bold text-slate-400 mb-0.5">Dari Tanggal:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-slate-800 focus:bg-white outline-none"
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold text-slate-400 mb-0.5">
              Sampai Tanggal:
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-slate-800 focus:bg-white outline-none"
            />
          </div>
        </div>
      </div>

      {/* List Riwayat */}
      <div className="space-y-2.5 pt-1">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-slate-800 mx-auto mb-2" />
            Memuat riwayat aktivitas...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400 space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-1">
              <CalendarX2 className="h-5 w-5" />
            </div>
            <p className="font-bold text-sm text-slate-800">Tidak ada riwayat aktivitas</p>
            <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
              Tidak ditemukan catatan aktivitas untuk kriteria filter yang dipilih.
            </p>
          </div>
        ) : (
          filteredItems.map((item) => {
            const { Icon, colorCls } = getIconConfig(item.type)
            return (
              <div
                key={`${item.type}-${item.id}`}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${colorCls}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                        {item.typeLabel}
                      </span>
                      <h4 className="font-bold text-xs text-slate-900 truncate leading-tight">
                        {item.title}
                      </h4>
                    </div>
                  </div>
                  {item.isToday ? (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
                      🟢 Bisa Diedit
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200 shrink-0">
                      🔒 Final
                    </span>
                  )}
                </div>

                <div className="text-[11px] text-slate-600 space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                  <div className="font-medium text-slate-800 truncate">{item.subtitle}</div>
                  <div className="text-[10px] text-slate-500 line-clamp-2 italic">{item.notes}</div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[10px] text-slate-400">
                  <div className="flex items-center space-x-1">
                    <Clock className="h-3 w-3" />
                    <span>{formatDisplayDateTime(item.createdAt)}</span>
                  </div>
                  {item.isToday ? (
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs flex items-center space-x-1 transition cursor-pointer"
                    >
                      <PenLine className="h-3 w-3" />
                      <span>Detail &amp; Edit</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold border border-slate-200 flex items-center space-x-1 transition cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Lihat Detail</span>
                    </button>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Modal Detail & Same-Day Edit */}
      <ActivityDetailModal
        item={selectedItem}
        allowEdit
        onClose={() => setSelectedItem(null)}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ['personal-activity-history'] })
        }}
      />
    </div>
  )
}
