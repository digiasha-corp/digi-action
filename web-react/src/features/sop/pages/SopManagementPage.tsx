import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  CloudUpload,
  Eye,
  FileText,
  Link2,
  Loader2,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { fetchJobPositions } from '@/features/organization/services/organizationService'
import { PdfViewerModal } from '@/features/sop/components/PdfViewerModal'
import {
  deleteKetentuanDoc,
  fetchKetentuanDocs,
  formatFileSize,
  saveKetentuanDoc,
  uploadKetentuanPdf,
} from '@/features/sop/services/sopService'
import { SOP_CATEGORIES, type KetentuanDoc } from '@/features/sop/types'
import { formatDateId } from '@/lib/utils'

const FILTER_TABS = [
  'ALL',
  'SOP Operasional',
  'Kebijakan HR',
  'Surat Keputusan',
  'Regulasi Bisnis',
  'Panduan Sistem',
] as const

export function SopManagementPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ['sop-ketentuan-all'],
    queryFn: () => fetchKetentuanDocs(false),
  })
  const { data: positions = [] } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
  })

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>('ALL')
  const [previewDoc, setPreviewDoc] = useState<KetentuanDoc | null>(null)

  // Modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editId, setEditId] = useState<string | undefined>(undefined)
  const [judul, setJudul] = useState('')
  const [nomorDokumen, setNomorDokumen] = useState('')
  const [docKategori, setDocKategori] = useState<string>('SOP Operasional')
  const [tglBerlaku, setTglBerlaku] = useState(new Date().toISOString().slice(0, 10))
  const [sourceMode, setSourceMode] = useState<'upload' | 'link'>('upload')
  const [pdfUrl, setPdfUrl] = useState('')
  const [fileName, setFileName] = useState('')
  const [fileSize, setFileSize] = useState(0)
  const [allowedRoles, setAllowedRoles] = useState<string[]>(['ALL'])
  const [isActive, setIsActive] = useState(true)
  const [uploading, setUploading] = useState(false)

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return docs.filter((d) => {
      if (category !== 'ALL' && d.kategori !== category) return false
      if (!q) return true
      return (
        d.judul.toLowerCase().includes(q) ||
        d.nomor_dokumen.toLowerCase().includes(q) ||
        d.kategori.toLowerCase().includes(q)
      )
    })
  }, [docs, search, category])

  const saveMutation = useMutation({
    mutationFn: saveKetentuanDoc,
    onSuccess: async () => {
      setModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['sop-ketentuan-all'] })
      await queryClient.invalidateQueries({ queryKey: ['sop-ketentuan-active'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan dokumen'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteKetentuanDoc,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['sop-ketentuan-all'] })
      await queryClient.invalidateQueries({ queryKey: ['sop-ketentuan-active'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus dokumen'),
  })

  function openAddModal() {
    setEditId(undefined)
    setJudul('')
    setNomorDokumen('')
    setDocKategori('SOP Operasional')
    setTglBerlaku(new Date().toISOString().slice(0, 10))
    setSourceMode('upload')
    setPdfUrl('')
    setFileName('')
    setFileSize(0)
    setAllowedRoles(['ALL'])
    setIsActive(true)
    setModalOpen(true)
  }

  function openEditModal(doc: KetentuanDoc) {
    setEditId(doc.id)
    setJudul(doc.judul)
    setNomorDokumen(doc.nomor_dokumen)
    setDocKategori(doc.kategori)
    setTglBerlaku(doc.tgl_berlaku || new Date().toISOString().slice(0, 10))
    setSourceMode('link')
    setPdfUrl(doc.pdf_url)
    setFileName(doc.file_name)
    setFileSize(doc.file_size)
    setAllowedRoles(doc.allowed_roles.length > 0 ? doc.allowed_roles : ['ALL'])
    setIsActive(doc.is_active)
    setModalOpen(true)
  }

  async function handlePdfFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await uploadKetentuanPdf(file)
      setPdfUrl(res.publicUrl)
      setFileName(res.fileName)
      setFileSize(res.fileSize)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah PDF')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  function toggleRoleAccess(roleKey: string) {
    if (roleKey === 'ALL') {
      setAllowedRoles(['ALL'])
      return
    }
    setAllowedRoles((prev) => {
      const withoutAll = prev.filter((r) => r !== 'ALL')
      const next = withoutAll.includes(roleKey)
        ? withoutAll.filter((r) => r !== roleKey)
        : [...withoutAll, roleKey]
      return next.length === 0 ? ['ALL'] : next
    })
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pdfUrl.trim()) {
      alert('Silakan upload file PDF atau masukkan URL PDF terlebih dahulu.')
      return
    }
    saveMutation.mutate({
      id: editId,
      judul,
      nomor_dokumen: nomorDokumen,
      kategori: docKategori,
      tgl_berlaku: tglBerlaku,
      pdf_url: pdfUrl,
      file_name: fileName || 'dokumen.pdf',
      file_size: fileSize,
      allowed_roles: allowedRoles,
      is_active: isActive,
      uploaded_by: user?.nama || user?.nip || 'Admin',
    })
  }

  return (
    <div className="space-y-4">
      {/* Header Banner SOP Management */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Admin Control Hub
          </span>
          <h3 className="text-base sm:text-lg font-extrabold mt-1 leading-tight truncate">
            SOP &amp; Policy Management
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Pengelolaan Dokumen, Upload PDF, Tanggal Berlaku, &amp; Hak Akses Jabatan
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-bold shadow-md transition flex items-center justify-center space-x-2 active:scale-95 shrink-0 cursor-pointer"
        >
          <CloudUpload className="h-4 w-4" />
          <span>Upload Ketentuan Baru</span>
        </button>
      </div>

      {/* Search & Category Filter */}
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
                {tab === 'ALL' ? `Semua (${docs.length})` : tab}
              </button>
            )
          })}
        </div>
      </div>

      {/* List Dokumen */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-slate-700 mx-auto mb-1.5" />
          Memuat data manajemen SOP...
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <FileText className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada dokumen ketentuan yang cocok.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredDocs.map((doc) => (
            <div
              key={doc.id}
              className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-teal-300 transition"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                      {doc.kategori}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded ${
                        doc.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {doc.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                    <span className="text-[9px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                      {doc.allowed_roles.includes('ALL')
                        ? 'Semua Jabatan'
                        : `${doc.allowed_roles.length} Jabatan`}
                    </span>
                  </div>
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

              <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(doc)}
                  className="px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Lihat</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditModal(doc)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer"
                  title="Edit"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Hapus dokumen "${doc.judul}"?`)) {
                      deleteMutation.mutate(doc.id)
                    }
                  }}
                  className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl cursor-pointer"
                  title="Hapus"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Upload / Edit Ketentuan */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] text-xs">
            <div className="p-4 bg-slate-900 text-white flex justify-between items-center shrink-0">
              <div>
                <h4 className="font-bold text-sm">
                  {editId ? 'Edit Dokumen Ketentuan' : 'Upload Ketentuan & SOP Baru'}
                </h4>
                <p className="text-[10px] text-slate-300">
                  File PDF, tanggal berlaku &amp; pengaturan hak akses jabatan
                </p>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 overflow-y-auto space-y-3 flex-1">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Judul Dokumen *</label>
                <input
                  type="text"
                  required
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="SOP Pelaksanaan Kunjungan Lapangan..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nomor Dokumen / SK</label>
                  <input
                    type="text"
                    value={nomorDokumen}
                    onChange={(e) => setNomorDokumen(e.target.value)}
                    placeholder="SK/OPS/2026/012"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={docKategori}
                    onChange={(e) => setDocKategori(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
                  >
                    {SOP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tanggal Berlaku *</label>
                  <input
                    type="date"
                    required
                    value={tglBerlaku}
                    onChange={(e) => setTglBerlaku(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={String(isActive)}
                    onChange={(e) => setIsActive(e.target.value === 'true')}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
                  >
                    <option value="true">Aktif (Dipublikasikan)</option>
                    <option value="false">Nonaktif (Arsip)</option>
                  </select>
                </div>
              </div>

              {/* Sumber PDF */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Sumber Dokumen PDF *</label>
                  <div className="inline-flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSourceMode('upload')}
                      className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                        sourceMode === 'upload'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <CloudUpload className="h-3 w-3" />
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceMode('link')}
                      className={`px-2.5 py-1 rounded-lg font-bold flex items-center gap-1 cursor-pointer ${
                        sourceMode === 'link'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500'
                      }`}
                    >
                      <Link2 className="h-3 w-3" />
                      Link URL
                    </button>
                  </div>
                </div>

                {sourceMode === 'upload' ? (
                  <label className="block border-2 border-dashed border-slate-300 hover:border-slate-800 rounded-2xl p-4 text-center bg-slate-50 cursor-pointer transition">
                    <input
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      disabled={uploading}
                      onChange={handlePdfFileChange}
                    />
                    {uploading ? (
                      <div className="flex flex-col items-center gap-1 text-teal-700 font-bold">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span>Mengunggah PDF ke Supabase Storage...</span>
                      </div>
                    ) : pdfUrl && fileName ? (
                      <div className="text-emerald-700 font-bold">
                        <p>{fileName}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {formatFileSize(fileSize)} • Klik untuk ganti file
                        </p>
                      </div>
                    ) : (
                      <div className="text-slate-600">
                        <CloudUpload className="h-6 w-6 text-rose-500 mx-auto mb-1" />
                        <p className="font-bold">Klik untuk pilih file PDF</p>
                        <p className="text-[10px] text-slate-400">Format PDF, otomatis diunggah</p>
                      </div>
                    )}
                  </label>
                ) : (
                  <input
                    type="url"
                    required
                    value={pdfUrl}
                    onChange={(e) => setPdfUrl(e.target.value)}
                    placeholder="https://... (URL PDF atau Google Drive)"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                  />
                )}
              </div>

              {/* Hak Akses Jabatan */}
              <div className="space-y-2">
                <label className="block font-bold text-slate-700">Hak Akses Jabatan</label>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2 bg-slate-50 border border-slate-200 rounded-xl">
                  <button
                    type="button"
                    onClick={() => toggleRoleAccess('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border flex items-center gap-1 cursor-pointer ${
                      allowedRoles.includes('ALL')
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {allowedRoles.includes('ALL') && <Check className="h-3 w-3" />}
                    <span>Semua Karyawan (ALL)</span>
                  </button>
                  {positions.map((pos) => {
                    const selected =
                      !allowedRoles.includes('ALL') && allowedRoles.includes(pos.id_position)
                    return (
                      <button
                        key={pos.id_position}
                        type="button"
                        onClick={() => toggleRoleAccess(pos.id_position)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1 cursor-pointer ${
                          selected
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {selected && <Check className="h-3 w-3" />}
                        <span>{pos.nama_jabatan}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending || uploading}
                  className="w-2/3 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-xl shadow cursor-pointer"
                >
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Ketentuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <PdfViewerModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  )
}
