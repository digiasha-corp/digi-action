import { useQuery } from '@tanstack/react-query'
import {
  Calendar,
  Camera,
  Loader2,
  PieChart,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { AttendanceCalendarView } from '@/features/rekap/components/AttendanceCalendarView'
import {
  fetchTeamPicOptions,
  fetchTeamSummaryRange,
  formatIsoDateLocal,
} from '@/features/rekap/services/rekapService'
import type { TeamSummaryCategory } from '@/features/rekap/types'
import { formatDateId } from '@/lib/utils'

const SCORECARD_META: {
  key: TeamSummaryCategory
  labelLines: [string, string?]
  title: string
  cardCls: string
  numCls: string
  labelCls: string
}[] = [
  {
    key: 'TEPAT_WAKTU',
    labelLines: ['Tepat', 'Waktu'],
    title: 'Tepat Waktu',
    cardCls: 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200',
    numCls: 'text-emerald-600',
    labelCls: 'text-emerald-800',
  },
  {
    key: 'TERLAMBAT',
    labelLines: ['Terlambat'],
    title: 'Terlambat',
    cardCls: 'bg-rose-50 hover:bg-rose-100 border-rose-200',
    numCls: 'text-rose-600',
    labelCls: 'text-rose-800',
  },
  {
    key: 'BELUM_ABSEN',
    labelLines: ['Belum', 'Absen'],
    title: 'Belum Absen',
    cardCls: 'bg-slate-50 hover:bg-slate-100 border-slate-200',
    numCls: 'text-slate-600',
    labelCls: 'text-slate-700',
  },
  {
    key: 'CUTI',
    labelLines: ['Cuti'],
    title: 'Cuti',
    cardCls: 'bg-violet-50 hover:bg-violet-100 border-violet-200',
    numCls: 'text-violet-600',
    labelCls: 'text-violet-800',
  },
  {
    key: 'SAKIT',
    labelLines: ['Sakit'],
    title: 'Sakit',
    cardCls: 'bg-amber-50 hover:bg-amber-100 border-amber-200',
    numCls: 'text-amber-600',
    labelCls: 'text-amber-800',
  },
  {
    key: 'WFH',
    labelLines: ['WFH /', 'Dinas'],
    title: 'WFH / Dinas',
    cardCls: 'bg-sky-50 hover:bg-sky-100 border-sky-200',
    numCls: 'text-sky-600',
    labelCls: 'text-sky-800',
  },
]

export function RekapTimPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const todayStr = useMemo(() => formatIsoDateLocal(new Date()), [])

  const [startDate, setStartDate] = useState(todayStr)
  const [endDate, setEndDate] = useState(todayStr)
  const [selectedPicNip, setSelectedPicNip] = useState('')
  const [scorecardModalKey, setScorecardModalKey] = useState<TeamSummaryCategory | null>(null)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  const { data: pics = [], isLoading: loadingPics } = useQuery({
    queryKey: ['rekap-tim-pics', user?.id, user?.nip],
    queryFn: () => fetchTeamPicOptions(user!),
    enabled: Boolean(user),
  })

  const effectiveEnd = startDate > endDate ? startDate : endDate

  const { data: summary, isFetching: loadingSummary } = useQuery({
    queryKey: ['rekap-tim-summary', pics.map((p) => p.nip).join(','), startDate, effectiveEnd],
    queryFn: () => fetchTeamSummaryRange(pics, startDate, effectiveEnd),
    enabled: pics.length > 0,
  })

  const picOptions = useMemo<SearchableOption[]>(
    () =>
      pics.map((p) => ({
        value: p.nip,
        label: p.nama,
        sublabel: `${p.nip} • ${p.jabatan} • ${p.cabang}`,
        searchText: `${p.nama} ${p.nip} ${p.jabatan} ${p.cabang}`,
      })),
    [pics],
  )

  const selectedPic = useMemo(
    () => pics.find((p) => p.nip === selectedPicNip) ?? null,
    [pics, selectedPicNip],
  )

  const modalMeta = scorecardModalKey
    ? SCORECARD_META.find((m) => m.key === scorecardModalKey) ?? null
    : null
  const modalRows = scorecardModalKey && summary ? summary.details[scorecardModalKey] : []

  return (
    <div className="space-y-3.5 pb-6">
      {/* ========================================== */}
      {/* KELOMPOK 1: SUMMARY PRESENSI TIM           */}
      {/* ========================================== */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <PieChart className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                Summary Presensi Tim
              </h3>
              <p className="text-[10px] text-slate-400">
                Rekap kehadiran seluruh bawahan Anda ({pics.length} PIC)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter Rentang Tanggal */}
        <div className="flex space-x-2 items-center">
          <div className="flex-1 relative">
            <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                const v = e.target.value
                setStartDate(v)
                if (v > endDate) setEndDate(v)
              }}
              className="w-full pl-8 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
          <span className="text-slate-400 text-xs font-bold">-</span>
          <div className="flex-1 relative">
            <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="date"
              value={effectiveEnd}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pl-8 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* 6 Scorecards */}
        <div className="grid grid-cols-3 gap-2">
          {SCORECARD_META.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setScorecardModalKey(item.key)}
              className={`border rounded-xl p-2 text-center transition active:scale-95 flex flex-col justify-center items-center h-full cursor-pointer ${item.cardCls}`}
            >
              <div className={`text-lg font-black mb-0.5 ${item.numCls}`}>
                {loadingSummary || loadingPics ? (
                  <Loader2 className="h-4 w-4 animate-spin mx-auto my-1" />
                ) : (
                  summary?.counts[item.key] ?? 0
                )}
              </div>
              <div className={`text-[9px] font-bold leading-tight ${item.labelCls}`}>
                {item.labelLines[0]}
                {item.labelLines[1] && (
                  <>
                    <br />
                    {item.labelLines[1]}
                  </>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ========================================== */}
      {/* KELOMPOK 2: MONITORING ABSENSI PIC         */}
      {/* ========================================== */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                Monitoring Absensi PIC
              </h3>
              <p className="text-[10px] text-slate-400">
                Pilih PIC untuk memantau rekapitulasi kehadiran
              </p>
            </div>
          </div>
        </div>

        <SearchableSelect
          options={picOptions}
          value={selectedPicNip}
          onChange={setSelectedPicNip}
          placeholder="Ketik nama, NIP, atau cabang PIC..."
          searchPlaceholder="Cari nama, NIP, jabatan, atau cabang..."
        />

        {selectedPic && (
          <div className="p-3 rounded-2xl bg-gradient-to-r from-violet-50 to-indigo-50 border border-violet-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center space-x-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center font-black text-xs shrink-0 shadow-xs">
                {selectedPic.nama.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h4 className="font-extrabold text-xs text-slate-900 truncate">
                  {selectedPic.nama}
                </h4>
                <p className="text-[10px] text-slate-500 truncate">
                  NIP: {selectedPic.nip} • Cabang: {selectedPic.cabang}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPicNip('')}
              className="text-[10px] font-bold text-violet-700 bg-white border border-violet-200 hover:bg-violet-50 px-2.5 py-1 rounded-xl shrink-0 transition active:scale-95 cursor-pointer"
            >
              Ganti PIC
            </button>
          </div>
        )}
      </div>

      {/* Empty State atau Kalender PIC Terpilih */}
      {!selectedPic ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/80 space-y-3 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-violet-50 text-violet-500 flex items-center justify-center mx-auto">
            <UserCog className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h4 className="font-extrabold text-sm text-slate-800">
              Silakan Pilih PIC Terlebih Dahulu
            </h4>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Gunakan kotak pencarian di atas untuk memilih karyawan yang ingin Anda pantau
              kalender kehadirannya.
            </p>
          </div>
        </div>
      ) : (
        <AttendanceCalendarView
          nip={selectedPic.nip}
          onOpenLightbox={(url) => setLightboxUrl(url)}
        />
      )}

      {/* ========================================== */}
      {/* MODAL SCORECARD DETAIL                     */}
      {/* ========================================== */}
      {scorecardModalKey && modalMeta && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setScorecardModalKey(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[85dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center shrink-0">
              <h3 className="font-bold text-slate-700 text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-indigo-500" />
                <span>Detail {modalMeta.title}</span>
              </h3>
              <button
                type="button"
                onClick={() => setScorecardModalKey(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1">
              {modalRows.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-xs">
                  Tidak ada data untuk rentang tanggal ini.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100/70 sticky top-0 z-10">
                    <tr>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase">
                        Tanggal
                      </th>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase">
                        Karyawan
                      </th>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase">
                        Catatan
                      </th>
                      <th className="px-3 py-2 text-[10px] font-bold text-slate-500 uppercase text-center">
                        Foto
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {modalRows.map((row, idx) => (
                      <tr key={`${row.tanggal}-${row.nip}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-bold text-slate-700 whitespace-nowrap text-[11px]">
                          {formatDateId(row.tanggal)}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-bold text-slate-900 text-[11px]">{row.nama}</div>
                          <div className="text-[9px] text-slate-400">
                            {row.nip} • {row.cabang}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-600">{row.catatan}</td>
                        <td className="px-3 py-2 text-center">
                          {row.fotoUrl ? (
                            <button
                              type="button"
                              onClick={() => setLightboxUrl(row.fotoUrl)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold cursor-pointer"
                            >
                              <Camera className="h-3 w-3" /> Lihat
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-300">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL LIGHTBOX FOTO                        */}
      {/* ========================================== */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 bg-black/90 backdrop-blur-sm z-[60] flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 text-white/70 hover:text-white p-2 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightboxUrl}
            alt="Bukti Presensi"
            className="max-w-full max-h-[82dvh] rounded-lg shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  )
}
