import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Layers, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  deleteMasterLevel,
  fetchMasterLevels,
  upsertMasterLevel,
} from '@/features/organization/services/organizationService'
import type { MasterLevel } from '@/features/organization/types'

export function MasterLevelTab() {
  const queryClient = useQueryClient()
  const { data: levels = [], isLoading } = useQuery({
    queryKey: ['org-levels'],
    queryFn: fetchMasterLevels,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState<MasterLevel>({
    id_level: '',
    nama_level: '',
    bobot_level: 1,
    is_active: true,
  })

  const saveMutation = useMutation({
    mutationFn: upsertMasterLevel,
    onSuccess: async () => {
      setModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['org-levels'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan level'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteMasterLevel,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-levels'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus level'),
  })

  function openAdd() {
    setIsEditing(false)
    setForm({
      id_level: `L-0${levels.length + 1}`,
      nama_level: '',
      bobot_level: levels.length + 1,
      is_active: true,
    })
    setModalOpen(true)
  }

  function openEdit(l: MasterLevel) {
    setIsEditing(true)
    setForm({ ...l })
    setModalOpen(true)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    saveMutation.mutate(form)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Master Tingkatan Level (Job Grade)</h4>
          <p className="text-[10px] text-slate-500">
            Standarisasi urutan Job Grade kepegawaian (Bobot 1 = Tertinggi / C-Level)
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition cursor-pointer shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Level</span>
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat master level...
        </div>
      ) : levels.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Layers className="h-6 w-6 text-slate-300 mx-auto mb-1" />
          Belum ada data level.
        </div>
      ) : (
        <div className="space-y-2">
          {levels.map((l) => (
            <div
              key={l.id_level}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center font-black text-xs shrink-0">
                  {l.bobot_level}
                </div>
                <div className="min-w-0">
                  <span className="font-mono text-[10px] font-bold text-slate-400 block">
                    {l.id_level}
                  </span>
                  <h5 className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                    {l.nama_level}
                  </h5>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(l)}
                  className="p-2 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl transition cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`Hapus level ${l.nama_level}?`)) {
                      deleteMutation.mutate(l.id_level)
                    }
                  }}
                  className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden text-xs">
            <div className="p-3.5 bg-indigo-900 text-white flex justify-between items-center">
              <h4 className="font-bold">{isEditing ? 'Edit Master Level' : 'Tambah Master Level'}</h4>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Level *</label>
                  <input
                    type="text"
                    required
                    disabled={isEditing}
                    value={form.id_level}
                    onChange={(e) => setForm({ ...form, id_level: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold uppercase disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Bobot Urutan *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.bobot_level}
                    onChange={(e) =>
                      setForm({ ...form, bobot_level: parseInt(e.target.value, 10) || 1 })
                    }
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Level *</label>
                <input
                  type="text"
                  required
                  value={form.nama_level}
                  onChange={(e) => setForm({ ...form, nama_level: e.target.value })}
                  placeholder="Manager / Branch Manager"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                />
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="w-2/3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow cursor-pointer"
                >
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Level'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
