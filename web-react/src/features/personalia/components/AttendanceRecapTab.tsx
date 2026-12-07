import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  FilterX,
  HeartPulse,
  Laptop,
  ListChecks,
  Loader2,
  Plane,
  RefreshCw,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  MultiSelectDropdown,
  type MultiSelectOption,
} from '@/components/ui/MultiSelectDropdown'
import { fetchOrgUnits } from '@/features/organization/services/organizationService'
import {
  ATT_STATUS_OPTIONS,
  computeAttendanceRecap,
  exportAttendanceCsv,
  fetchAttendanceRawLogs,
  formatLocalIsoDate,
  type AttCategory,
} from '@/features/personalia/services/attendanceRecapService'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'
import { formatDateId } from '@/lib/utils'

interface AttendanceRecapTabProps {
  employees: EmployeeDirectoryItem[]
}

export function AttendanceRecapTab({ employees }: AttendanceRecapTabProps) {
  const todayStr = useMemo(() => formatLocalIsoDate(new Date()), [])

  const [startDate, setStartDate] = useState(todayStr)
  const [endDate, setEndDate] = useState(todayStr)
  const [selectedHo, setSelectedHo] = useState<string[]>([])
  const [selectedArea, setSelectedArea] = useState<string[]>([])
  const [selectedCabang, setSelectedCabang] = useState<string[]>([])
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([])
  const [selectedStatuses, setSelectedStatuses] = useState<AttCategory[]>([])
  const [viewMode, setViewMode] = useState<'summary' | 'daily'>('summary')

  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })

  const effectiveEndDate = startDate > endDate ? startDate : endDate

  const {
    data: rawLogs = { absensiLogs: [], izinLogs: [] },
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['personalia-attendance-raw', startDate, effectiveEndDate],
    queryFn: () => fetchAttendanceRawLogs(startDate, effectiveEndDate),
  })

  // Opsi Multi-Select dari master unit & karyawan aktif
  const hoOptions = useMemo<MultiSelectOption[]>(
    () =>
      units
        .filter((u) => ['HO', 'DIREKTORAT', 'DIVISI'].includes(u.tipe_unit.toUpperCase()))
        .map((u) => ({ value: u.id_unit, label: u.nama_unit, sublabel: u.tipe_unit })),
    [units],
  )
  const areaOptions = useMemo<MultiSelectOption[]>(
    () =>
      units
        .filter((u) => ['AREA', 'REGION', 'WILAYAH'].includes(u.tipe_unit.toUpperCase()))
        .map((u) => ({ value: u.id_unit, label: u.nama_unit })),
    [units],
  )
  const cabangOptions = useMemo<MultiSelectOption[]>(
    () =>
      units
        .filter((u) => u.tipe_unit.toUpperCase() === 'CABANG')
        .map((u) => ({ value: u.id_unit, label: u.nama_unit })),
    [units],
  )
  const employeeOptions = useMemo<MultiSelectOption[]>(
    () =>
      employees
        .filter(
          (e) =>
            e.is_active && e.status_kerja.toUpperCase() !== 'CALON' && !e.nip.startsWith('CAND-'),
        )
        .map((e) => ({
          value: e.nip,
          label: e.name,
          sublabel: `${e.nip} • ${e.cabang}`,
        })),
    [employees],
  )
  const statusOptions = useMemo<MultiSelectOption[]>(
    () => ATT_STATUS_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    [],
  )

  const computed = useMemo(
    () =>
      computeAttendanceRecap({
        startDate,
        endDate: effectiveEndDate,
        employees,
        units,
        logs: rawLogs,
        selectedHo,
        selectedArea,
        selectedCabang,
        selectedEmployees,
        selectedStatuses,
      }),
    [
      startDate,
      effectiveEndDate,
      employees,
      units,
      rawLogs,
      selectedHo,
      selectedArea,
      selectedCabang,
      selectedEmployees,
      selectedStatuses,
    ],
  )

  function applyPreset(preset: 'today' | 'week' | 'month') {
    const now = new Date()
    const end = formatLocalIsoDate(now)
    if (preset === 'today') {
      setStartDate(end)
      setEndDate(end)
    } else if (preset === 'week') {
      const s = new Date(now)
      s.setDate(s.getDate() - 6)
      setStartDate(formatLocalIsoDate(s))
      setEndDate(end)
    } else {
      const s = new Date(now.getFullYear(), now.getMonth(), 1)
      setStartDate(formatLocalIsoDate(s))
      setEndDate(end)
    }
  }

  function resetAllFilters() {
    setStartDate(todayStr)
    setEndDate(todayStr)
    setSelectedHo([])
    setSelectedArea([])
    setSelectedCabang([])
    setSelectedEmployees([])
    setSelectedStatuses([])
    setViewMode('summary')
  }

  function toggleStatusChip(cat: AttCategory) {
    setSelectedStatuses((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    )
  }

  function inspectEmployeeDaily(nip: string) {
    setSelectedEmployees([nip])
    setViewMode('daily')
  }

  const statusMetaMap = useMemo(
    () => new Map(ATT_STATUS_OPTIONS.map((o) => [o.value, o])),
    [],
  )

  const kpiCards: {
    key: AttCategory
    label: string
    icon: typeof CheckCircle2
    baseCls: string
    activeRing: string
    titleCls: string
    numCls: string
  }[] = [
    {
      key: 'TEPAT_WAKTU',
      label: 'Tepat Waktu',
      icon: CheckCircle2,
      baseCls: 'bg-emerald-50/90 hover:bg-emerald-100 border-emerald-200',
      activeRing: 'ring-2 ring-emerald-500',
      titleCls: 'text-emerald-700',
      numCls: 'text-emerald-900',
    },
    {
      key: 'TERLAMBAT',
      label: 'Terlambat',
      icon: Clock,
      baseCls: 'bg-rose-50/90 hover:bg-rose-100 border-rose-200',
      activeRing: 'ring-2 ring-rose-500',
      titleCls: 'text-rose-700',
      numCls: 'text-rose-900',
    },
    {
      key: 'WFH',
      label: 'WFH / Dinas',
      icon: Laptop,
      baseCls: 'bg-sky-50/90 hover:bg-sky-100 border-sky-200',
      activeRing: 'ring-2 ring-sky-500',
      titleCls: 'text-sky-700',
      numCls: 'text-sky-900',
    },
    {
      key: 'CUTI',
      label: 'Cuti',
      icon: Plane,
      baseCls: 'bg-violet-50/90 hover:bg-violet-100 border-violet-200',
      activeRing: 'ring-2 ring-violet-500',
      titleCls: 'text-violet-700',
      numCls: 'text-violet-900',
    },
    {
      key: 'SAKIT',
      label: 'Sakit',
      icon: HeartPulse,
      baseCls: 'bg-amber-50/90 hover:bg-amber-100 border-amber-200',
      activeRing: 'ring-2 ring-amber-500',
      titleCls: 'text-amber-700',
      numCls: 'text-amber-900',
    },
    {
      key: 'BELUM_ABSEN',
      label: 'Belum Absen',
      icon: AlertTriangle,
      baseCls: 'bg-slate-100 hover:bg-slate-200 border-slate-300',
      activeRing: 'ring-2 ring-slate-600',
      titleCls: 'text-slate-700',
      numCls: 'text-slate-900',
    },
  ]

  return (
    <div className="space-y-4">
      {/* Filter & Control Card — identik screens/personalia.html */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-8 h-8 bg-teal-50 rounded-xl flex items-center justify-center text-teal-600 shrink-0 border border-teal-100">
              <CalendarCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-slate-800 text-xs sm:text-sm truncate">
                Rekap Absensi Karyawan
              </h4>
              <p className="text-[10px] text-slate-500 truncate">
                Pantau status kehadiran sebagian atau seluruh karyawan dengan filter multi-pilih.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-[10px] font-bold transition flex items-center space-x-1 cursor-pointer"
            >
              <FilterX className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportAttendanceCsv(viewMode, computed.summaryRows, computed.dailyRows)
              }
              className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-[10px] font-bold transition flex items-center space-x-1 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void refetch()}
              disabled={isFetching}
              title="Muat Ulang Data Absensi"
              className="w-8 h-8 bg-teal-600 hover:bg-teal-700 text-white rounded-xl transition flex items-center justify-center shadow-xs cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Row 1: Range Waktu + Preset Cepat */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
          <div className="md:col-span-3">
            <label className="text-[10px] font-bold text-slate-500 mb-1 flex items-center gap-1">
              <Calendar className="h-3 w-3 text-teal-600" /> Tanggal Mulai
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                const v = e.target.value
                setStartDate(v)
                if (v > endDate) setEndDate(v)
              }}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-teal-500 focus:bg-white transition"
            />
          </div>
          <div className="md:col-span-3">
            <label className="text-[10px] font-bold text-slate-500 mb-1 flex items-center gap-1">
              <CalendarCheck className="h-3 w-3 text-teal-600" /> Tanggal Akhir
            </label>
            <input
              type="date"
              value={effectiveEndDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-teal-500 focus:bg-white transition"
            />
          </div>
          <div className="md:col-span-6 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-400 mr-1">Cepat:</span>
            <button
              type="button"
              onClick={() => applyPreset('today')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 text-[10px] font-bold transition cursor-pointer"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => applyPreset('week')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 text-[10px] font-bold transition cursor-pointer"
            >
              7 Hari Terakhir
            </button>
            <button
              type="button"
              onClick={() => applyPreset('month')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-teal-50 hover:text-teal-700 text-slate-600 text-[10px] font-bold transition cursor-pointer"
            >
              Bulan Ini
            </button>
          </div>
        </div>

        {/* Row 2: 5 Multi-Select Filters (HO, Area, Cabang, Nama Karyawan, Status Absensi) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-1">
          <MultiSelectDropdown
            label="Head Office (HO)"
            allLabel="Semua HO"
            searchPlaceholder="Cari HO..."
            options={hoOptions}
            selected={selectedHo}
            onChange={setSelectedHo}
          />
          <MultiSelectDropdown
            label="Area"
            allLabel="Semua Area"
            searchPlaceholder="Cari Area..."
            options={areaOptions}
            selected={selectedArea}
            onChange={setSelectedArea}
          />
          <MultiSelectDropdown
            label="Cabang"
            allLabel="Semua Cabang"
            searchPlaceholder="Cari Cabang..."
            options={cabangOptions}
            selected={selectedCabang}
            onChange={setSelectedCabang}
          />
          <MultiSelectDropdown
            label="Nama Karyawan"
            allLabel="Semua Karyawan"
            searchPlaceholder="Cari nama / NIP..."
            options={employeeOptions}
            selected={selectedEmployees}
            onChange={setSelectedEmployees}
          />
          <MultiSelectDropdown
            label="Status Absensi"
            allLabel="Semua Status"
            showSearch={false}
            options={statusOptions}
            selected={selectedStatuses}
            onChange={(next) => setSelectedStatuses(next as AttCategory[])}
          />
        </div>
      </div>

      {/* 6 KPI Scorecards (Klik untuk filter cepat status) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {kpiCards.map(({ key, label, icon: Icon, baseCls, activeRing, titleCls, numCls }) => {
          const active = selectedStatuses.includes(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleStatusChip(key)}
              className={`border rounded-2xl p-2.5 text-left transition active:scale-95 cursor-pointer ${baseCls} ${
                active ? activeRing : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[10px] font-bold uppercase ${titleCls}`}>{label}</span>
                <Icon className={`h-3.5 w-3.5 ${titleCls}`} />
              </div>
              <div className={`text-lg font-black mt-1 ${numCls}`}>{computed.totals[key]}</div>
            </button>
          )
        })}
      </div>

      {/* View Mode Switcher & Table Container */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setViewMode('summary')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'summary'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Users className="h-3.5 w-3.5 text-teal-600" />
              <span>Ringkasan Karyawan</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5 text-indigo-600" />
              <span>Detail Harian</span>
            </button>
          </div>
          <div className="text-[11px] font-semibold text-slate-500">
            Menampilkan {computed.summaryRows.length} karyawan • {computed.dailyRows.length} catatan
            harian ({computed.dayCount} hari)
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin text-teal-600 mx-auto mb-1.5" />
            Memuat rekap absensi...
          </div>
        ) : viewMode === 'summary' ? (
          /* Tabel Ringkasan Karyawan (9 kolom) */
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="p-3">Karyawan</th>
                  <th className="p-3">Unit / Cabang</th>
                  <th className="p-3 text-center text-emerald-700">Tepat Waktu</th>
                  <th className="p-3 text-center text-rose-700">Terlambat</th>
                  <th className="p-3 text-center text-sky-700">WFH/Dinas</th>
                  <th className="p-3 text-center text-violet-700">Cuti</th>
                  <th className="p-3 text-center text-amber-700">Sakit</th>
                  <th className="p-3 text-center text-slate-700">Belum Absen</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-slate-100 bg-white">
                {computed.summaryRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-slate-400">
                      Tidak ada data karyawan yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  computed.summaryRows.map((r) => (
                    <tr key={r.nip} className="hover:bg-slate-50 transition">
                      <td className="p-3">
                        <div className="font-bold text-slate-800">{r.nama}</div>
                        <div className="text-[10px] text-slate-400">
                          NIP: {r.nip} • {r.jabatan}
                        </div>
                      </td>
                      <td className="p-3 font-semibold text-slate-600">{r.cabang}</td>
                      <td
                        className={`p-3 text-center font-extrabold ${
                          r.TEPAT_WAKTU > 0 ? 'text-emerald-700' : 'text-slate-300'
                        }`}
                      >
                        {r.TEPAT_WAKTU}
                      </td>
                      <td
                        className={`p-3 text-center font-extrabold ${
                          r.TERLAMBAT > 0 ? 'text-rose-700' : 'text-slate-300'
                        }`}
                      >
                        {r.TERLAMBAT}
                      </td>
                      <td
                        className={`p-3 text-center font-extrabold ${
                          r.WFH > 0 ? 'text-sky-700' : 'text-slate-300'
                        }`}
                      >
                        {r.WFH}
                      </td>
                      <td
                        className={`p-3 text-center font-extrabold ${
                          r.CUTI > 0 ? 'text-violet-700' : 'text-slate-300'
                        }`}
                      >
                        {r.CUTI}
                      </td>
                      <td
                        className={`p-3 text-center font-extrabold ${
                          r.SAKIT > 0 ? 'text-amber-700' : 'text-slate-300'
                        }`}
                      >
                        {r.SAKIT}
                      </td>
                      <td
                        className={`p-3 text-center font-extrabold ${
                          r.BELUM_ABSEN > 0 ? 'text-slate-700' : 'text-slate-300'
                        }`}
                      >
                        {r.BELUM_ABSEN}
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => inspectEmployeeDaily(r.nip)}
                          className="px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 font-bold text-[10px] transition cursor-pointer"
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* Tabel Detail Harian (7 kolom) */
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse min-w-[820px]">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="p-3">Tanggal</th>
                  <th className="p-3">Karyawan</th>
                  <th className="p-3">Unit / Cabang</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-center">Masuk</th>
                  <th className="p-3 text-center">Pulang</th>
                  <th className="p-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="text-xs divide-y divide-slate-100 bg-white">
                {computed.dailyRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400">
                      Tidak ada log kehadiran harian pada rentang &amp; filter ini.
                    </td>
                  </tr>
                ) : (
                  computed.dailyRows.map((r) => {
                    const meta = statusMetaMap.get(r.kategori)
                    return (
                      <tr key={`${r.tanggal}-${r.nip}`} className="hover:bg-slate-50 transition">
                        <td className="p-3 font-bold text-slate-700 whitespace-nowrap">
                          {formatDateId(r.tanggal)}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-800">{r.nama}</div>
                          <div className="text-[10px] text-slate-400">NIP: {r.nip}</div>
                        </td>
                        <td className="p-3 font-semibold text-slate-600">{r.cabang}</td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              meta?.badgeCls || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {meta?.label || r.kategori}
                          </span>
                        </td>
                        <td className="p-3 text-center font-bold text-slate-700">{r.jamMasuk}</td>
                        <td className="p-3 text-center font-bold text-slate-700">{r.jamPulang}</td>
                        <td className="p-3 text-slate-600">{r.keterangan}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
