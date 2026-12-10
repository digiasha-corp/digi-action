import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Briefcase,
  Building2,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  RotateCw,
  Scale,
  Search,
  Store,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { recalculatePrioritiesRpc } from '@/features/fac-visit/services/facMasterService'
import { fetchMdMasterBundle } from '@/features/md-visit/services/mdMasterService'
import type { MdDealerPriorityItem } from '@/features/md-visit/types'

type FilterLevel = 'ALL' | 'Sangat Penting' | 'Penting' | 'Moderat'

const URGENCY_PILL: Record<string, string> = {
  'Sangat Penting': 'bg-red-600 text-white',
  Penting: 'bg-orange-600 text-white',
  Moderat: 'bg-amber-500 text-white',
  Normal: 'bg-slate-200 text-slate-700',
}

export function PriorityMdPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: bundle, isLoading } = useQuery({
    queryKey: ['md-master-bundle', user?.nip, user?.role_id],
    queryFn: () => fetchMdMasterBundle(user!),
    enabled: Boolean(user),
  })

  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState<FilterLevel>('ALL')
  const [refreshing, setRefreshing] = useState(false)
  const [paramModalOpen, setParamModalOpen] = useState(false)
  const [detailDealer, setDetailDealer] = useState<MdDealerPriorityItem | null>(null)

  const mdCoverAreas = bundle?.mdCoverAreas ?? []
  const areaNames = useMemo(
    () => mdCoverAreas.map((a) => a.nama_area).filter(Boolean),
    [mdCoverAreas],
  )

  const visibleDealers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    let list = [...(bundle?.dealers ?? [])]

    list.sort((a, b) => {
      if (a.isMdFullyDone !== b.isMdFullyDone) return a.isMdFullyDone ? 1 : -1
      if (b.mdScore !== a.mdScore) return b.mdScore - a.mdScore
      return b.agingMd - a.agingMd
    })

    if (!q) {
      list = list.filter((d) => !d.isMdFullyDone)
    }

    if (activeFilter !== 'ALL') {
      list = list.filter((d) => d.mdLevel === activeFilter)
    } else {
      list = list.filter((d) => d.mdLevel !== 'Normal' && d.mdScore > 0)
    }

    if (q) {
      list = list.filter(
        (d) =>
          d.dealer_name.toLowerCase().includes(q) ||
          d.cabang.toLowerCase().includes(q) ||
          d.area_cover.toLowerCase().includes(q),
      )
    }
    return list
  }, [bundle?.dealers, searchQuery, activeFilter])

  async function handleRefresh() {
    setRefreshing(true)
    try {
      await recalculatePrioritiesRpc()
      await queryClient.invalidateQueries({ queryKey: ['md-master-bundle'] })
    } finally {
      setRefreshing(false)
    }
  }

  const userAreaLabel =
    areaNames.length > 0
      ? `Area ${areaNames.join(', ')}`
      : user?.cabang
        ? `Cabang ${user.cabang}`
        : 'Semua Area'

  return (
    <div className="max-w-2xl mx-auto w-full space-y-3">
      {/* Header Priority Visit MD */}
      <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-2xl flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-bold text-indigo-950 block leading-tight">
            Daftar Priority Visit MD
          </span>
          <span className="text-[10px] text-indigo-700 flex items-center gap-1 truncate mt-0.5">
            {areaNames.length > 0 ? (
              <>
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  Area MD: <strong className="text-indigo-950">{areaNames.join(', ')}</strong>
                </span>
              </>
            ) : user?.cabang ? (
              <>
                <Building2 className="h-3 w-3 shrink-0" />
                <span className="truncate">
                  Cabang: <strong className="text-indigo-950">{user.cabang}</strong>
                </span>
              </>
            ) : (
              'Monitoring Prioritas Kunjungan Mitra (Marketing / MD)'
            )}
          </span>
        </div>
        <div className="flex items-center space-x-1.5 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            title="Sinkronkan Ulang Data"
            className="w-8 h-8 bg-white hover:bg-indigo-100 text-indigo-800 border border-indigo-300 rounded-xl text-xs font-bold flex items-center justify-center shadow-xs transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setParamModalOpen(true)}
            className="px-2.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-bold shadow flex items-center space-x-1 cursor-pointer"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Kriteria</span>
          </button>
        </div>
      </div>

      {/* Search Filter */}
      <div className="relative">
        <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari nama mitra atau cabang..."
          autoComplete="off"
          className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-8 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition outline-none shadow-2xs"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            title="Bersihkan Pencarian"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Filter Level Urgensi */}
      <div className="flex space-x-1.5 text-xs font-bold">
        {(
          [
            { value: 'ALL', label: 'Semua Level' },
            { value: 'Sangat Penting', label: 'Sangat Penting' },
            { value: 'Penting', label: 'Penting' },
            { value: 'Moderat', label: 'Moderat' },
          ] as { value: FilterLevel; label: string }[]
        ).map((btn) => {
          const active = activeFilter === btn.value
          return (
            <button
              key={btn.value}
              type="button"
              onClick={() => setActiveFilter(btn.value)}
              className={`flex-1 py-1.5 rounded-xl transition cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-200 text-slate-700 hover:bg-slate-300/70'
              }`}
            >
              {btn.label}
            </button>
          )
        })}
      </div>

      {/* List Kartu Prioritas MD */}
      {isLoading || refreshing ? (
        <div className="py-12 text-center text-xs text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-2" />
          Menyinkronkan antrean Priority Visit MD...
        </div>
      ) : visibleDealers.length === 0 ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400 space-y-2">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-1 ${
              searchQuery ? 'bg-indigo-50 text-indigo-600' : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            {searchQuery ? <Search className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
          </div>
          <p className="font-bold text-sm text-slate-800">
            Tidak ada mitra prioritas untuk{' '}
            {searchQuery
              ? `Pencarian "${searchQuery}"`
              : activeFilter === 'ALL'
                ? `Prioritas MD Aktif (${userAreaLabel})`
                : `Level "${activeFilter}" (${userAreaLabel})`}
          </p>
          <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
            {searchQuery
              ? 'Periksa kembali ejaan nama mitra atau cabang.'
              : `Seluruh mitra di wilayah Anda (${userAreaLabel}) telah dikunjungi sesuai jadwal.`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleDealers.map((d) => {
            const liveUnitsCount = d.units.filter((u) =>
              String(u.contract_status || '').toUpperCase().includes('LIVE'),
            ).length
            const pillCls = URGENCY_PILL[d.mdLevel] || URGENCY_PILL.Normal

            return (
              <div
                key={d.dealer_id}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-2.5 hover:border-indigo-300 transition"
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
                      <span className="text-[9px] font-semibold text-indigo-800 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                        Area: {d.area_cover}
                      </span>
                    )}
                    <span
                      className={`text-[8px] font-bold px-1.5 py-0.5 rounded-md uppercase shrink-0 ${pillCls}`}
                    >
                      {d.mdLevel}
                    </span>
                    <span className="text-[9px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                      Aging MD: {d.agingMd} hr
                    </span>
                    {d.dealer_md_concern && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 border border-purple-200">
                        Concern
                      </span>
                    )}
                    {d.isMdFullyDone && (
                      <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0 inline-flex items-center gap-1">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        Selesai Hari Ini
                      </span>
                    )}
                    {liveUnitsCount > 0 && (
                      <span className="text-[9px] text-slate-400 font-medium">
                        • {liveUnitsCount} Kontrak Aktif
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailDealer(d)}
                    title="Detail Pemicu Mitra MD"
                    className={`w-7 h-7 rounded-xl flex items-center justify-center transition active:scale-95 shadow-xs cursor-pointer ${pillCls}`}
                  >
                    <Store className="h-3.5 w-3.5" />
                  </button>
                  {d.isMdFullyDone ? (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/visit_md?dealerId=${encodeURIComponent(d.dealer_id)}`)
                      }
                      className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold transition flex items-center space-x-1 cursor-pointer"
                    >
                      <RotateCw className="h-3 w-3" />
                      <span>Re-visit</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/visit_md?dealerId=${encodeURIComponent(d.dealer_id)}`)
                      }
                      className="px-2.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-[10px] font-bold shadow-xs transition flex items-center space-x-1 active:scale-95 cursor-pointer"
                    >
                      <Navigation className="h-3 w-3" />
                      <span>Visit MD</span>
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* MODAL PARAMETER & KRITERIA URGENSI VISIT MD */}
      {paramModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
          onClick={() => setParamModalOpen(false)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3.5 bg-indigo-700 text-white flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <Scale className="h-4 w-4" />
                <h4 className="font-bold text-xs">Parameter &amp; Kriteria Priority Visit MD</h4>
              </div>
              <button
                type="button"
                onClick={() => setParamModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-3.5 text-xs flex-1">
              <div className="space-y-1.5">
                <h5 className="font-bold text-slate-900 uppercase text-[11px] flex items-center space-x-1.5">
                  <Store className="h-3.5 w-3.5 text-indigo-600" />
                  <span>1. Kriteria Prioritas Kunjungan Mitra MD</span>
                </h5>
                <div className="space-y-1.5 text-[11px] text-slate-600">
                  <p className="p-2 bg-red-50 border border-red-200 rounded-lg">
                    <strong className="text-red-700">Sangat Penting:</strong> Aging Visit Dealer MD
                    &gt; 15 hari | Assign Concern MD &apos;Sangat Penting&apos;.
                  </p>
                  <p className="p-2 bg-orange-50 border border-orange-200 rounded-lg">
                    <strong className="text-orange-700">Penting:</strong> Aging Visit Dealer MD &gt;
                    10 hari | Assign Concern MD &apos;Penting&apos;.
                  </p>
                  <p className="p-2 bg-amber-50 border border-amber-200 rounded-lg">
                    <strong className="text-amber-700">Moderat:</strong> Aging Visit Dealer MD &gt;
                    5 hari | Assign Concern MD &apos;Moderat&apos;.
                  </p>
                  <p className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 italic">
                    <strong className="text-slate-700 not-italic">Mitra Closed &amp; Dormant:</strong>{' '}
                    Mitra berstatus produktivitas &apos;Closed&apos; atau &apos;Dormant&apos; tidak
                    masuk kalkulasi otomatis (Normal), kecuali terdapat Assign Concern khusus MD.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <h5 className="font-bold text-slate-900 uppercase text-[11px] flex items-center space-x-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>2. Kriteria Done / Clear &amp; Pemisahan Aging</span>
                </h5>
                <div className="space-y-1.5 text-[11px] text-slate-600">
                  <p className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg">
                    <strong className="text-emerald-800">Done / Clear Kunjungan MD:</strong>{' '}
                    Otomatis selesai ketika PIC MD mengirim laporan{' '}
                    <strong>Form Visit MD (Aktivitas Maintain)</strong> pada mitra tersebut.
                  </p>
                  <p className="p-2 bg-indigo-50 border border-indigo-200 rounded-lg">
                    <strong className="text-indigo-800">Independen dari FAC:</strong> Perhitungan
                    Aging Visit MD berdiri sendiri (mengikuti PIC Marketing di Cover Area) dan tidak
                    terpengaruh oleh kunjungan tim FAC.
                  </p>
                </div>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setParamModalOpen(false)}
                className="px-4 py-2 bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DETAIL PEMICU MITRA MD */}
      {detailDealer && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
          onClick={() => setDetailDealer(null)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3.5 bg-slate-900 text-white flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <Briefcase className="h-4 w-4 text-indigo-400" />
                <h4 className="font-bold text-xs">Detail Pemicu Mitra (MD)</h4>
              </div>
              <button
                type="button"
                onClick={() => setDetailDealer(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block">Mitra Dealer:</span>
                <span className="font-bold text-slate-800 text-xs">{detailDealer.dealer_name}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Status Urgensi MD:</span>
                <span
                  className={`font-bold px-2 py-0.5 rounded text-[10px] inline-block mt-0.5 uppercase ${
                    URGENCY_PILL[detailDealer.mdLevel] || URGENCY_PILL.Normal
                  }`}
                >
                  {detailDealer.mdLevel}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Aging Visit Dealer MD:</span>
                <span className="font-semibold text-slate-700">
                  {detailDealer.agingMd} Hari Sejak Kunjungan MD Terakhir
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block">Alasan Pemicu:</span>
                <span className="font-semibold text-indigo-800">
                  {detailDealer.mdReason || 'Normal'}
                </span>
              </div>
              {detailDealer.dealer_md_concern && (
                <div>
                  <span className="text-[10px] text-slate-400 block">
                    Catatan Assign Concern MD:
                  </span>
                  <div className="p-2 bg-purple-50 border border-purple-200 rounded-xl text-[11px] text-purple-900 mt-1 font-medium">
                    &ldquo;{detailDealer.dealer_md_concern.note}&rdquo; (Urgensi:{' '}
                    {detailDealer.dealer_md_concern.urgency})
                  </div>
                </div>
              )}
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailDealer(null)}
                className="px-4 py-2 bg-slate-800 text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
