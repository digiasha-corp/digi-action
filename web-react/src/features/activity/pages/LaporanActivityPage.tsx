import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  Calculator,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Eye,
  Handshake,
  Loader2,
  RefreshCw,
  Route,
  Satellite,
  Search,
  ShieldCheck,
  Store,
  TrendingUp,
  User,
  UserPlus,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ActivityDetailModal } from '@/features/activity/components/ActivityDetailModal'
import {
  formatDisplayDateTime,
  mapGpsToActivityItem,
  mapOnboardingToActivityItem,
  mapVisitMdToActivityItem,
  mapVisitToActivityItem,
  toWibDateStr,
} from '@/features/activity/services/activityHistoryService'
import {
  fetchActivityReportBundle,
  normalizeBranchKey,
  stripBranchPrefix,
} from '@/features/activity/services/activityReportService'
import type {
  ActivityDivisionFilter,
  ActivityHistoryItem,
  ActivityListTab,
  PicStatusFilter,
} from '@/features/activity/types'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { getTodayWibIso } from '@/features/fac-visit/services/facMasterService'

const DAY_NAMES_INDO = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

function getMonthStartWib(): string {
  const today = getTodayWibIso()
  return `${today.slice(0, 8)}01`
}

function getDaysAgoWib(days: number): string {
  const now = new Date(Date.now() + 7 * 3600 * 1000)
  now.setUTCDate(now.getUTCDate() - days)
  return now.toISOString().slice(0, 10)
}

export function LaporanActivityPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const {
    data: bundle,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: ['activity-report-bundle'],
    queryFn: fetchActivityReportBundle,
    enabled: Boolean(user),
  })

  const todayIso = getTodayWibIso()
  const [division, setDivision] = useState<ActivityDivisionFilter>('ALL')
  const [selectedBranches, setSelectedBranches] = useState<string[]>([])
  const [selectedPics, setSelectedPics] = useState<string[]>([])
  const [startDate, setStartDate] = useState(getMonthStartWib())
  const [endDate, setEndDate] = useState(todayIso)

  const [branchDropdownOpen, setBranchDropdownOpen] = useState(false)
  const [branchSearch, setBranchSearch] = useState('')
  const [picDropdownOpen, setPicDropdownOpen] = useState(false)
  const [picSearch, setPicSearch] = useState('')
  const [picStatusFilter, setPicStatusFilter] = useState<PicStatusFilter>('ALL')

  const [detailSearch, setDetailSearch] = useState('')
  const [listTab, setListTab] = useState<ActivityListTab>('ALL')
  const [selectedItem, setSelectedItem] = useState<ActivityHistoryItem | null>(null)

  const branchRef = useRef<HTMLDivElement>(null)
  const picRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (branchRef.current && !branchRef.current.contains(e.target as Node)) {
        setBranchDropdownOpen(false)
      }
      if (picRef.current && !picRef.current.contains(e.target as Node)) {
        setPicDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Available branches
  const branchList = useMemo(() => {
    const set = new Set<string>()
    ;(bundle?.dealers ?? []).forEach((d) => {
      if (d.cabang && d.cabang !== '-') set.add(d.cabang)
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [bundle?.dealers])

  const filteredBranchOptions = useMemo(() => {
    const q = branchSearch.trim().toLowerCase()
    if (!q) return branchList
    return branchList.filter((b) => b.toLowerCase().includes(q))
  }, [branchList, branchSearch])

  // Employee lookup & PIC dropdown options
  const empMap = useMemo(() => {
    const map = new Map<string, (typeof bundle extends undefined ? never : NonNullable<typeof bundle>['employees'][number])>()
    ;(bundle?.employees ?? []).forEach((e) => {
      if (e.nip) map.set(e.nip, e)
    })
    return map
  }, [bundle?.employees])

  const picOptions = useMemo(() => {
    const q = picSearch.trim().toLowerCase()
    return (bundle?.employees ?? [])
      .filter((e) => {
        if (picStatusFilter === 'ACTIVE' && !e.isActive) return false
        if (picStatusFilter === 'INACTIVE' && e.isActive) return false
        if (selectedBranches.length > 0) {
          const bNorms = new Set(selectedBranches.map(normalizeBranchKey))
          if (e.cabang && !bNorms.has(normalizeBranchKey(e.cabang))) return false
        }
        if (!q) return true
        return e.nama.toLowerCase().includes(q) || e.nip.toLowerCase().includes(q)
      })
      .sort((a, b) => a.nama.localeCompare(b.nama))
  }, [bundle?.employees, picSearch, picStatusFilter, selectedBranches])

  // Filtered datasets & scorecards
  const computed = useMemo(() => {
    if (!bundle) {
      return {
        filteredVisits: [] as Record<string, unknown>[],
        filteredMdMaintain: [] as Record<string, unknown>[],
        combinedOnb: [] as Record<string, unknown>[],
        drilldownItems: [] as ActivityHistoryItem[],
        totalKunjungan: 0,
        countFac: 0,
        countMdMaint: 0,
        countOnb: 0,
        uniqueVisitedMitra: 0,
        totalActiveDealers: 0,
        ratioMitraPct: '0',
        uniqueVisibleUnits: 0,
        totalLiveUnits: 0,
        ratioUnitPct: '0',
        dates: [todayIso],
        visitCounts: {} as Record<string, number>,
        mdMaintCounts: {} as Record<string, number>,
        onbCounts: {} as Record<string, number>,
      }
    }

    const dealerMap = new Map<string, (typeof bundle.dealers)[number]>()
    bundle.dealers.forEach((d) => {
      if (d.dealer_name) dealerMap.set(d.dealer_name.trim().toLowerCase(), d)
    })

    const selectedBranchNorms = new Set(selectedBranches.map(normalizeBranchKey))
    const selectedPicSet = new Set(selectedPics)
    const hasBranchFilter = selectedBranchNorms.size > 0
    const hasPicFilter = selectedPicSet.size > 0

    // Determine PIC cover areas if PIC filter active
    const picAreaIds = new Set<string>()
    const picAreaNames = new Set<string>()
    if (hasPicFilter) {
      const empIds = new Set<string>()
      selectedPics.forEach((nip) => {
        const emp = empMap.get(nip)
        if (emp?.id) empIds.add(emp.id)
      })
      bundle.coverAreas.forEach((a) => {
        if (
          (a.pic_fac_id && empIds.has(a.pic_fac_id)) ||
          (a.pic_marketing_id && empIds.has(a.pic_marketing_id))
        ) {
          picAreaIds.add(a.id_area)
          picAreaNames.add(a.nama_area.trim().toLowerCase())
        }
      })
    }

    const isBranchAllowed = (branchRaw: string | null | undefined) => {
      if (!hasBranchFilter) return true
      return selectedBranchNorms.has(normalizeBranchKey(branchRaw))
    }

    const isDealerInScope = (d: (typeof bundle.dealers)[number] | undefined) => {
      if (!d) return false
      if (!isBranchAllowed(d.cabang)) return false
      if (picAreaIds.size > 0) {
        if (d.cover_area_id && picAreaIds.has(d.cover_area_id)) return true
        if (d.area_cover && picAreaNames.has(d.area_cover.trim().toLowerCase())) return true
        return false
      }
      return true
    }

    const inDateRange = (createdAt: unknown) => {
      const dStr = toWibDateStr(String(createdAt || ''))
      if (!dStr) return false
      if (startDate && dStr < startDate) return false
      if (endDate && dStr > endDate) return false
      return true
    }

    const includeFac = division === 'ALL' || division === 'FAC'
    const includeMd = division === 'ALL' || division === 'MD'

    const filteredVisits = includeFac
      ? bundle.visits.filter((v) => {
          if (!inDateRange(v.created_at)) return false
          const nip = String(v.nip || '')
          if (hasPicFilter && !selectedPicSet.has(nip)) return false
          const dlr = dealerMap.get(String(v.dealer_name || '').trim().toLowerCase())
          if (dlr) return isDealerInScope(dlr)
          const empCab = empMap.get(nip)?.cabang || ''
          return isBranchAllowed(empCab)
        })
      : []

    const filteredMdAll = includeMd
      ? bundle.visitsMd.filter((m) => {
          if (!inDateRange(m.created_at)) return false
          const nip = String(m.nip || '')
          if (hasPicFilter && !selectedPicSet.has(nip)) return false
          if (m.jenis_aktivitas === 'Maintain') {
            const dlr = dealerMap.get(String(m.dealer_name || '').trim().toLowerCase())
            if (dlr) return isDealerInScope(dlr)
          }
          const empCab = empMap.get(nip)?.cabang || ''
          return isBranchAllowed(empCab) || isBranchAllowed(String(m.cabang || ''))
        })
      : []

    const filteredMdMaintain = filteredMdAll.filter((m) => m.jenis_aktivitas === 'Maintain')
    const filteredMdOnb = filteredMdAll.filter((m) => m.jenis_aktivitas === 'Onboarding')

    const mdLinkedOnbIds = new Set(
      bundle.visitsMd.map((m) => String(m.onboarding_id || '')).filter(Boolean),
    )
    const filteredOnbLegacy = includeMd
      ? bundle.onboardings.filter((o) => {
          if (mdLinkedOnbIds.has(String(o.onboarding_id || ''))) return false
          if (String(o.catatan_survey || '').includes('"from_visit_md":true')) return false
          if (!inDateRange(o.created_at)) return false
          const nip = String(o.nip || '')
          if (hasPicFilter && !selectedPicSet.has(nip)) return false
          const empCab = empMap.get(nip)?.cabang || ''
          return isBranchAllowed(empCab) || isBranchAllowed(String(o.cabang || ''))
        })
      : []

    const combinedOnb = [...filteredMdOnb, ...filteredOnbLegacy]

    const filteredGps = includeFac
      ? bundle.gpsLogs.filter((g) => {
          if (!inDateRange(g.created_at)) return false
          const nip = String(g.nip || '')
          if (hasPicFilter && !selectedPicSet.has(nip)) return false
          const dlr = dealerMap.get(String(g.dealer_name || '').trim().toLowerCase())
          if (dlr) return isDealerInScope(dlr)
          const empCab = empMap.get(nip)?.cabang || ''
          return isBranchAllowed(empCab)
        })
      : []

    // Scorecards
    const countFac = filteredVisits.length
    const countMdMaint = filteredMdMaintain.length
    const countOnb = combinedOnb.length
    const totalKunjungan = countFac + countMdMaint + countOnb

    const visitedMitraSet = new Set<string>()
    filteredVisits.forEach((v) => {
      const n = String(v.dealer_name || '').trim().toLowerCase()
      if (n) visitedMitraSet.add(n)
    })
    filteredMdMaintain.forEach((m) => {
      const n = String(m.dealer_name || '').trim().toLowerCase()
      if (n) visitedMitraSet.add(n)
    })

    const activeDealersInScope = bundle.dealers.filter((d) => {
      const st = d.status.toLowerCase()
      if (st === 'non-aktif' || st.includes('tutup')) return false
      return isDealerInScope(d)
    })
    const uniqueVisitedMitra = visitedMitraSet.size
    const totalActiveDealers = activeDealersInScope.length
    const ratioMitraPct =
      totalActiveDealers > 0 ? ((uniqueVisitedMitra / totalActiveDealers) * 100).toFixed(1) : '0'

    // Unit Terlihat
    const filteredVisitIds = new Set(filteredVisits.map((v) => String(v.visit_id || '')))
    const liveUnitsInScope = bundle.facilities.filter((u) => {
      const st = u.contract_status.toLowerCase()
      const isLive = !st || st.includes('live') || st.includes('aktif')
      if (!isLive) return false
      const dlr = dealerMap.get(u.dealer_name.trim().toLowerCase())
      return isDealerInScope(dlr)
    })
    const liveFasSet = new Set<string>()
    const liveNopolSet = new Set<string>()
    liveUnitsInScope.forEach((u) => {
      if (u.no_fasilitas) liveFasSet.add(u.no_fasilitas.trim().toLowerCase())
      if (u.nopol) liveNopolSet.add(u.nopol.trim().toLowerCase())
    })

    const uniqueVisibleUnitsSet = new Set<string>()
    bundle.unitChecks.forEach((chk) => {
      if (!filteredVisitIds.has(chk.visit_id)) return
      const st = chk.status_keberadaan.toLowerCase()
      if (!(st === 'ya' || st.includes('terlihat'))) return
      const fas = chk.no_fasilitas.trim().toLowerCase()
      const nopol = chk.nopol.trim().toLowerCase()
      if ((fas && liveFasSet.has(fas)) || (nopol && liveNopolSet.has(nopol))) {
        uniqueVisibleUnitsSet.add(fas || nopol)
      }
    })
    const uniqueVisibleUnits = uniqueVisibleUnitsSet.size
    const totalLiveUnits = liveUnitsInScope.length
    const ratioUnitPct =
      totalLiveUnits > 0 ? ((uniqueVisibleUnits / totalLiveUnits) * 100).toFixed(1) : '0'

    // Daily Matrix dates (max 62 days)
    const dates: string[] = []
    const sDate = new Date(`${startDate}T00:00:00Z`)
    const eDate = new Date(`${endDate}T00:00:00Z`)
    if (!Number.isNaN(sDate.getTime()) && !Number.isNaN(eDate.getTime()) && sDate <= eDate) {
      const cur = new Date(sDate)
      let cnt = 0
      while (cur <= eDate && cnt < 62) {
        dates.push(cur.toISOString().slice(0, 10))
        cur.setUTCDate(cur.getUTCDate() + 1)
        cnt += 1
      }
    } else {
      dates.push(todayIso)
    }

    const visitCounts: Record<string, number> = {}
    const mdMaintCounts: Record<string, number> = {}
    const onbCounts: Record<string, number> = {}
    dates.forEach((d) => {
      visitCounts[d] = 0
      mdMaintCounts[d] = 0
      onbCounts[d] = 0
    })

    filteredVisits.forEach((v) => {
      const dStr = toWibDateStr(String(v.created_at || ''))
      if (visitCounts[dStr] !== undefined) visitCounts[dStr] += 1
    })
    filteredMdMaintain.forEach((m) => {
      const dStr = toWibDateStr(String(m.created_at || ''))
      if (mdMaintCounts[dStr] !== undefined) mdMaintCounts[dStr] += 1
    })
    combinedOnb.forEach((o) => {
      const dStr = toWibDateStr(String(o.created_at || ''))
      if (onbCounts[dStr] !== undefined) onbCounts[dStr] += 1
    })

    // Drill-down items
    const enrich = (item: ActivityHistoryItem): ActivityHistoryItem => {
      const emp = empMap.get(item.nip)
      return {
        ...item,
        picName: emp?.nama || item.nip || '-',
        picNip: item.nip || '-',
        picCabang: emp?.cabang || stripBranchPrefix(item.cabang) || '-',
        picIsActive: emp ? emp.isActive : true,
      }
    }

    const drilldownItems: ActivityHistoryItem[] = [
      ...filteredVisits.map((v) => enrich(mapVisitToActivityItem(v))),
      ...filteredMdAll.map((m) => enrich(mapVisitMdToActivityItem(m))),
      ...filteredOnbLegacy.map((o) => enrich(mapOnboardingToActivityItem(o))),
      ...filteredGps.map((g) => enrich(mapGpsToActivityItem(g))),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())

    return {
      filteredVisits,
      filteredMdMaintain,
      combinedOnb,
      drilldownItems,
      totalKunjungan,
      countFac,
      countMdMaint,
      countOnb,
      uniqueVisitedMitra,
      totalActiveDealers,
      ratioMitraPct,
      uniqueVisibleUnits,
      totalLiveUnits,
      ratioUnitPct,
      dates,
      visitCounts,
      mdMaintCounts,
      onbCounts,
    }
  }, [bundle, division, selectedBranches, selectedPics, startDate, endDate, empMap, todayIso])

  const visibleDrilldown = useMemo(() => {
    const q = detailSearch.trim().toLowerCase()
    return computed.drilldownItems.filter((item) => {
      if (listTab === 'VISIT' && item.type !== 'VISIT') return false
      if (listTab === 'MD_MAINT' && item.type !== 'VISIT_MD_MAINTAIN') return false
      if (listTab === 'ONB' && item.type !== 'ONBOARDING' && item.type !== 'VISIT_MD_ONBOARDING') {
        return false
      }
      if (listTab === 'GPS' && item.type !== 'GPS') return false
      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        String(item.picName || '').toLowerCase().includes(q) ||
        String(item.picNip || '').toLowerCase().includes(q) ||
        String(item.picCabang || '').toLowerCase().includes(q)
      )
    })
  }, [computed.drilldownItems, detailSearch, listTab])

  function applyPreset(preset: '7_DAYS' | 'THIS_MONTH' | '30_DAYS') {
    const t = getTodayWibIso()
    setEndDate(t)
    if (preset === '7_DAYS') setStartDate(getDaysAgoWib(6))
    else if (preset === '30_DAYS') setStartDate(getDaysAgoWib(29))
    else setStartDate(getMonthStartWib())
  }

  return (
    <div className="space-y-4 pb-16">
      {/* 1. HEADER & FILTER SECTION */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/80 space-y-3.5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-700 text-white flex items-center justify-center shadow-sm shrink-0">
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-black text-slate-900 uppercase tracking-wider">
                Laporan Activity (FAC &amp; MD)
              </h3>
              <p className="text-[10px] text-slate-400">
                Monitoring terpadu aktivitas kunjungan FAC &amp; MD (Maintain, Onboarding &amp;
                Fasilitas)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Kembali ke Dashboard"
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter Divisi Terpadu */}
        <div className="flex items-center space-x-1.5 bg-slate-100 p-1 rounded-2xl text-xs font-bold">
          {(
            [
              { value: 'ALL', label: 'Semua Divisi (FAC & MD)' },
              { value: 'FAC', label: 'Tim FAC' },
              { value: 'MD', label: 'Tim MD' },
            ] as { value: ActivityDivisionFilter; label: string }[]
          ).map((opt) => {
            const active = division === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDivision(opt.value)}
                className={`flex-1 py-1.5 px-2 rounded-xl transition text-center flex items-center justify-center gap-1 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.value === 'FAC' && <ShieldCheck className="h-3.5 w-3.5 text-amber-500" />}
                {opt.value === 'MD' && <Briefcase className="h-3.5 w-3.5 text-indigo-500" />}
                <span className="truncate">{opt.label}</span>
              </button>
            )
          })}
        </div>

        {/* Filter Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Multi-Select Cabang */}
          <div className="space-y-1 relative" ref={branchRef}>
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
              <Building2 className="h-3 w-3 text-teal-600" />
              <span>Cabang</span>
            </label>
            <button
              type="button"
              onClick={() => setBranchDropdownOpen((v) => !v)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-white focus:border-teal-500 transition flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="truncate">
                {selectedBranches.length === 0
                  ? 'Semua Cabang'
                  : selectedBranches.length === 1
                    ? selectedBranches[0]
                    : `${selectedBranches.length} Cabang Dipilih`}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>
            {branchDropdownOpen && (
              <div className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-1.5 min-w-[220px]">
                <div className="relative">
                  <Search className="h-3 w-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={branchSearch}
                    onChange={(e) => setBranchSearch(e.target.value)}
                    placeholder="Cari cabang..."
                    className="w-full pl-7 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] outline-none"
                  />
                </div>
                <div className="flex items-center justify-between px-1 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSelectedBranches(branchList)}
                    className="text-teal-600 hover:text-teal-800 cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBranches([])}
                    className="text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Reset (Semua)
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-0.5 pr-0.5">
                  {filteredBranchOptions.map((b) => {
                    const checked = selectedBranches.includes(b)
                    return (
                      <label
                        key={b}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-[11px] font-semibold text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBranches((prev) =>
                              prev.includes(b) ? prev.filter((x) => x !== b) : [...prev, b],
                            )
                          }
                          className="accent-teal-600 rounded"
                        />
                        <span className="truncate">{b}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Multi-Select Field PIC */}
          <div className="space-y-1 relative" ref={picRef}>
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
              <User className="h-3 w-3 text-teal-600" />
              <span>Field PIC</span>
            </label>
            <button
              type="button"
              onClick={() => setPicDropdownOpen((v) => !v)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 hover:bg-white focus:border-teal-500 transition flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className="truncate">
                {selectedPics.length === 0
                  ? 'Semua PIC'
                  : selectedPics.length === 1
                    ? empMap.get(selectedPics[0])?.nama || selectedPics[0]
                    : `${selectedPics.length} PIC Dipilih`}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>
            {picDropdownOpen && (
              <div className="absolute z-40 left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-1.5 min-w-[260px]">
                <div className="relative">
                  <Search className="h-3 w-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={picSearch}
                    onChange={(e) => setPicSearch(e.target.value)}
                    placeholder="Cari nama atau NIP PIC..."
                    className="w-full pl-7 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1 text-[10px] font-bold">
                  {(
                    [
                      { value: 'ALL', label: 'Semua' },
                      { value: 'ACTIVE', label: 'Aktif' },
                      { value: 'INACTIVE', label: 'Non-Aktif' },
                    ] as { value: PicStatusFilter; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => setPicStatusFilter(st.value)}
                      className={`py-1 px-1.5 rounded-lg text-center transition cursor-pointer ${
                        picStatusFilter === st.value
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between px-1 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setSelectedPics(picOptions.map((p) => p.nip))}
                    className="text-teal-600 hover:text-teal-800 cursor-pointer"
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPics([])}
                    className="text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    Reset (Semua)
                  </button>
                </div>
                <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
                  {picOptions.map((p) => {
                    const checked = selectedPics.includes(p.nip)
                    return (
                      <label
                        key={p.nip}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-[11px]"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedPics((prev) =>
                              prev.includes(p.nip)
                                ? prev.filter((x) => x !== p.nip)
                                : [...prev, p.nip],
                            )
                          }
                          className="accent-teal-600 rounded shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-bold text-slate-800 block truncate">{p.nama}</span>
                          <span className="text-[9px] text-slate-400">
                            {p.nip} • {p.cabang || '-'} {!p.isActive ? '• NONAKTIF' : ''}
                          </span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Date Range */}
          <div className="space-y-1">
            <label className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1">
              <CalendarDays className="h-3 w-3 text-teal-600" />
              <span>Periode Tanggal</span>
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-[11px] font-bold text-slate-800 focus:bg-white focus:border-teal-500 outline-none"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2 py-1.5 text-[11px] font-bold text-slate-800 focus:bg-white focus:border-teal-500 outline-none"
              />
            </div>
          </div>
        </div>

        {/* Quick Presets + Refresh */}
        <div className="flex items-center justify-between pt-1 text-[11px]">
          <div className="flex items-center space-x-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => applyPreset('7_DAYS')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition whitespace-nowrap cursor-pointer"
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => applyPreset('THIS_MONTH')}
              className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 font-bold transition whitespace-nowrap cursor-pointer"
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => applyPreset('30_DAYS')}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition whitespace-nowrap cursor-pointer"
            >
              30 Hari
            </button>
          </div>
          <button
            type="button"
            onClick={() => queryClient.invalidateQueries({ queryKey: ['activity-report-bundle'] })}
            className="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center space-x-1.5 shadow-xs transition shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 2. SUMMARY SCORECARDS (3 METRICS) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Scorecard 1: Total Kunjungan */}
        <div className="bg-gradient-to-br from-blue-500 to-indigo-600 text-white rounded-3xl p-4 shadow-sm relative overflow-hidden">
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-extrabold tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                Total Kunjungan
              </span>
              <Route className="h-4 w-4 text-white/80" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">{computed.totalKunjungan}</h2>
              <p className="text-[11px] text-blue-100 mt-0.5">
                Aktivitas visit mitra &amp; calon mitra
              </p>
            </div>
            <div className="pt-2 border-t border-white/20 flex items-center justify-between text-[10px] text-blue-100 font-medium gap-1 flex-wrap">
              <span>FAC: {computed.countFac}</span>
              <span>MD Maint: {computed.countMdMaint}</span>
              <span>Onboarding: {computed.countOnb}</span>
            </div>
          </div>
        </div>

        {/* Scorecard 2: Mitra Terkunjungi */}
        <div className="bg-gradient-to-br from-teal-500 to-emerald-600 text-white rounded-3xl p-4 shadow-sm relative overflow-hidden">
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-extrabold tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                Mitra Terkunjungi
              </span>
              <Store className="h-4 w-4 text-white/80" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">{computed.uniqueVisitedMitra}</h2>
              <p className="text-[11px] text-teal-100 mt-0.5">Dealer unik yang telah dikunjungi</p>
            </div>
            <div className="pt-2 border-t border-white/20 flex items-center justify-between text-[10px] text-teal-100 font-medium">
              <span>Rasio Cakupan:</span>
              <span className="font-extrabold text-white">
                {computed.uniqueVisitedMitra} / {computed.totalActiveDealers} (
                {computed.ratioMitraPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Scorecard 3: Unit Terlihat */}
        <div className="bg-gradient-to-br from-amber-500 to-orange-600 text-white rounded-3xl p-4 shadow-sm relative overflow-hidden">
          <div className="relative z-10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-extrabold tracking-wider bg-white/20 px-2 py-0.5 rounded-full">
                Unit Terlihat
              </span>
              <Eye className="h-4 w-4 text-white/80" />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">{computed.uniqueVisibleUnits}</h2>
              <p className="text-[11px] text-amber-100 mt-0.5">Fasilitas unik terverifikasi ada</p>
            </div>
            <div className="pt-2 border-t border-white/20 flex items-center justify-between text-[10px] text-amber-100 font-medium">
              <span>Rasio Cakupan Unit:</span>
              <span className="font-extrabold text-white">
                {computed.uniqueVisibleUnits} / {computed.totalLiveUnits} ({computed.ratioUnitPct}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. DAILY ACTIVITY MATRIX TABLE */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-2.5 h-4 bg-teal-600 rounded-full" />
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Matriks Harian Kunjungan
              </h4>
              <p className="text-[10px] text-slate-400">
                Tabel aktivitas per tanggal (geser ke samping untuk melihat seluruh hari)
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-1.5 text-[10px] text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full font-medium">
            <ArrowLeftRight className="h-3 w-3 text-slate-400" />
            <span>Scroll horizontal aktif</span>
          </div>
        </div>

        <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
          {isLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-teal-600 mx-auto mb-1" />
              Menghitung matriks aktivitas...
            </div>
          ) : (
            <table className="min-w-max w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="sticky left-0 bg-slate-100 z-20 px-3.5 py-2.5 font-bold text-slate-700 text-xs border-r border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] min-w-[165px]">
                    Aktivitas
                  </th>
                  {computed.dates.map((dStr) => {
                    const d = new Date(`${dStr}T00:00:00Z`)
                    const dd = String(d.getUTCDate()).padStart(2, '0')
                    const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
                    const dayName = DAY_NAMES_INDO[d.getUTCDay()]
                    const isToday = dStr === todayIso
                    return (
                      <th
                        key={dStr}
                        className={`px-3 py-2 text-center font-bold whitespace-nowrap min-w-[65px] border-r border-slate-100 ${
                          isToday ? 'bg-teal-50 text-teal-900 border-teal-200' : 'text-slate-700'
                        }`}
                      >
                        <div className={`text-[11px] ${isToday ? 'font-extrabold text-teal-800' : ''}`}>
                          {dd}/{mm}
                        </div>
                        <div
                          className={`text-[9px] ${
                            isToday ? 'text-teal-600 font-bold' : 'text-slate-400 font-normal'
                          }`}
                        >
                          {dayName}
                        </div>
                      </th>
                    )
                  })}
                  <th className="px-4 py-2 text-center font-black text-teal-900 bg-teal-50/90 whitespace-nowrap min-w-[90px]">
                    <div className="text-[11px]">Total</div>
                    <div className="text-[9px] font-normal text-teal-700">Periode</div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {(division === 'ALL' || division === 'FAC') && (
                  <tr className="hover:bg-slate-50/70 transition">
                    <td className="sticky left-0 bg-white z-10 px-3.5 py-2.5 font-bold text-slate-800 text-xs border-r border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <div className="w-6 h-6 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                          <ClipboardCheck className="h-3.5 w-3.5" />
                        </div>
                        <span>Visit Mitra (FAC)</span>
                      </div>
                    </td>
                    {computed.dates.map((dStr) => {
                      const c = computed.visitCounts[dStr] || 0
                      return (
                        <td
                          key={dStr}
                          className={`px-3 py-2.5 text-center border-r border-slate-100 ${
                            dStr === todayIso ? 'bg-teal-50/30' : ''
                          }`}
                        >
                          {c > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold text-[11px]">
                              {c}
                            </span>
                          ) : (
                            <span className="text-slate-300 font-mono text-[11px]">-</span>
                          )}
                        </td>
                      )
                    })}
                    <td className="px-4 py-2.5 text-center font-black text-blue-700 bg-blue-50/50">
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-black text-xs">
                        {computed.countFac}
                      </span>
                    </td>
                  </tr>
                )}

                {(division === 'ALL' || division === 'MD') && (
                  <>
                    <tr className="hover:bg-slate-50/70 transition">
                      <td className="sticky left-0 bg-white z-10 px-3.5 py-2.5 font-bold text-slate-800 text-xs border-r border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                            <Briefcase className="h-3.5 w-3.5" />
                          </div>
                          <span>Maintain Mitra (MD)</span>
                        </div>
                      </td>
                      {computed.dates.map((dStr) => {
                        const c = computed.mdMaintCounts[dStr] || 0
                        return (
                          <td
                            key={dStr}
                            className={`px-3 py-2.5 text-center border-r border-slate-100 ${
                              dStr === todayIso ? 'bg-teal-50/30' : ''
                            }`}
                          >
                            {c > 0 ? (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-bold text-[11px]">
                                {c}
                              </span>
                            ) : (
                              <span className="text-slate-300 font-mono text-[11px]">-</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="px-4 py-2.5 text-center font-black text-indigo-700 bg-indigo-50/50">
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white font-black text-xs">
                          {computed.countMdMaint}
                        </span>
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-50/70 transition">
                      <td className="sticky left-0 bg-white z-10 px-3.5 py-2.5 font-bold text-slate-800 text-xs border-r border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                            <UserPlus className="h-3.5 w-3.5" />
                          </div>
                          <span>Onboarding (MD)</span>
                        </div>
                      </td>
                      {computed.dates.map((dStr) => {
                        const c = computed.onbCounts[dStr] || 0
                        return (
                          <td
                            key={dStr}
                            className={`px-3 py-2.5 text-center border-r border-slate-100 ${
                              dStr === todayIso ? 'bg-teal-50/30' : ''
                            }`}
                          >
                            {c > 0 ? (
                              <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 font-bold text-[11px]">
                                {c}
                              </span>
                            ) : (
                              <span className="text-slate-300 font-mono text-[11px]">-</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="px-4 py-2.5 text-center font-black text-teal-700 bg-teal-50/50">
                        <span className="px-2.5 py-0.5 rounded-full bg-teal-600 text-white font-black text-xs">
                          {computed.countOnb}
                        </span>
                      </td>
                    </tr>
                  </>
                )}

                {/* Grand Total */}
                <tr className="bg-slate-50 font-extrabold border-t border-slate-200">
                  <td className="sticky left-0 bg-slate-100 z-10 px-3.5 py-2.5 font-black text-slate-900 text-xs border-r border-slate-200 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 rounded-lg bg-slate-800 text-white flex items-center justify-center shrink-0">
                        <Calculator className="h-3.5 w-3.5" />
                      </div>
                      <span>Total Kunjungan</span>
                    </div>
                  </td>
                  {computed.dates.map((dStr) => {
                    const c =
                      (division !== 'MD' ? computed.visitCounts[dStr] || 0 : 0) +
                      (division !== 'FAC'
                        ? (computed.mdMaintCounts[dStr] || 0) + (computed.onbCounts[dStr] || 0)
                        : 0)
                    return (
                      <td
                        key={dStr}
                        className={`px-3 py-2.5 text-center border-r border-slate-200 ${
                          dStr === todayIso ? 'bg-teal-100/50' : ''
                        }`}
                      >
                        {c > 0 ? (
                          <span className="font-extrabold text-slate-900 text-xs">{c}</span>
                        ) : (
                          <span className="text-slate-300 font-mono text-[11px]">-</span>
                        )}
                      </td>
                    )
                  })}
                  <td className="px-4 py-2.5 text-center font-black text-white bg-teal-700">
                    <span className="text-sm font-black">{computed.totalKunjungan}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* 4. DETAIL AKTIVITAS KUNJUNGAN */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-2.5 h-4 bg-indigo-600 rounded-full" />
            <div>
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                Detail Aktivitas Kunjungan
              </h4>
              <p className="text-[10px] text-slate-400">
                Daftar seluruh aktivitas visit PIC sesuai cakupan cabang &amp; periode
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full">
            Menampilkan {visibleDrilldown.length} aktivitas
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={detailSearch}
            onChange={(e) => setDetailSearch(e.target.value)}
            placeholder="Cari nama mitra, PIC, NIP, cabang, atau catatan aktivitas..."
            className="w-full pl-8 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none transition"
          />
          {detailSearch && (
            <button
              type="button"
              onClick={() => setDetailSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="grid grid-cols-5 gap-1.5 text-[10px] sm:text-[11px] font-bold">
          {(
            [
              { value: 'ALL', label: 'Semua' },
              { value: 'VISIT', label: 'Visit FAC' },
              { value: 'MD_MAINT', label: 'Maintain MD' },
              { value: 'ONB', label: 'Onboarding' },
              { value: 'GPS', label: 'GPS Maint.' },
            ] as { value: ActivityListTab; label: string }[]
          ).map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setListTab(t.value)}
              className={`py-1.5 px-2 rounded-xl text-center transition truncate cursor-pointer ${
                listTab === t.value
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Cards */}
        {isLoading ? (
          <div className="py-8 text-center text-xs text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1" />
            Memuat detail aktivitas kunjungan...
          </div>
        ) : visibleDrilldown.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            Tidak ada aktivitas yang cocok dengan filter &amp; periode yang dipilih.
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleDrilldown.slice(0, 100).map((item) => {
              const iconEl =
                item.type === 'VISIT' ? (
                  <ClipboardCheck className="h-4 w-4 text-blue-600" />
                ) : item.type === 'VISIT_MD_MAINTAIN' ? (
                  <Handshake className="h-4 w-4 text-indigo-600" />
                ) : item.type === 'GPS' ? (
                  <Satellite className="h-4 w-4 text-emerald-600" />
                ) : (
                  <UserPlus className="h-4 w-4 text-teal-600" />
                )

              return (
                <div
                  key={`${item.type}-${item.id}`}
                  className="bg-slate-50/70 hover:bg-white p-3.5 rounded-2xl border border-slate-200 transition space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0">
                        {iconEl}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                            {item.typeLabel}
                          </span>
                          <span className="text-[10px] font-bold text-indigo-700 truncate">
                            {item.picName} ({item.picNip})
                          </span>
                          {item.picCabang && item.picCabang !== '-' && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                              {item.picCabang}
                            </span>
                          )}
                        </div>
                        <h5 className="font-bold text-xs text-slate-900 truncate mt-0.5">
                          {item.title}
                        </h5>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-900 hover:text-white text-slate-700 border border-slate-200 text-[11px] font-bold flex items-center gap-1 shrink-0 transition cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Detail</span>
                    </button>
                  </div>

                  <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-100 space-y-0.5">
                    <div className="font-medium text-slate-800 truncate">{item.subtitle}</div>
                    <div className="text-[10px] text-slate-500 line-clamp-2 italic">
                      {item.notes}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDisplayDateTime(item.createdAt)}
                    </span>
                    {item.photos.length > 0 && (
                      <span className="font-semibold text-slate-500">
                        {item.photos.length} Foto Bukti
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
            {visibleDrilldown.length > 100 && (
              <p className="text-center text-[11px] text-slate-400 py-2">
                Menampilkan 100 aktivitas terbaru dari total {visibleDrilldown.length}. Gunakan
                pencarian atau persempit rentang tanggal untuk melihat sisanya.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Modal Detail (Read-Only) */}
      <ActivityDetailModal
        item={selectedItem}
        allowEdit={false}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  )
}
