import { useQuery } from '@tanstack/react-query'
import {
  Car,
  CheckCircle2,
  Clock,
  HelpCircle,
  Home,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  RotateCw,
  Search,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import {
  FacilityDetailModal,
  MitraDetailModal,
  PriorityCriteriaModal,
} from '@/features/fac-visit/components/PriorityModals'
import {
  fetchFacMasterDealers,
  recalculatePrioritiesRpc,
} from '@/features/fac-visit/services/facMasterService'
import type { ComputedDealerPriority } from '@/features/fac-visit/types'

type UrgencyFilter = 'ALL' | 'Sangat Penting' | 'Penting' | 'Moderat'

const URGENCY_PILL: Record<string, string> = {
  'Sangat Penting': 'bg-red-600 text-white',
  Penting: 'bg-orange-600 text-white',
  Moderat: 'bg-amber-500 text-white',
  Normal: 'bg-slate-200 text-slate-700',
}

export function PriorityFacPage() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const [search, setSearch] = useState('')
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('ALL')
  const [showCriteriaModal, setShowCriteriaModal] = useState(false)
  const [mitraModalDealer, setMitraModalDealer] = useState<ComputedDealerPriority | null>(null)
  const [facilityModalDealer, setFacilityModalDealer] = useState<ComputedDealerPriority | null>(
    null,
  )
  const [syncing, setSyncing] = useState(false)

  const {
    data = { dealers: [], coverAreas: [] },
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['fac-priority-dealers', user?.nip],
    queryFn: () => fetchFacMasterDealers(user!),
    enabled: Boolean(user),
  })

  async function handleRefresh() {
    setSyncing(true)
    try {
      await recalculatePrioritiesRpc()
      await refetch()
    } finally {
      setSyncing(false)
    }
  }

  const areaSubtitle = useMemo(() => {
    const names = data.coverAreas.map((a) => a.nama_area).filter(Boolean)
    if (names.length === 1) return `Area: ${names[0]}`
    if (names.length > 1 && names.length <= 3) return `Area: ${names.join(', ')}`
    if (names.length > 3) return `Area: ${names.slice(0, 2).join(', ')}, +${names.length - 2} Area Lainnya`
    if (user?.cabang) return `Cabang: ${user.cabang}`
    return 'Real-time Closed-Loop Priority Action Monitoring'
  }, [data.coverAreas, user?.cabang])

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase()
    const qClean = q.replace(/[\s\-_.]/g, '')

    const sorted = [...data.dealers].sort((a, b) => {
      if (a.isFullyDone !== b.isFullyDone) return a.isFullyDone ? 1 : -1
      if (b.score !== a.score) return b.score - a.score
      return Number(b.aging_visit_mitra || 0) - Number(a.aging_visit_mitra || 0)
    })

    return sorted.filter((d) => {
      if (!q && d.isFullyDone) return false
      if (urgencyFilter !== 'ALL') {
        if (d.level !== urgencyFilter) return false
      } else {
        if (d.level === 'Normal' || d.score <= 0) return false
      }

      if (!q) return true
      if (d.dealer_name.toLowerCase().includes(q) || d.cabang.toLowerCase().includes(q)) return true
      return d.units.some((u) => {
        const nopolRaw = u.nopol.toLowerCase()
        const nopolClean = nopolRaw.replace(/[\s\-_.]/g, '')
        return (
          (qClean && nopolClean.includes(qClean)) ||
          nopolRaw.includes(q) ||
          u.unit.toLowerCase().includes(q) ||
          u.no_fasilitas.toLowerCase().includes(q)
        )
      })
    })
  }, [data.dealers, search, urgencyFilter])

  const filterButtons: { key: UrgencyFilter; label: string }[] = [
    { key: 'ALL', label: 'Semua Level' },
    { key: 'Sangat Penting', label: 'Sangat Penting' },
    { key: 'Penting', label: 'Penting' },
    { key: 'Moderat', label: 'Moderat' },
  ]

  return (
    <div className="max-w-2xl mx-auto w-full space-y-3 pb-6">
      {/* Header Banner — identik screens/priority.html */}
      <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-bold text-amber-900 block leading-tight">
            Daftar Priority FAC
          </span>
          <span className="text-[10px] text-amber-700 flex items-center gap-1 truncate mt-0.5">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate font-semibold">{areaSubtitle}</span>
          </span>
        </div>
        <div className="flex items-center space-x-1.5 shrink-0">
          <button
            type="button"
            disabled={syncing}
            onClick={handleRefresh}
            title="Sinkronkan Ulang Data"
            className="w-8 h-8 bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-xl text-xs font-bold flex items-center justify-center shadow-xs transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowCriteriaModal(true)}
            className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[11px] font-bold shadow flex items-center space-x-1 cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Kriteria</span>
          </button>
        </div>
      </div>

      {/* Search Nama Mitra & Nopol */}
      <div className="relative">
        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama mitra atau nopol kendaraan..."
          className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-8 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition outline-none shadow-2xs"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* 4 Filter Level Urgensi */}
      <div className="flex space-x-1.5 text-xs font-bold">
        {filterButtons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setUrgencyFilter(btn.key)}
            className={`flex-1 py-1.5 rounded-xl transition cursor-pointer ${
              urgencyFilter === btn.key
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Daftar Priority Cards */}
      {isLoading || syncing ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-6 w-6 animate-spin text-amber-600 mx-auto mb-2" />
          Menyinkronkan data antrean prioritas...
        </div>
      ) : filteredList.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400 space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-1">
            {search ? <Search className="h-5 w-5 text-amber-600" /> : <MapPin className="h-5 w-5" />}
          </div>
          <p className="font-bold text-sm text-slate-800">
            {search
              ? `Tidak ada mitra prioritas untuk "${search}"`
              : `Tidak ada mitra prioritas aktif (${areaSubtitle})`}
          </p>
          <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
            {search
              ? 'Coba periksa kembali ejaan nama mitra atau nopol kendaraan.'
              : 'Semua mitra di cover area Anda saat ini dalam kondisi normal dan terpantau dengan baik.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredList.map((d) => {
            const hasMitraUrgency = d.mitraScore > 0 || Boolean(d.dealer_concern)
            const houseBtnCls = hasMitraUrgency
              ? `${URGENCY_PILL[d.mitraLevel] || URGENCY_PILL.Normal} shadow-xs`
              : 'bg-slate-100 text-slate-400 border border-slate-200'
            const carBtnCls =
              d.urgentUnitsCount > 0
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-400 border border-slate-200'

            return (
              <div
                key={d.dealer_id}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-2.5 hover:border-slate-300 transition"
              >
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-xs sm:text-sm text-slate-900 truncate leading-tight">
                    {d.dealer_name}
                  </h4>
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1 mt-1">
                    <span className="text-[10px] text-slate-500 font-medium">
                      {d.cabang || '-'}
                    </span>
                    {d.area_cover && (
                      <span className="text-[9px] font-semibold text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                        Area: {d.area_cover}
                      </span>
                    )}
                    <span
                      className={`text-[8px] font-bold px-1.5 py-0.5 rounded-md uppercase shrink-0 ${
                        URGENCY_PILL[d.level] || URGENCY_PILL.Normal
                      }`}
                    >
                      {d.level}
                    </span>
                    {d.isFullyDone && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-0.5">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Selesai Hari Ini
                      </span>
                    )}
                    {d.hasUnresolvedUnits && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" /> {d.urgentUnitsCount} Unit Belum Clear
                      </span>
                    )}
                    {d.liveUnitsCount > 0 && (
                      <span className="text-[9px] text-slate-400 font-medium">
                        • {d.liveUnitsCount} Unit
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMitraModalDealer(d)}
                    title="Pemicu Urgensi Mitra"
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition active:scale-95 cursor-pointer ${houseBtnCls}`}
                  >
                    <Home className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFacilityModalDealer(d)}
                    title="Pemicu Urgensi Fasilitas"
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition active:scale-95 relative cursor-pointer ${carBtnCls}`}
                  >
                    <Car className="h-3.5 w-3.5" />
                    {d.urgentUnitsCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-red-600 text-white text-[7px] font-black flex items-center justify-center border border-white shadow-xs">
                        {d.urgentUnitsCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/visit?dealer_id=${encodeURIComponent(d.dealer_id)}`)
                    }
                    className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition flex items-center space-x-1 active:scale-95 cursor-pointer ${
                      d.isFullyDone
                        ? 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        : 'bg-slate-900 hover:bg-slate-800 text-white shadow-xs'
                    }`}
                  >
                    {d.isFullyDone ? (
                      <>
                        <RotateCw className="h-3 w-3" />
                        <span>Re-visit</span>
                      </>
                    ) : (
                      <>
                        <Navigation className="h-3 w-3" />
                        <span>Visit</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showCriteriaModal && <PriorityCriteriaModal onClose={() => setShowCriteriaModal(false)} />}
      {mitraModalDealer && (
        <MitraDetailModal dealer={mitraModalDealer} onClose={() => setMitraModalDealer(null)} />
      )}
      {facilityModalDealer && (
        <FacilityDetailModal
          dealer={facilityModalDealer}
          onClose={() => setFacilityModalDealer(null)}
        />
      )}
    </div>
  )
}
