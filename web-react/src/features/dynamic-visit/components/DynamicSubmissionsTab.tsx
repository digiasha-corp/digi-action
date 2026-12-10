import { useQuery } from '@tanstack/react-query'
import { Eye, Loader2, MapPin, RefreshCw, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fetchDynamicVisitSubmissions } from '@/features/dynamic-visit/services/dynamicVisitService'
import type { VisitSubmissionRecord } from '@/features/dynamic-visit/types'
import { formatDateId } from '@/lib/utils'

export function DynamicSubmissionsTab() {
  const {
    data: submissions = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['dynamic-visit-submissions'],
    queryFn: fetchDynamicVisitSubmissions,
  })

  const [search, setSearch] = useState('')
  const [selectedSub, setSelectedSub] = useState<VisitSubmissionRecord | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return submissions
    return submissions.filter(
      (s) =>
        (s.employee_name || '').toLowerCase().includes(q) ||
        s.nip.toLowerCase().includes(q) ||
        (s.dealer_name || '').toLowerCase().includes(q) ||
        (s.position_name || '').toLowerCase().includes(q) ||
        s.visit_code.toLowerCase().includes(q),
    )
  }, [submissions, search])

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="p-3.5 border-b border-slate-100 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari PIC, NIP, jabatan, mitra, atau kode visit..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold outline-none focus:bg-white focus:border-indigo-500"
          />
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {isLoading ? (
        <div className="p-10 text-center text-xs text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat riwayat kunjungan dinamis...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          Belum ada laporan kunjungan dari Form Kunjungan Dinamis.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-400 uppercase">
              <tr>
                <th className="py-2.5 px-4">Waktu &amp; Kode</th>
                <th className="py-2.5 px-4">PIC &amp; Jabatan</th>
                <th className="py-2.5 px-4">Mitra / Lokasi</th>
                <th className="py-2.5 px-4 text-center">Segmen</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-800">
                      {formatDateId(s.submitted_at.slice(0, 10))}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400">{s.visit_code}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{s.employee_name || s.nip}</div>
                    <div className="text-[10px] text-indigo-600 font-semibold">
                      {s.position_name || '-'} ({s.nip})
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-800">{s.dealer_name || '-'}</div>
                    <div className="text-[10px] text-slate-500">
                      {s.lokasi || '-'} • Bertemu: {s.bertemu || '-'}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                      {s.answers.length} segmen
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedSub(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[11px] cursor-pointer"
                    >
                      <Eye className="h-3 w-3" /> Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Detail Jawaban */}
      {selectedSub && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-3"
          onClick={() => setSelectedSub(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h4 className="font-bold text-sm">Detail Kunjungan Dinamis</h4>
                <p className="text-[10px] text-slate-300 font-mono">
                  {selectedSub.visit_code} • {selectedSub.employee_name} ({selectedSub.position_name})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3 text-xs">
              {selectedSub.selfie_url && (
                <img
                  src={selectedSub.selfie_url}
                  alt="Selfie Kunjungan"
                  className="w-full h-48 object-cover rounded-2xl border border-slate-200"
                />
              )}

              {selectedSub.lat && selectedSub.lng && (
                <a
                  href={`https://maps.google.com/?q=${selectedSub.lat},${selectedSub.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Buka Titik GPS ({selectedSub.lat.toFixed(5)}, {selectedSub.lng.toFixed(5)})
                </a>
              )}

              {selectedSub.answers.map((ans) => (
                <div
                  key={ans.id}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2"
                >
                  <h5 className="font-bold text-slate-900 border-b border-slate-200 pb-1">
                    {ans.segment_title}{' '}
                    <span className="font-mono text-[10px] text-slate-400 font-normal">
                      ({ans.segment_code})
                    </span>
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {Object.entries(ans.payload || {}).map(([k, v]) => {
                      const strVal =
                        Array.isArray(v)
                          ? v.join(', ')
                          : typeof v === 'object' && v !== null
                            ? JSON.stringify(v)
                            : String(v ?? '-')
                      const isImageUrl = strVal.startsWith('http') && /\.(jpg|jpeg|png|webp)/i.test(strVal)
                      return (
                        <div key={k} className="bg-white p-2 rounded-xl border border-slate-200/80">
                          <span className="text-[10px] text-slate-400 uppercase font-bold block">
                            {k.replace(/_/g, ' ')}
                          </span>
                          {isImageUrl ? (
                            <a href={strVal} target="_blank" rel="noreferrer">
                              <img
                                src={strVal}
                                alt={k}
                                className="w-full h-28 object-cover rounded-lg mt-1"
                              />
                            </a>
                          ) : (
                            <span className="font-semibold text-slate-800 break-words">
                              {strVal || '-'}
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
