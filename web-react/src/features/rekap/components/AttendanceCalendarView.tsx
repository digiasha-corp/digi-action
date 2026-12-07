import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Fingerprint,
  HeartPulse,
  Laptop,
  Loader2,
  Plane,
  RefreshCw,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  DAY_NAMES_ID,
  evaluateDateAttendance,
  fetchMonthlyAttendanceForNip,
  formatIsoDateLocal,
  MONTH_NAMES_ID,
} from '@/features/rekap/services/rekapService'
import type { CalendarDayRecord } from '@/features/rekap/types'

interface AttendanceCalendarViewProps {
  nip: string
  onOpenLightbox?: (url: string) => void
}

export function AttendanceCalendarView({ nip, onOpenLightbox }: AttendanceCalendarViewProps) {
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [selectedDay, setSelectedDay] = useState<CalendarDayRecord | null>(null)
  const [localLightbox, setLocalLightbox] = useState<string | null>(null)

  const {
    data = { absenLogs: [], izinLogs: [] },
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['rekap-monthly-calendar', nip, year, month],
    queryFn: () => fetchMonthlyAttendanceForNip(nip, year, month),
    enabled: Boolean(nip),
  })

  const { startOffset, days, stats } = useMemo(() => {
    const todayStr = formatIsoDateLocal(new Date())
    const firstDow = new Date(year, month, 1).getDay()
    const offset = (firstDow + 6) % 7 // SEN = 0 .. MIN = 6
    const totalDays = new Date(year, month + 1, 0).getDate()

    const counts = {
      TEPAT_WAKTU: 0,
      TERLAMBAT: 0,
      WFH_ONTIME: 0,
      CUTI: 0,
      SAKIT: 0,
      ALPHA: 0,
    }

    const list: CalendarDayRecord[] = []
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const dow = new Date(year, month, d).getDay()
      const isSunday = dow === 0
      const isSaturday = dow === 6
      const isFuture = dateStr > todayStr
      const isToday = dateStr === todayStr

      const dayAbsenLogs = data.absenLogs.filter(
        (item) => item.timestamp && String(item.timestamp).slice(0, 10) === dateStr,
      )
      const dayIzinLogs = data.izinLogs.filter((item) => {
        const start = item.tgl_mulai ? String(item.tgl_mulai).slice(0, 10) : ''
        const end = item.tgl_selesai ? String(item.tgl_selesai).slice(0, 10) : start
        return Boolean(start && end && dateStr >= start && dateStr <= end)
      })

      const evalResult = evaluateDateAttendance(
        dateStr,
        dayAbsenLogs,
        dayIzinLogs,
        isFuture,
        isSunday,
      )

      if (evalResult.category in counts) {
        counts[evalResult.category as keyof typeof counts] += 1
      }

      list.push({
        dateStr,
        dayNum: d,
        dayOfWeek: dow,
        isToday,
        isSunday,
        isSaturday,
        isFuture,
        evalResult,
        absenLogs: dayAbsenLogs,
        izinLogs: dayIzinLogs,
      })
    }

    return { startOffset: offset, days: list, stats: counts }
  }, [year, month, data])

  function changeMonth(delta: number) {
    const next = new Date(year, month + delta, 1)
    setYear(next.getFullYear())
    setMonth(next.getMonth())
  }

  function jumpToToday() {
    const d = new Date()
    setYear(d.getFullYear())
    setMonth(d.getMonth())
  }

  function openPhoto(url: string) {
    if (onOpenLightbox) onOpenLightbox(url)
    else setLocalLightbox(url)
  }

  const statCards = [
    {
      label: 'Tepat Waktu',
      count: stats.TEPAT_WAKTU,
      icon: CheckCircle2,
      wrapCls: 'bg-emerald-50/80 border-emerald-200/80',
      iconCls: 'bg-emerald-100 text-emerald-700',
      labelCls: 'text-emerald-800',
      numCls: 'text-emerald-900',
      unitCls: 'text-emerald-700',
    },
    {
      label: 'Terlambat / >09',
      count: stats.TERLAMBAT,
      icon: Clock,
      wrapCls: 'bg-rose-50/80 border-rose-200/80',
      iconCls: 'bg-rose-100 text-rose-700',
      labelCls: 'text-rose-800',
      numCls: 'text-rose-900',
      unitCls: 'text-rose-700',
    },
    {
      label: 'WFH / Izin ≤09',
      count: stats.WFH_ONTIME,
      icon: Laptop,
      wrapCls: 'bg-amber-50/80 border-amber-200/80',
      iconCls: 'bg-amber-100 text-amber-700',
      labelCls: 'text-amber-800',
      numCls: 'text-amber-900',
      unitCls: 'text-amber-700',
    },
    {
      label: 'Cuti',
      count: stats.CUTI,
      icon: Plane,
      wrapCls: 'bg-blue-50/80 border-blue-200/80',
      iconCls: 'bg-blue-100 text-blue-700',
      labelCls: 'text-blue-800',
      numCls: 'text-blue-900',
      unitCls: 'text-blue-700',
    },
    {
      label: 'Sakit',
      count: stats.SAKIT,
      icon: HeartPulse,
      wrapCls: 'bg-slate-100/90 border-slate-300/80',
      iconCls: 'bg-slate-200 text-slate-700',
      labelCls: 'text-slate-700',
      numCls: 'text-slate-800',
      unitCls: 'text-slate-600',
    },
    {
      label: 'Belum Absen / Alpha',
      count: stats.ALPHA,
      icon: AlertTriangle,
      wrapCls: 'bg-red-50/80 border-red-200/80',
      iconCls: 'bg-red-100 text-red-700',
      labelCls: 'text-red-800',
      numCls: 'text-red-900',
      unitCls: 'text-red-700',
    },
  ]

  return (
    <div className="space-y-3.5">
      {/* Month Navigation Bar — identik screens/rekap_absen.html */}
      <div className="bg-white rounded-2xl p-3 shadow-xs border border-slate-200/80 flex items-center justify-between">
        <button
          type="button"
          onClick={() => changeMonth(-1)}
          className="w-9 h-9 rounded-xl hover:bg-slate-100 active:scale-95 text-slate-700 flex items-center justify-center transition border border-slate-200 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center space-x-2">
          <h3 className="text-sm font-extrabold text-slate-800">
            {MONTH_NAMES_ID[month]} {year}
          </h3>
          <button
            type="button"
            onClick={jumpToToday}
            className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 transition cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            title="Refresh"
            className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 active:scale-95 text-slate-600 flex items-center justify-center transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => changeMonth(1)}
          className="w-9 h-9 rounded-xl hover:bg-slate-100 active:scale-95 text-slate-700 flex items-center justify-center transition border border-slate-200 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* 6 Kartu Statistik Rekapitulasi Bulan Terpilih */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {statCards.map((c) => {
          const Icon = c.icon
          return (
            <div
              key={c.label}
              className={`border rounded-2xl p-2.5 flex items-center space-x-2.5 ${c.wrapCls}`}
            >
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${c.iconCls}`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <span className={`text-[10px] font-bold uppercase block truncate ${c.labelCls}`}>
                  {c.label}
                </span>
                <div className="flex items-baseline space-x-1">
                  <span className={`text-lg font-black leading-none ${c.numCls}`}>{c.count}</span>
                  <span className={`text-[10px] ${c.unitCls}`}>hari</span>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Kalender Grid Card */}
      <div className="bg-white rounded-3xl p-3.5 shadow-sm border border-slate-200/80 space-y-3">
        <div className="grid grid-cols-7 text-center font-bold text-[11px] text-slate-400 py-1 border-b border-slate-100">
          <div>SEN</div>
          <div>SEL</div>
          <div>RAB</div>
          <div>KAM</div>
          <div>JUM</div>
          <div className="text-amber-500">SAB</div>
          <div className="text-red-500">MIN</div>
        </div>

        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-teal-600 mb-2" />
            <span>Memuat kalender presensi...</span>
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 min-h-[260px]">
            {Array.from({ length: startOffset }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="aspect-square rounded-2xl bg-slate-50/30 border border-dashed border-slate-100 opacity-30 pointer-events-none"
              />
            ))}
            {days.map((day) => (
              <button
                key={day.dateStr}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`aspect-square flex flex-col items-center justify-center rounded-2xl border cursor-pointer transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-95 ${day.evalResult.bgClass} ${day.evalResult.borderClass} ${
                  day.isToday ? 'ring-2 ring-teal-600 shadow-md' : ''
                }`}
              >
                <span className={`text-sm sm:text-base font-black ${day.evalResult.numClass}`}>
                  {day.dayNum}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* MODAL DETAIL PRESENSI & PERIZINAN HARIAN */}
      {selectedDay && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedDay(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 text-white flex items-center justify-between bg-slate-900">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-widest opacity-80 block">
                  {DAY_NAMES_ID[selectedDay.dayOfWeek]}
                </span>
                <h3 className="text-base font-extrabold">
                  {selectedDay.dayNum} {MONTH_NAMES_ID[month]} {year}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 max-h-[75dvh] overflow-y-auto text-xs">
              {/* Status Banner Utama */}
              <div
                className={`p-3 rounded-2xl flex items-center space-x-3 border ${selectedDay.evalResult.bgClass} ${selectedDay.evalResult.borderClass}`}
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider block text-slate-600">
                    Status Presensi
                  </span>
                  <p className={`text-sm font-extrabold mt-0.5 ${selectedDay.evalResult.numClass}`}>
                    {selectedDay.evalResult.name}
                  </p>
                  {selectedDay.evalResult.subTime && (
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {selectedDay.evalResult.subTime}
                    </p>
                  )}
                </div>
              </div>

              {/* Log Presensi Masuk / Pulang */}
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                    <Fingerprint className="h-4 w-4 text-teal-600" />
                    Log Presensi Masuk / Pulang
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded font-bold bg-slate-100 text-slate-600">
                    {selectedDay.absenLogs.length} log
                  </span>
                </div>

                {selectedDay.absenLogs.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Tidak ada catatan presensi masuk/pulang pada tanggal ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedDay.absenLogs.map((log, i) => {
                      const timeStr = log.timestamp
                        ? new Date(log.timestamp).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '-'
                      const photo = log.selfie_url || log.foto_url
                      return (
                        <div
                          key={log.id || i}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800 block">
                              {log.jenis_absen || 'Presensi'} •{' '}
                              <span className="font-mono text-teal-700">{timeStr}</span>
                            </span>
                            <span className="text-[10px] text-slate-500 block">
                              {log.lokasi_absen || log.cabang || '-'}
                              {log.menit_terlambat && log.menit_terlambat > 0
                                ? ` • Telat ${log.menit_terlambat} mnt`
                                : ''}
                            </span>
                          </div>
                          {photo && (
                            <button
                              type="button"
                              onClick={() => openPhoto(photo)}
                              className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-teal-400 text-teal-700 text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Camera className="h-3 w-3" /> Foto
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Log Pengajuan Izin / Cuti */}
              <div className="bg-white rounded-2xl p-3.5 border border-slate-200/80 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-blue-600" />
                    Log Pengajuan Izin / Cuti
                  </span>
                  <span className="text-[9px] px-2 py-0.5 rounded font-bold bg-slate-100 text-slate-600">
                    {selectedDay.izinLogs.length} izin
                  </span>
                </div>

                {selectedDay.izinLogs.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Tidak ada pengajuan izin/cuti pada tanggal ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedDay.izinLogs.map((iz, i) => (
                      <div
                        key={iz.izin_id || iz.id || i}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">{iz.jenis_izin || 'Izin'}</span>
                          <span
                            className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${
                              String(iz.status_approval || '').toUpperCase() === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-700'
                                : String(iz.status_approval || '').toUpperCase() === 'REJECTED'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {iz.status_approval || 'PENDING'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">{iz.catatan || '-'}</p>
                        {iz.selfie_url && (
                          <button
                            type="button"
                            onClick={() => openPhoto(iz.selfie_url!)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                          >
                            <Camera className="h-3 w-3" /> Lihat Lampiran Foto
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDay(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 active:scale-95 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Foto Lokal (jika tidak disediakan oleh parent) */}
      {localLightbox && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          onClick={() => setLocalLightbox(null)}
        >
          <button
            type="button"
            onClick={() => setLocalLightbox(null)}
            className="absolute top-4 right-4 text-white/80 hover:text-white p-2 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={localLightbox}
            alt="Bukti Presensi"
            className="max-w-full max-h-[82dvh] rounded-xl shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
