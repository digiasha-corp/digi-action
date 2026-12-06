import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  deleteOrgUnit,
  fetchOrgUnits,
  fetchOrgWorkLocations,
  upsertOrgUnit,
} from '@/features/organization/services/organizationService'
import type { OrgUnit, OrgUnitType } from '@/features/organization/types'

export function OrgUnitTab() {
  const queryClient = useQueryClient()

  const { data: units = [], isLoading } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })
  const { data: workLocs = [] } = useQuery({
    queryKey: ['org-work-locations'],
    queryFn: fetchOrgWorkLocations,
  })

  const [modalOpen, setModalOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [form, setForm] = useState<OrgUnit>({
    id_unit: '',
    tipe_unit: 'CABANG',
    nama_unit: '',
    parent_unit_id: null,
    work_location_id: null,
    is_active: true,
  })

  const saveMutation = useMutation({
    mutationFn: upsertOrgUnit,
    onSuccess: async () => {
      setModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['org-units'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan unit'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteOrgUnit,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-units'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus unit'),
  })

  function openAdd() {
    setIsEditing(false)
    setForm({
      id_unit: '',
      tipe_unit: 'CABANG',
      nama_unit: '',
      parent_unit_id: units.find((u) => u.tipe_unit === 'HO')?.id_unit ?? null,
      work_location_id: workLocs[0]?.id_work_location ?? null,
      is_active: true,
    })
    setModalOpen(true)
  }

  function openEdit(u: OrgUnit) {
    setIsEditing(true)
    setForm({ ...u })
    setModalOpen(true)
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    saveMutation.mutate(form)
  }

  const badgeColor = (tipe: OrgUnitType) =>
    tipe === 'HO'
      ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
      : tipe === 'AREA'
        ? 'bg-purple-100 text-purple-800 border-purple-200'
        : 'bg-teal-100 text-teal-800 border-teal-200'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Daftar Unit Organisasi</h4>
          <p className="text-[10px] text-slate-500">
            Pusat kelola Head Office, Area Regional &amp; Cabang
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tambah Unit</span>
        </button>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat data unit organisasi...
        </div>
      ) : units.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Building2 className="h-6 w-6 text-slate-300 mx-auto mb-1" />
          Belum ada unit organisasi.
        </div>
      ) : (
        <div className="space-y-2">
          {units.map((u) => {
            const parentName = units.find((p) => p.id_unit === u.parent_unit_id)?.nama_unit
            const locName = workLocs.find((l) => l.id_work_location === u.work_location_id)?.nama_lokasi
            return (
              <div
                key={u.id_unit}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-3 hover:border-indigo-300 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] font-bold text-slate-900">
                      {u.id_unit}
                    </span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded border font-bold uppercase ${badgeColor(u.tipe_unit)}`}
                    >
                      {u.tipe_unit}
                    </span>
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                        u.is_active
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 truncate">
                    {u.nama_unit}
                  </h5>
                  <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                    Induk: <strong>{parentName || '-'}</strong> • Lokasi:{' '}
                    <strong>{locName || '-'}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(u)}
                    className="p-2 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl transition cursor-pointer"
                    title="Edit Unit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Hapus unit ${u.nama_unit}?`)) {
                        deleteMutation.mutate(u.id_unit)
                      }
                    }}
                    className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition cursor-pointer"
                    title="Hapus Unit"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden text-xs">
            <div className="p-3.5 bg-indigo-900 text-white flex justify-between items-center">
              <h4 className="font-bold">
                {isEditing ? 'Edit Unit Organisasi' : 'Tambah Unit Organisasi'}
              </h4>
              <button type="button" onClick={() => setModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Kode Unit *</label>
                  <input
                    type="text"
                    required
                    disabled={isEditing}
                    value={form.id_unit}
                    onChange={(e) => setForm({ ...form, id_unit: e.target.value })}
                    placeholder="CAB-JAKARTA"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold uppercase disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Tipe Unit *</label>
                  <select
                    value={form.tipe_unit}
                    onChange={(e) => setForm({ ...form, tipe_unit: e.target.value as OrgUnitType })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
                  >
                    <option value="HO">HO (Head Office)</option>
                    <option value="AREA">AREA (Regional)</option>
                    <option value="CABANG">CABANG</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Unit *</label>
                <input
                  type="text"
                  required
                  value={form.nama_unit}
                  onChange={(e) => setForm({ ...form, nama_unit: e.target.value })}
                  placeholder="Cabang Jakarta Barat"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unit Induk (Parent)</label>
                <select
                  value={form.parent_unit_id || ''}
                  onChange={(e) => setForm({ ...form, parent_unit_id: e.target.value || null })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                >
                  <option value="">-- Tidak Ada (Puncak) --</option>
                  {units
                    .filter((u) => u.id_unit !== form.id_unit)
                    .map((u) => (
                      <option key={u.id_unit} value={u.id_unit}>
                        [{u.tipe_unit}] {u.nama_unit}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Work Location</label>
                <select
                  value={form.work_location_id || ''}
                  onChange={(e) => setForm({ ...form, work_location_id: e.target.value || null })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                >
                  <option value="">-- Pilih Lokasi Kantor --</option>
                  {workLocs.map((l) => (
                    <option key={l.id_work_location} value={l.id_work_location}>
                      {l.nama_lokasi} ({l.radius_meter}m)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200 gap-2">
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
                  {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Unit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
