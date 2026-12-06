import { useQuery } from '@tanstack/react-query'
import { CalendarCheck, Loader2, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fetchMonthlyAttendanceSummary } from '@/features/personalia/services/personaliaService'

export function AttendanceRecapTab() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7))
  const [search, setSearch] = useState('')

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['personalia-attendance-recap', month],
    queryFn: () => fetchMonthlyAttendanceSummary(month),
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) =>
        r.nama.toLowerCase().includes(q) ||
        r.nip.toLowerCase().includes(q) ||
        r.cabang.toLowerCase().includes(q),
    )
  }, [rows, search])

  return (
    <div className="space-y-3">
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama karyawan, NIP, atau cabang..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold outline-none focus:bg-white focus:border-teal-600"
          />
        </div>
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
        />
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600 mx-auto mb-1.5" />
          Menghitung rekap absensi bulan {month}...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <CalendarCheck className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada data absensi pada periode {month}.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase text-slate-500">
              <tr>
                <th className="px-3.5 py-2.5 font-bold">Karyawan</th>
                <th className="px-3 py-2.5 font-bold text-center">Hadir</th>
                <th className="px-3 py-2.5 font-bold text-center">Tepat Waktu</th>
                <th className="px-3 py-2.5 font-bold text-center">Terlambat</th>
                <th className="px-3 py-2.5 font-bold text-center">Izin/Cuti</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={`${row.nip}-${row.nama}`} className="hover:bg-slate-50/70">
                  <td className="px-3.5 py-2.5">
                    <p className="font-bold text-slate-900">{row.nama}</p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      {row.nip} • {row.cabang}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-center font-black text-slate-800">{row.hadir}</td>
                  <td className="px-3 py-2.5 text-center font-bold text-emerald-700">
                    {row.tepatWaktu}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <span className="font-bold text-amber-700">{row.terlambat}</span>
                    {row.totalMenitTerlambat > 0 && (
                      <span className="text-[10px] text-slate-400 block">
                        ({row.totalMenitTerlambat} mnt)
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-center font-bold text-indigo-700">
                    {row.izinCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
