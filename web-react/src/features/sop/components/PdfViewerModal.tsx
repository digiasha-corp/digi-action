import { ExternalLink, FileText, ShieldCheck, X } from 'lucide-react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import type { KetentuanDoc } from '@/features/sop/types'
import { formatDateId } from '@/lib/utils'

interface PdfViewerModalProps {
  doc: KetentuanDoc | null
  onClose: () => void
}

export function PdfViewerModal({ doc, onClose }: PdfViewerModalProps) {
  const { user } = useAuth()
  if (!doc) return null

  const watermarkUser = `${user?.nama || 'DIGIASHA USER'} • NIP: ${user?.nip || '-'}`
  const viewerUrl = doc.pdf_url.includes('drive.google.com')
    ? doc.pdf_url.replace('/view', '/preview')
    : `${doc.pdf_url}#toolbar=0&navpanes=0`

  return (
    <div
      className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex flex-col select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Topbar */}
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-2.5 pt-safe flex items-center justify-between text-white shrink-0">
        <div className="flex items-center space-x-2 min-w-0 pr-2">
          <div className="w-8 h-8 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
            <FileText className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-xs sm:text-sm truncate">{doc.judul}</h4>
            <p className="text-[10px] text-slate-400 truncate">
              {doc.nomor_dokumen || doc.kategori} • Berlaku {formatDateId(doc.tgl_berlaku)}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 shrink-0">
          <span className="hidden sm:inline-flex items-center space-x-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-[10px] text-amber-400">
            <ShieldCheck className="h-3 w-3" />
            <span>Protected View</span>
          </span>
          <a
            href={doc.pdf_url}
            target="_blank"
            rel="noreferrer"
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition"
            title="Buka di tab baru"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* PDF Viewport + Watermark */}
      <div className="flex-1 relative bg-slate-900 overflow-hidden">
        <iframe
          src={viewerUrl}
          title={doc.judul}
          className="w-full h-full border-0 bg-white"
        />

        {/* Watermark Anti-Screenshot Overlay */}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-around items-center overflow-hidden p-4">
          <div className="-rotate-25 text-center opacity-15">
            <p className="text-slate-900 text-xs sm:text-sm font-black uppercase tracking-wider">
              {watermarkUser}
            </p>
            <p className="text-slate-800 text-[10px] font-bold uppercase tracking-wider">
              DIGIASHA • STRICTLY CONFIDENTIAL
            </p>
          </div>
          <div className="-rotate-25 text-center opacity-15">
            <p className="text-slate-900 text-sm sm:text-xl font-black uppercase tracking-wider">
              {watermarkUser}
            </p>
            <p className="text-slate-800 text-xs font-black uppercase tracking-widest mt-0.5">
              DIGIASHA • STRICTLY CONFIDENTIAL
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
