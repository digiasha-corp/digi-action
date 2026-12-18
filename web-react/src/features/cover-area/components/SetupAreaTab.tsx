import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  Check,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Store,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import {
  createCoverArea,
  deactivateCoverArea,
  updateAreaDealers,
  updateCoverArea,
} from '@/features/cover-area/services/coverAreaService'
import type { CoverArea, DealerItem, PicEmployee } from '@/features/cover-area/types'
import type { OrgUnit } from '@/features/organization/types'

interface SetupAreaTabProps {
  areas: CoverArea[]
  dealers: DealerItem[]
  employees: PicEmployee[]
  units: OrgUnit[]
  isLoading: boolean
}

export function SetupAreaTab({
  areas,
  dealers,
  employees,
  units,
  isLoading,
}: SetupAreaTabProps) {
  const queryClient = useQueryClient()

  const [filterUnit, setFilterUnit] = useState('ALL')
  const [searchArea, setSearchArea] = useState('')

  // Modal Create / Edit Cover Area
  const [areaModalOpen, setAreaModalOpen] = useState(false)
  const [editingArea, setEditingArea] = useState<CoverArea | null>(null)
  const [namaArea, setNamaArea] = useState('')
  const [unitId, setUnitId] = useState('')

  // Modal Kelola Mitra di Area
  const [dealerModalArea, setDealerModalArea] = useState<CoverArea | null>(null)
  const [dealerSearch, setDealerSearch] = useState('')
  const [selectedDealerIds, setSelectedDealerIds] = useState<string[]>([])
  const [initialDealerIds, setInitialDealerIds] = useState<string[]>([])

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees])

  const dealersByArea = useMemo(() => {
    const map = new Map<string, DealerItem[]>()
    for (const d of dealers) {
      if (!d.cover_area_id) continue
      const list = map.get(d.cover_area_id) || []
      list.push(d)
      map.set(d.cover_area_id, list)
    }
    return map
  }, [dealers])

  const filteredAreas = useMemo(() => {
    const q = searchArea.trim().toLowerCase()
    return areas.filter((a) => {
      if (filterUnit !== 'ALL' && a.unit_id !== filterUnit) return false
      if (!q) return true
      return (
        a.nama_area.toLowerCase().includes(q) || a.unit_name.toLowerCase().includes(q)
      )
    })
  }, [areas, filterUnit, searchArea])

  const saveAreaMutation = useMutation({
    mutationFn: async () => {
      if (editingArea) {
        await updateCoverArea(editingArea.id_area, namaArea, unitId)
      } else {
        await createCoverArea(namaArea, unitId)
      }
    },
    onSuccess: async () => {
      setAreaModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['cover-areas'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan cover area'),
  })

  const deleteAreaMutation = useMutation({
    mutationFn: deactivateCoverArea,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['cover-areas'] })
      await queryClient.invalidateQueries({ queryKey: ['cover-area-dealers'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus cover area'),
  })

  const saveDealersMutation = useMutation({
    mutationFn: async () => {
      if (!dealerModalArea) return
      await updateAreaDealers(dealerModalArea.id_area, initialDealerIds, selectedDealerIds)
    },
    onSuccess: async () => {
      setDealerModalArea(null)
      await queryClient.invalidateQueries({ queryKey: ['cover-area-dealers'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan mitra area'),
  })

  function openCreateModal() {
    setEditingArea(null)
    setNamaArea('')
    setUnitId(units[0]?.id_unit || '')
    setAreaModalOpen(true)
  }

  function openEditModal(area: CoverArea) {
    setEditingArea(area)
    setNamaArea(area.nama_area)
    setUnitId(area.unit_id)
    setAreaModalOpen(true)
  }

  function openDealerModal(area: CoverArea) {
    const current = (dealersByArea.get(area.id_area) || []).map((d) => d.dealer_id)
    setDealerModalArea(area)
    setDealerSearch('')
    setInitialDealerIds(current)
    setSelectedDealerIds(current)
  }

  function handleAreaSubmit(e: FormEvent) {
    e.preventDefault()
    if (!namaArea.trim() || !unitId) return
    saveAreaMutation.mutate()
  }

  const filteredModalDealers = useMemo(() => {
    const q = dealerSearch.trim().toLowerCase()
    return dealers.filter((d) => {
      if (!q) return true
      return (
        d.dealer_name.toLowerCase().includes(q) || d.cabang.toLowerCase().includes(q)
      )
    })
  }, [dealers, dealerSearch])

  const areaNameById = useMemo(
    () => new Map(areas.map((a) => [a.id_area, a.nama_area])),
    [areas],
  )

  return (
    <div className="space-y-4">
      {/* Header Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Daftar Cover Area Cabang</h4>
          <p className="text-[10px] text-slate-500">
            Pilih area untuk melihat &amp; kelola mitra di dalamnya ({filteredAreas.length} area)
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition active:scale-95 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Buat Cover Area Baru</span>
        </button>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchArea}
            onChange={(e) => setSearchArea(e.target.value)}
            placeholder="Cari nama cover area atau cabang..."
            className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-teal-600 shadow-xs"
          />
        </div>
        <select
          value={filterUnit}
          onChange={(e) => setFilterUnit(e.target.value)}
          className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs"
        >
          <option value="ALL">Semua Cabang / Unit</option>
          {units.map((u) => (
            <option key={u.id_unit} value={u.id_unit}>
              {u.nama_unit}
            </option>
          ))}
        </select>
      </div>

      {/* Grid Cards */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600 mx-auto mb-1.5" />
          Memuat daftar cover area...
        </div>
      ) : filteredAreas.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <MapPin className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada cover area yang cocok.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredAreas.map((area) => {
            const areaDealers = dealersByArea.get(area.id_area) || []
            const assignedPics = area.pic_ids
              .map((id) => empMap.get(id))
              .filter((e): e is PicEmployee => Boolean(e))

            return (
              <div
                key={area.id_area}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs hover:border-teal-300 transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                        <Building2 className="h-2.5 w-2.5" />
                        {area.unit_name}
                      </span>
                      <h5 className="text-sm font-bold text-slate-900 mt-1 truncate">
                        {area.nama_area}
                      </h5>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(area)}
                        className="p-1.5 bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700 rounded-lg transition cursor-pointer"
                        title="Edit Cover Area"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Nonaktifkan / hapus Cover Area "${area.nama_area}"?`)) {
                            deleteAreaMutation.mutate(area.id_area)
                          }
                        }}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg transition cursor-pointer"
                        title="Hapus Cover Area"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] text-slate-500 font-bold uppercase">
                        PIC Ditugaskan ({assignedPics.length})
                      </span>
                    </div>
                    {assignedPics.length === 0 ? (
                      <span className="text-[11px] text-slate-400 italic block">
                        Belum ada PIC ditugaskan
                      </span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {assignedPics.map((pic) => (
                          <span
                            key={pic.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-800 shadow-2xs"
                          >
                            <span>{pic.name}</span>
                            <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-700">
                              {pic.jabatan}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                    <Store className="h-3.5 w-3.5 text-teal-600" />
                    {areaDealers.length} Mitra Terdaftar
                  </span>
                  <button
                    type="button"
                    onClick={() => openDealerModal(area)}
                    className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded-xl text-xs font-bold transition cursor-pointer"
                  >
                    Kelola Mitra
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Cover Area */}
      {areaModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden text-xs">
            <div className="p-3.5 bg-teal-900 text-white flex items-center justify-between">
              <h4 className="font-bold">
                {editingArea ? 'Edit Cover Area' : 'Buat Cover Area Baru'}
              </h4>
              <button type="button" onClick={() => setAreaModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAreaSubmit} className="p-4 space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Wilayah / Cover Area *
                </label>
                <input
                  type="text"
                  required
                  value={namaArea}
                  onChange={(e) => setNamaArea(e.target.value)}
                  placeholder="Contoh: Area Serang Utara"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cabang / Unit *</label>
                <select
                  required
                  value={unitId}
                  onChange={(e) => setUnitId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-semibold"
                >
                  <option value="">-- Pilih Cabang / Unit --</option>
                  {units.map((u) => (
                    <option key={u.id_unit} value={u.id_unit}>
                      [{u.tipe_unit}] {u.nama_unit}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setAreaModalOpen(false)}
                  className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saveAreaMutation.isPending}
                  className="w-2/3 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow cursor-pointer"
                >
                  {saveAreaMutation.isPending ? 'Menyimpan...' : 'Simpan Area'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kelola Mitra di Cover Area */}
      {dealerModalArea && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[85dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Mitra: {dealerModalArea.nama_area}</h4>
                <p className="text-[11px] text-teal-300">
                  {selectedDealerIds.length} mitra dipilih untuk cover area ini
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDealerModalArea(null)}
                className="cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-200 bg-slate-50">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dealerSearch}
                  onChange={(e) => setDealerSearch(e.target.value)}
                  placeholder="Cari nama mitra atau cabang..."
                  className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
              {filteredModalDealers.map((d) => {
                const checked = selectedDealerIds.includes(d.dealer_id)
                const otherAreaName =
                  d.cover_area_id && d.cover_area_id !== dealerModalArea.id_area
                    ? areaNameById.get(d.cover_area_id)
                    : null

                return (
                  <button
                    key={d.dealer_id}
                    type="button"
                    onClick={() =>
                      setSelectedDealerIds((prev) =>
                        prev.includes(d.dealer_id)
                          ? prev.filter((id) => id !== d.dealer_id)
                          : [...prev, d.dealer_id],
                      )
                    }
                    className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                      checked
                        ? 'border-teal-500 bg-teal-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-800 truncate">{d.dealer_name}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        Cabang: {d.cabang}
                        {otherAreaName ? ` • Saat ini di: ${otherAreaName}` : ''}
                      </p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                        checked
                          ? 'bg-teal-600 border-teal-600 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                )
              })}
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-slate-50 pb-safe flex gap-2">
              <button
                type="button"
                onClick={() => setDealerModalArea(null)}
                className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saveDealersMutation.isPending}
                onClick={() => saveDealersMutation.mutate()}
                className="w-2/3 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>{saveDealersMutation.isPending ? 'Menyimpan...' : 'Simpan Mitra Area'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
