import { useQuery } from '@tanstack/react-query'
import { Eye, FileText, Loader2, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { PdfViewerModal } from '@/features/sop/components/PdfViewerModal'
import {
  canUserReadKetentuan,
  fetchKetentuanDocs,
  formatFileSize,
} from '@/features/sop/services/sopService'
import type { KetentuanDoc } from '@/features/sop/types'
import { formatDateId } from '@/lib/utils'

const FILTER_TABS = [
  'ALL',
  'SOP Operasional',
  'Kebijakan HR',
  'Surat Keputusan',
  'Regulasi Bisnis',
  'Panduan Sistem',
] as const

export function KetentuanPage() {
  const { user } = useAuth()
  const { data: docs = [], isLoading } = useQuery({
    queryKey: ['sop-ketentuan-active'],
    queryFn: () => fetchKetentuanDocs(true),
  })

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>('ALL')
  const [previewDoc, setPreviewDoc] = useState<KetentuanDoc | null>(null)

  const readableDocs = useMemo(
    () => docs.filter((d) => canUserReadKetentuan(d, user)),
    [docs, user],
  )

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return readableDocs.filter((d) => {
      if (category !== 'ALL' && d.kategori !== category) return false
      if (!q) return true
      return (
        d.judul.toLowerCase().includes(q) ||
        d.nomor_dokumen.toLowerCase().includes(q) ||
        d.kategori.toLowerCase().includes(q)
      )
    })
  }, [readableDocs, search, category])

  return (
    <div className="space-y-4">
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-800">
        <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
          Knowledge &amp; Library
        </span>
        <h3 className="text-base sm:text-lg font-extrabold mt-1 leading-tight">
          Pustaka Ketentuan &amp; SOP
        </h3>
        <p className="text-xs text-slate-300 mt-0.5">
          Pedoman Kebijakan, Regulasi Perusahaan, &amp; Prosedur Operasional Terpadu
        </p>
      </div>

      <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-sm space-y-2.5">
        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul ketentuan, nomor dokumen, atau kata kunci..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition"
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

        <div className="flex items-center space-x-1.5 overflow-x-auto pb-0.5 text-xs">
          {FILTER_TABS.map((tab) => {
            const active = category === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setCategory(tab)}
                className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab === 'ALL' ? `Semua (${readableDocs.length})` : tab}
              </button>
            )
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-slate-700 mx-auto mb-1.5" />
          Memuat pustaka ketentuan...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <FileText className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada dokumen ketentuan yang tersedia.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredDocs.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => setPreviewDoc(doc)}
              className="w-full text-left bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex items-center justify-between gap-3 hover:border-indigo-300 transition cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                    {doc.kategori}
                  </span>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 mt-1 line-clamp-2">
                    {doc.judul}
                  </h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    {doc.nomor_dokumen ? `${doc.nomor_dokumen} • ` : ''}
                    Berlaku: <strong>{formatDateId(doc.tgl_berlaku)}</strong>
                    {doc.file_size > 0 ? ` • ${formatFileSize(doc.file_size)}` : ''}
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1 shrink-0">
                <Eye className="h-3.5 w-3.5" />
                <span>Baca</span>
              </span>
            </button>
          ))}
        </div>
      )}

      <PdfViewerModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  )
}
