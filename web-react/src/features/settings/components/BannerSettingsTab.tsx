import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CloudUpload,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import {
  deleteBanner,
  fetchAllBanners,
  saveBanner,
  uploadBannerImage,
} from '@/features/settings/services/settingsService'
import type { AnnouncementBanner } from '@/features/settings/types'

const FALLBACK_BANNER_IMG =
  'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=1000&q=80'

export function BannerSettingsTab() {
  const queryClient = useQueryClient()

  const { data: banners = [], isLoading } = useQuery({
    queryKey: ['settings-banners'],
    queryFn: fetchAllBanners,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState(FALLBACK_BANNER_IMG)
  const [orderSeq, setOrderSeq] = useState(1)
  const [isActive, setIsActive] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)

  const saveMutation = useMutation({
    mutationFn: saveBanner,
    onSuccess: async () => {
      setModalOpen(false)
      setStatusMsg('Banner informasi berhasil disimpan!')
      await queryClient.invalidateQueries({ queryKey: ['settings-banners'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-banners'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deleteBanner,
    onSuccess: async () => {
      setStatusMsg('Banner berhasil dihapus!')
      await queryClient.invalidateQueries({ queryKey: ['settings-banners'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-banners'] })
    },
  })

  function openAddModal() {
    setEditingId('')
    setTitle('')
    setDescription('')
    setImageUrl(FALLBACK_BANNER_IMG)
    setOrderSeq(banners.length + 1)
    setIsActive(true)
    setModalOpen(true)
  }

  function openEditModal(item: AnnouncementBanner) {
    setEditingId(item.banner_id)
    setTitle(item.title)
    setDescription(item.description)
    setImageUrl(item.image_url)
    setOrderSeq(item.order_seq || 1)
    setIsActive(item.is_active)
    setModalOpen(true)
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const publicUrl = await uploadBannerImage(file)
      setImageUrl(publicUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengunggah foto banner')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    saveMutation.mutate({
      banner_id: editingId,
      title,
      description,
      image_url: imageUrl,
      order_seq: orderSeq,
      is_active: isActive,
    })
  }

  function handleDelete(bannerId: string) {
    if (!window.confirm('Apakah Anda yakin ingin menghapus banner ini?')) return
    deleteMutation.mutate(bannerId)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Kelola Banner Slide Show</h4>
          <p className="text-[10px] text-slate-500">
            Banner pengumuman dan berita di halaman depan
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-3 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shrink-0 shadow flex items-center space-x-1.5 transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Banner</span>
        </button>
      </div>

      {statusMsg && (
        <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600 mx-auto mb-1.5" />
          Memuat daftar banner...
        </div>
      ) : banners.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Megaphone className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada banner informasi yang dibuat.
        </div>
      ) : (
        <div className="space-y-2">
          {banners.map((item) => (
            <div
              key={item.banner_id}
              className="bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-teal-300 transition"
            >
              <div className="flex items-center space-x-3 min-w-0 flex-1">
                <img
                  src={item.image_url}
                  alt={item.title}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_BANNER_IMG
                  }}
                  className="w-16 h-12 object-cover rounded-xl shrink-0 bg-slate-100 border border-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-slate-100 text-slate-700">
                      #{item.order_seq}
                    </span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                        item.is_active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.is_active ? '● Aktif' : '○ Nonaktif'}
                    </span>
                  </div>
                  <h5 className="font-bold text-xs text-slate-900 line-clamp-1 mt-0.5">
                    {item.title}
                  </h5>
                  <p className="text-[10px] text-slate-500 line-clamp-1">
                    {item.description || '-'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-1.5 self-end sm:self-center shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(item)}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center space-x-1 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item.banner_id)}
                  className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition cursor-pointer"
                  title="Hapus Banner"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Tambah / Edit Banner */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
            <div className="p-3.5 bg-teal-800 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center space-x-2">
                <Megaphone className="h-4 w-4 text-teal-300" />
                <h4 className="font-bold text-xs">
                  {editingId ? 'Edit Banner Informasi' : 'Tambah Banner Informasi'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 flex-1 overflow-y-auto space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Judul Banner / Berita: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Pengumuman Jadwal Libur Nasional"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 focus:border-teal-600 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Teks Informasi / Ringkasan: <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tuliskan kalimat pengumuman atau informasi yang ingin ditampilkan..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-800 focus:border-teal-600 outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  URL Gambar / Poster: <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-800 focus:border-teal-600 outline-none mb-1.5"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>Atau unggah foto dari galeri:</span>
                  <label className="cursor-pointer font-bold text-teal-600 hover:text-teal-700 flex items-center gap-1">
                    {uploading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Mengunggah...</span>
                      </>
                    ) : (
                      <>
                        <CloudUpload className="h-3.5 w-3.5" />
                        <span>Upload File</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploading}
                      onChange={handleFileUpload}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Urutan Tampil:</label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={orderSeq}
                    onChange={(e) => setOrderSeq(parseInt(e.target.value, 10) || 1)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status Publikasi:
                  </label>
                  <select
                    value={String(isActive)}
                    onChange={(e) => setIsActive(e.target.value === 'true')}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold text-slate-800"
                  >
                    <option value="true">Aktif (Ditampilkan)</option>
                    <option value="false">Nonaktif (Disembunyikan)</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex space-x-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending || uploading}
                  className="w-2/3 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow transition cursor-pointer"
                >
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
