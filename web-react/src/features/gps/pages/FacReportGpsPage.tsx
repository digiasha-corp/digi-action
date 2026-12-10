import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  BatteryLow,
  BatteryMedium,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  MapPin,
  PenLine,
  Radio,
  RefreshCw,
  Route,
  Satellite,
  Search,
  Send,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { FacResponseModal } from '@/features/gps/components/FacResponseModal'
import {
  fetchFacGpsMonitoringBundle,
  saveFacDailyResponse,
  submitFacDailyGpsReport,
  triggerMcEasySyncV2,
} from '@/features/gps/services/facReportService'
import { formatGpsTimeWib } from '@/features/gps/services/gpsMaintainService'
import {
  FAC_FILTER_DEFS,
  STATUS_MAP,
  type FacContractFilter,
  type FacFilterKey,
  type FacMonitoringItem,
} from '@/features/gps/types'

export function FacReportGpsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: bundle, isLoading } = useQuery({
    queryKey: ['fac-gps-monitoring', user?.nip, user?.role_id],
    queryFn: () => fetchFacGpsMonitoringBundle(user),
    enabled: Boolean(user),
  })

  const [selectedFilters, setSelectedFilters] = useState<FacFilterKey[]>([])
  const [branchFilter, setBranchFilter] = useState('ALL')
  const [contractFilter, setContractFilter] = useState<FacContractFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')

  const [syncing, setSyncing] = useState(false)
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  const [activeRespItem, setActiveRespItem] = useState<FacMonitoringItem | null>(null)
  const [savingResp, setSavingResp] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [waModalText, setWaModalText] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const allItems = bundle?.items ?? []

  // Branch dropdown counts
  const branchOptions = useMemo(() => {
    const counts = new Map<string, number>()
    allItems.forEach((u) => {
      const b = String(u.cabang || '-').trim()
      if (b && b !== '-') counts.set(b, (counts.get(b) || 0) + 1)
    })
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [allItems])

  // Base filtered list (branch + contract) used for filter chip counts
  const baseFiltered = useMemo(() => {
    return allItems.filter((u) => {
      if (branchFilter !== 'ALL' && String(u.cabang || '').trim() !== branchFilter) return false
      if (contractFilter !== 'ALL' && u.status_kontrak !== contractFilter) return false
      return true
    })
  }, [allItems, branchFilter, contractFilter])

  function countByFilterKey(key: FacFilterKey): number {
    if (key === 'WAJIB') return baseFiltered.filter((u) => u.needs_response_today).length
    if (key === 'NORMAL') return baseFiltered.filter((u) => u.status_codes.length === 0).length
    return baseFiltered.filter((u) => u.status_codes.includes(key)).length
  }

  // Visible sorted list
  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    let list = [...baseFiltered]
    if (q) {
      list = list.filter(
        (item) =>
          item.dealer.toLowerCase().includes(q) ||
          String(item.cabang || '').toLowerCase().includes(q) ||
          item.asset_desc.toLowerCase().includes(q) ||
          item.nopol.toLowerCase().includes(q) ||
          item.imei.toLowerCase().includes(q),
      )
    }
    if (selectedFilters.length > 0) {
      list = list.filter((item) =>
        selectedFilters.some((key) => {
          if (key === 'WAJIB') return item.needs_response_today
          if (key === 'NORMAL') return item.status_codes.length === 0
          return item.status_codes.includes(key)
        }),
      )
    }
    list.sort((a, b) => {
      const scoreA = a.needs_response_today ? 0 : a.status_codes.length > 0 ? 1 : 2
      const scoreB = b.needs_response_today ? 0 : b.status_codes.length > 0 ? 1 : 2
      if (scoreA !== scoreB) return scoreA - scoreB
      return a.dealer.localeCompare(b.dealer)
    })
    return list
  }, [baseFiltered, searchQuery, selectedFilters])

  // Mandatory summary & PIC FAC permissions
  const totalNeedsAll = useMemo(
    () => allItems.filter((u) => u.needs_response_today).length,
    [allItems],
  )
  const myFacUnits = useMemo(() => allItems.filter((u) => u.can_respond_as_fac), [allItems])
  const canSubmitAsFac = myFacUnits.length > 0
  const myNeeds = useMemo(
    () => myFacUnits.filter((u) => u.needs_response_today).length,
    [myFacUnits],
  )
  const myConcerns = useMemo(
    () => myFacUnits.filter((u) => u.status_codes.length > 0).length,
    [myFacUnits],
  )
  const myDone = myConcerns - myNeeds

  function toggleFilter(key: FacFilterKey) {
    setSelectedFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    )
  }

  function resetAllFilters() {
    setSelectedFilters([])
    setBranchFilter('ALL')
    setContractFilter('ALL')
    setSearchQuery('')
  }

  async function handleSyncMcEasy() {
    setSyncing(true)
    setSyncMsg('Menarik data live & alert dari McEasy...')
    try {
      const summary = await triggerMcEasySyncV2()
      await queryClient.invalidateQueries({ queryKey: ['fac-gps-monitoring'] })
      setSyncMsg(
        `Sync selesai! ${summary.total_vehicles} unit diperbarui (Offline: ${summary.offline_count}, Geser: ${summary.out_of_geofence_count}, Batt Lemah: ${summary.low_battery_count})`,
      )
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal sync McEasy'
      setSyncMsg(`Gagal sync: ${msg}`)
      alert(`Gagal sinkronisasi McEasy: ${msg}`)
    } finally {
      setSyncing(false)
    }
  }

  async function handleSaveResponse(payload: {
    actionChoice: string | null
    planDate: string | null
    keterangan: string
  }) {
    if (!activeRespItem || !user) return
    setSavingResp(true)
    try {
      await saveFacDailyResponse({
        item: activeRespItem,
        user,
        ...payload,
      })
      setActiveRespItem(null)
      await queryClient.invalidateQueries({ queryKey: ['fac-gps-monitoring'] })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan tanggapan')
    } finally {
      setSavingResp(false)
    }
  }

  async function handleSubmitDailyReport() {
    if (!user) return
    if (!canSubmitAsFac) {
      alert(
        'Mode Pantau (View Only). Hanya PIC yang di-assign sebagai FAC pada Setting Cover Area yang dapat mengirim Laporan GPS Harian.',
      )
      return
    }
    if (myNeeds > 0) {
      alert(
        `Masih ada ${myNeeds} unit di Cover Area FAC Anda yang WAJIB diisi tanggapannya hari ini sebelum submit laporan!\n\nFilter akan diarahkan otomatis ke "Wajib Ditanggapi".`,
      )
      setSelectedFilters(['WAJIB'])
      return
    }

    setSubmitting(true)
    try {
      const { waText } = await submitFacDailyGpsReport(myFacUnits, user)
      setWaModalText(waText)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal submit laporan GPS harian')
    } finally {
      setSubmitting(false)
    }
  }

  function handleCopyWa() {
    if (!waModalText) return
    navigator.clipboard?.writeText(waModalText).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-3 max-w-4xl mx-auto">
      {/* Bar Sinkronisasi McEasy Live */}
      <div className="bg-gradient-to-r from-cyan-900 to-slate-900 text-white p-3 rounded-2xl shadow-sm flex items-center justify-between gap-2">
        <div className="flex items-center space-x-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/30 flex items-center justify-center shrink-0">
            <Satellite className="h-4 w-4 text-cyan-300" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold leading-tight truncate">
              Monitoring GPS Otomatis (McEasy)
            </p>
            <p className="text-[10px] text-cyan-200/90 truncate">
              {syncMsg
                ? syncMsg
                : bundle?.lastSyncedAt
                  ? `Update: ${formatGpsTimeWib(bundle.lastSyncedAt)} • Auto 30 mnt`
                  : isLoading
                    ? 'Memuat data telemetri terakhir...'
                    : 'Belum ada data sync • Klik Sync'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={syncing}
          onClick={handleSyncMcEasy}
          className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold text-[10px] shadow-xs flex items-center space-x-1.5 shrink-0 transition cursor-pointer"
        >
          <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Sync...' : 'Sync'}</span>
        </button>
      </div>

      {/* Bar Filter Kondisi GPS */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm space-y-2">
        <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
          <span className="text-[11px] font-bold text-slate-800">Filter Kondisi GPS:</span>
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[10px] font-bold text-cyan-700 hover:underline cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FAC_FILTER_DEFS.map((def) => {
            const active = selectedFilters.includes(def.key)
            const cnt = countByFilterKey(def.key)
            return (
              <button
                key={def.key}
                type="button"
                onClick={() => toggleFilter(def.key)}
                className={`px-2.5 py-1 rounded-full border text-[10px] font-bold flex items-center space-x-1 transition cursor-pointer ${
                  active
                    ? `${def.activeCls} ring-2 ring-slate-900 shadow-xs`
                    : `${def.normalCls} opacity-95`
                }`}
              >
                <span>{def.label}</span>
                <span
                  className={`px-1.5 rounded-full text-[9px] font-black ${
                    active ? 'bg-white/25 text-white' : 'bg-white/80 text-slate-800'
                  }`}
                >
                  {cnt}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Search, Filter Cabang & Status Kontrak */}
      <div className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Mitra, Cabang, Nopol, Mobil..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 pl-7 text-xs font-semibold focus:ring-2 focus:ring-cyan-700 outline-none"
            />
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-2.5 text-slate-400" />
          </div>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-[11px] font-bold text-slate-700 focus:ring-2 focus:ring-cyan-700 outline-none max-w-[165px] shrink-0"
          >
            <option value="ALL">Semua Cabang ({allItems.length})</option>
            {branchOptions.map(([branch, cnt]) => (
              <option key={branch} value={branch}>
                {branch} ({cnt})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold text-slate-500">Status Kontrak:</span>
          <div className="flex space-x-1 text-[10px] shrink-0">
            {(
              [
                { value: 'ALL', label: 'Semua' },
                { value: 'LIVE', label: 'Live' },
                { value: 'EXPIRED', label: 'Expired' },
              ] as { value: FacContractFilter; label: string }[]
            ).map((opt) => {
              const active = contractFilter === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setContractFilter(opt.value)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                    active
                      ? 'font-bold bg-slate-900 text-white'
                      : 'font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Info Summary Unit & Progress */}
      <div className="flex items-center justify-between px-1 text-[11px] text-slate-500 gap-2">
        <div className="flex items-center space-x-1.5 min-w-0">
          <Radio className="h-3.5 w-3.5 text-cyan-700 shrink-0" />
          <span className="font-semibold text-slate-700 truncate">
            {isLoading
              ? 'Memuat unit...'
              : `Menampilkan ${visibleItems.length} dari ${allItems.length} Unit`}
          </span>
        </div>
        <span
          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 border ${
            totalNeedsAll > 0
              ? 'bg-rose-100 text-rose-700 border-rose-200'
              : 'bg-emerald-100 text-emerald-700 border-emerald-200'
          }`}
        >
          {totalNeedsAll > 0 ? `${totalNeedsAll} Wajib Ditanggapi` : '✓ Semua Tanggapan Lengkap'}
        </span>
      </div>

      {/* List Kartu Kendaraan */}
      {isLoading ? (
        <div className="p-8 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin text-cyan-700 mx-auto mb-1.5" />
          Memuat monitoring unit &amp; telemetri McEasy...
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="p-6 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
          <Radio className="h-6 w-6 mx-auto mb-1 text-slate-300" />
          <p>Tidak ada unit kendaraan yang memenuhi kriteria filter.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleItems.map((item) => {
            const hasConcern = item.status_codes.length > 0
            const borderCls = item.needs_response_today
              ? 'border-rose-300 bg-white ring-1 ring-rose-100'
              : hasConcern
                ? 'border-amber-200 bg-white'
                : 'border-slate-200 bg-white'
            const t = item.telemetry
            const bat = t && t.battery !== null && t.battery !== undefined ? Number(t.battery) : null
            const kmToday = t ? Number(t.km_today || 0).toFixed(1) : '0.0'
            const kmAvg = t ? Number(t.km_daily_avg || 0).toFixed(1) : '0.0'

            const distTxt =
              t && t.distance_from_geofence_m !== null && t.distance_from_geofence_m !== undefined
                ? t.distance_from_geofence_m < 1000
                  ? `${t.distance_from_geofence_m}m`
                  : `${(t.distance_from_geofence_m / 1000).toFixed(1)}km`
                : null

            return (
              <div key={item.id} className={`p-3 rounded-2xl border shadow-xs space-y-2 ${borderCls}`}>
                <div className="flex items-start justify-between gap-2">
                  {/* Sisi Kiri */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="font-extrabold text-xs text-slate-900 truncate max-w-[160px] sm:max-w-none">
                        {item.dealer}
                      </span>
                      <span
                        className={`text-[8px] px-1.5 py-0.5 rounded font-bold shrink-0 ${
                          item.status_kontrak === 'LIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {item.status_kontrak}
                      </span>
                      {item.cabang && item.cabang !== '-' && (
                        <span className="text-[8px] px-1.5 py-0.5 rounded font-bold shrink-0 bg-slate-100 text-slate-600 border border-slate-200">
                          {item.cabang}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-semibold text-slate-700 leading-tight truncate">
                      {item.unit_name || item.asset_desc}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
                      <span className="font-mono font-bold text-slate-700">
                        {item.nopol || '-'}
                      </span>
                      {t && (
                        <span className="text-sky-700 font-semibold inline-flex items-center gap-0.5">
                          <Route className="h-2.5 w-2.5" />
                          {kmToday} km{' '}
                          <span className="text-slate-400 font-normal">(Avg {kmAvg})</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Sisi Kanan: Telemetry Badges */}
                  <div className="flex flex-col items-end space-y-1 shrink-0 text-[9.5px]">
                    <div className="flex items-center space-x-1">
                      {t ? (
                        <span
                          className={`px-1.5 py-0.5 rounded-md border font-bold ${
                            t.is_offline
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {t.is_offline ? 'OFFLINE' : 'ONLINE'}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded-md border bg-slate-100 text-slate-500 border-slate-200 font-semibold">
                          {item.gps_installed ? 'No Sync' : 'Tanpa GPS'}
                        </span>
                      )}

                      {t && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md border font-bold inline-flex items-center gap-0.5 ${
                            t.is_low_battery
                              ? 'bg-rose-100 text-rose-800 border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {bat !== null && bat < 30 ? (
                            <BatteryLow className="h-3 w-3" />
                          ) : (
                            <BatteryMedium className="h-3 w-3" />
                          )}
                          <span>{bat !== null ? `${bat}%` : '-'}</span>
                        </span>
                      )}
                    </div>

                    {t && (
                      <div className="flex items-center space-x-1">
                        {distTxt ? (
                          <span
                            className={`px-1.5 py-0.5 rounded-md border ${
                              t.is_out_of_geofence
                                ? 'bg-amber-100 text-amber-800 border-amber-200 font-bold'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold'
                            }`}
                          >
                            {t.is_out_of_geofence ? `Geser ${distTxt}` : `Di Dealer ${distTxt}`}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-md border bg-slate-100 text-slate-500 border-slate-200 font-semibold">
                            No Geofence
                          </span>
                        )}

                        {t.gmaps_url && (
                          <a
                            href={t.gmaps_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-1.5 py-0.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center space-x-0.5 transition"
                          >
                            <MapPin className="h-2.5 w-2.5 text-cyan-300" />
                            <span>GMaps</span>
                          </a>
                        )}
                      </div>
                    )}

                    {(item.status_codes.includes('6') ||
                      item.status_codes.includes('3') ||
                      item.status_codes.includes('2')) && (
                      <div className="flex items-center space-x-1">
                        {item.status_codes.includes('6') && (
                          <span className="px-1.5 py-0.5 rounded-md bg-purple-700 text-white font-bold">
                            Pelepasan
                          </span>
                        )}
                        {item.status_codes.includes('3') && (
                          <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-sky-800 border border-sky-200 font-bold">
                            Belum Pasang
                          </span>
                        )}
                        {item.status_codes.includes('2') && (
                          <span className="px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold">
                            Belum Dilepas
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer Aksi Tanggapan */}
                {hasConcern && (
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    {item.needs_response_today ? (
                      <>
                        <span className="text-[10px] font-bold text-rose-700 flex items-center space-x-1 truncate">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Wajib tanggapan (
                            {item.status_codes.map((c) => STATUS_MAP[c]?.short || c).join(', ')})
                          </span>
                        </span>
                        {item.can_respond_as_fac ? (
                          <button
                            type="button"
                            onClick={() => setActiveRespItem(item)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold shadow-xs shrink-0 flex items-center space-x-1 transition cursor-pointer"
                          >
                            <PenLine className="h-3 w-3" />
                            <span>Isi Tanggapan</span>
                          </button>
                        ) : (
                          <span
                            title="Hanya PIC FAC pada Setting Cover Area mitra ini yang dapat mengisi tanggapan"
                            className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold shrink-0 inline-flex items-center space-x-1"
                          >
                            <Lock className="h-2.5 w-2.5" />
                            <span>Khusus PIC FAC</span>
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1 text-[10px] text-emerald-800">
                          <div className="font-bold flex items-center space-x-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span className="truncate">
                              Ditanggapi{item.plan_date ? ` • Plan: ${item.plan_date}` : ''}
                            </span>
                            {item.next_due_date && (
                              <span className="text-[9px] text-slate-400 font-semibold shrink-0">
                                (Ulang: {item.next_due_date})
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-600 truncate pl-4">
                            {item.catatan || item.action_choice || 'Tanggapan tersimpan'}
                          </p>
                        </div>
                        {item.can_respond_as_fac ? (
                          <button
                            type="button"
                            onClick={() => setActiveRespItem(item)}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold shrink-0 transition cursor-pointer"
                          >
                            Ubah
                          </button>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-400 border border-slate-200 text-[9px] font-bold shrink-0 inline-flex items-center space-x-1">
                            <Lock className="h-2.5 w-2.5" />
                            <span>View Only</span>
                          </span>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Tombol Submit Harian Sticky di Bawah */}
      <div className="sticky bottom-3 z-30 pt-2">
        <button
          type="button"
          disabled={!canSubmitAsFac || submitting}
          onClick={handleSubmitDailyReport}
          className={`w-full py-3.5 font-bold rounded-2xl text-xs sm:text-sm flex items-center justify-center space-x-2 transition ${
            !canSubmitAsFac
              ? 'bg-slate-200 text-slate-500 shadow-sm cursor-not-allowed'
              : 'bg-cyan-800 hover:bg-cyan-900 text-white shadow-xl cursor-pointer'
          }`}
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : !canSubmitAsFac ? (
            <Lock className="h-4 w-4" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>
            {submitting
              ? 'Menyimpan & Trigger Priority FAC...'
              : !canSubmitAsFac
                ? 'Mode Pantau • Khusus PIC FAC Cover Area'
                : myNeeds > 0
                  ? `Submit Laporan GPS (${myDone}/${myConcerns} Ditanggapi • ${myNeeds} Wajib)`
                  : 'Submit Laporan GPS Harian & Trigger Priority'}
          </span>
        </button>
      </div>

      {/* Modal Tanggapan Concern */}
      <FacResponseModal
        item={activeRespItem}
        saving={savingResp}
        onClose={() => setActiveRespItem(null)}
        onSave={handleSaveResponse}
      />

      {/* Modal Rekap WhatsApp */}
      {waModalText && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]">
            <div className="p-4 bg-cyan-800 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Laporan GPS Harian Disimpan!</h4>
                <p className="text-[11px] text-cyan-100">
                  Priority FAC telah diperbarui • Siap salin ke WhatsApp
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWaModalText(null)
                  navigate('/')
                }}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto">
              <textarea
                readOnly
                rows={12}
                value={waModalText}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono text-slate-800"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyWa}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    copied ? 'bg-emerald-700' : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'Teks Berhasil Disalin!' : 'Salin Laporan WA'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWaModalText(null)
                    navigate('/')
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
