import {
  CloudUpload,
  CreditCard,
  Eye,
  FileSignature,
  FileText,
  Loader2,
  Receipt,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { TxDocKey, TxDocsMap } from '@/features/personalia/components/transaction/types'
import { uploadTxDocumentFile } from '@/features/personalia/services/personaliaWriteService'

interface TxDocsSectionProps {
  employeeIdentifier: string
  docs: TxDocsMap
  onChange: (next: TxDocsMap) => void
}

const DOC_ITEMS: {
  key: TxDocKey
  label: string
  uploadLabel: string
  icon: ReactNode
  fullWidth?: boolean
}[] = [
  {
    key: 'cv',
    label: 'Berkas CV (PDF / Portofolio):',
    uploadLabel: 'Pilih / Upload CV',
    icon: <FileText className="h-3.5 w-3.5 text-red-500 shrink-0" />,
  },
  {
    key: 'ktp',
    label: 'Scan KTP (PDF / Gambar):',
    uploadLabel: 'Pilih / Upload KTP',
    icon: <CreditCard className="h-3.5 w-3.5 text-blue-500 shrink-0" />,
  },
  {
    key: 'kk',
    label: 'Scan Kartu Keluarga (KK):',
    uploadLabel: 'Pilih / Upload KK',
    icon: <Users className="h-3.5 w-3.5 text-emerald-600 shrink-0" />,
  },
  {
    key: 'npwp',
    label: 'Scan NPWP (PDF / Gambar):',
    uploadLabel: 'Pilih / Upload NPWP',
    icon: <Receipt className="h-3.5 w-3.5 text-amber-500 shrink-0" />,
  },
  {
    key: 'kontrak',
    label: 'Dokumen Kontrak Kerja / SK (PDF / Gambar):',
    uploadLabel: 'Pilih / Upload Dokumen Kontrak Kerja / SK',
    icon: <FileSignature className="h-3.5 w-3.5 text-purple-600 shrink-0" />,
    fullWidth: true,
  },
]

export function TxDocsSection({ employeeIdentifier, docs, onChange }: TxDocsSectionProps) {
  const [uploadingKey, setUploadingKey] = useState<TxDocKey | null>(null)
  const [openUrlBox, setOpenUrlBox] = useState<Partial<Record<TxDocKey, boolean>>>({})

  async function handleFileChange(key: TxDocKey, file: File | undefined) {
    if (!file) return
    setUploadingKey(key)
    try {
      const res = await uploadTxDocumentFile(employeeIdentifier, key, file)
      onChange({ ...docs, [key]: res })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah berkas')
    } finally {
      setUploadingKey(null)
    }
  }

  function handleUrlChange(key: TxDocKey, raw: string) {
    const url = raw.trim()
    if (!url) {
      const next = { ...docs }
      delete next[key]
      onChange(next)
      return
    }
    const name = url.split('/').pop() || `${key.toUpperCase()}_LINK`
    onChange({ ...docs, [key]: { url, name } })
  }

  function handleRemove(key: TxDocKey) {
    const next = { ...docs }
    delete next[key]
    onChange(next)
  }

  return (
    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <CloudUpload className="h-4 w-4 text-indigo-600" />
          4. Upload Dokumen Persyaratan:
        </span>
        <span className="text-emerald-600 font-semibold text-[10px] flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5" /> Cloud Storage Aman
        </span>
      </div>
      <p className="text-[10px] text-slate-500">
        Pilih berkas <strong>PDF, JPG, atau PNG</strong> dari perangkat Anda (maksimal 10 MB per
        berkas)
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {DOC_ITEMS.map((item) => {
          const entry = docs[item.key]
          const isUploading = uploadingKey === item.key
          return (
            <div
              key={item.key}
              className={`p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 transition hover:border-indigo-200 ${
                item.fullWidth ? 'col-span-1 sm:col-span-2' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                  {item.icon}
                  <span>{item.label}</span>
                </label>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                    isUploading
                      ? 'bg-amber-100 text-amber-800'
                      : entry
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {isUploading ? 'Mengunggah...' : entry ? '✓ Terunggah' : 'Belum ada'}
                </span>
              </div>

              {isUploading ? (
                <div className="p-2 rounded-lg bg-indigo-50 border border-indigo-200 text-center text-[11px] text-indigo-700 font-bold flex items-center justify-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Mengunggah berkas...</span>
                </div>
              ) : entry ? (
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {item.icon}
                    <span className="text-[11px] font-bold text-emerald-950 truncate">
                      {entry.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2 py-1 bg-white hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded text-[10px] font-bold transition flex items-center gap-1"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Lihat</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.key)}
                      className="p-1 bg-white hover:bg-rose-100 text-rose-600 border border-slate-200 hover:border-rose-300 rounded text-[10px] transition cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ) : (
                <label className="border border-dashed border-slate-300 rounded-lg p-2.5 text-center bg-white hover:bg-indigo-50/50 hover:border-indigo-400 cursor-pointer transition flex items-center justify-center gap-2">
                  <CloudUpload className="h-3.5 w-3.5 text-indigo-500" />
                  <span className="text-[11px] font-bold text-slate-600">{item.uploadLabel}</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => handleFileChange(item.key, e.target.files?.[0])}
                  />
                </label>
              )}

              <div className="text-[9px] pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenUrlBox((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                  }
                  className="text-slate-400 hover:text-indigo-600 underline cursor-pointer"
                >
                  atau masukkan tautan link
                </button>
              </div>
              {openUrlBox[item.key] && (
                <input
                  type="text"
                  defaultValue={entry?.url ?? ''}
                  onBlur={(e) => handleUrlChange(item.key, e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-white border border-slate-300 rounded-lg p-1.5 text-xs text-slate-800 outline-none focus:border-indigo-600"
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
