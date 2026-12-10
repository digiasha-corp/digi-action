import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Layers, Loader2, Pencil, Plus, Shield, Trash2, X } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { DASHBOARD_MENU_GROUPS } from '@/features/dashboard/data/menuGroups'
import {
  deleteJobPosition,
  fetchAllPositionPermissions,
  fetchJobPositions,
  fetchMasterLevels,
  fetchOrgUnits,
  saveModulePermissions,
  savePositionPermissions,
  upsertJobPosition,
} from '@/features/organization/services/organizationService'
import type { JobPosition } from '@/features/organization/types'

/**
 * Tab Master Jabatan + Matriks Hak Akses (RBAC).
 * Single Source of Truth: Daftar modul otomatis dibaca dari DASHBOARD_MENU_GROUPS
 * sehingga selalu sinkron dengan Halaman Menu & Modal "Atur Menu" di Home.
 */
export function JobPositionTab() {
  const queryClient = useQueryClient()
  const { refreshPermissions } = useAuth()

  const { data: positions = [], isLoading } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
  })
  const { data: levels = [] } = useQuery({
    queryKey: ['org-levels'],
    queryFn: fetchMasterLevels,
  })
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })
  const { data: permMap = {} } = useQuery({
    queryKey: ['org-position-permissions'],
    queryFn: fetchAllPositionPermissions,
  })

  const allModules = useMemo(() => DASHBOARD_MENU_GROUPS.flatMap((g) => g.items), [])

  // Modal Tambah/Edit Jabatan
  const [posModalOpen, setPosModalOpen] = useState(false)
  const [isEditingPos, setIsEditingPos] = useState(false)
  const [posForm, setPosForm] = useState<JobPosition>({
    id_position: '',
    nama_jabatan: '',
    level_id: null,
    reports_to_unit_id: null,
    coordination_to_unit_id: null,
    unit_id: null,
    is_active: true,
  })

  // Modal Atur Hak Akses per Jabatan
  const [rbacPos, setRbacPos] = useState<JobPosition | null>(null)
  const [selectedModules, setSelectedModules] = useState<string[]>([])

  // Modal Atur per Modul (Single Source of Truth)
  const [moduleModalOpen, setModuleModalOpen] = useState(false)
  const [activeModuleKey, setActiveModuleKey] = useState<string>(allModules[0]?.key || 'priority')
  const [selectedPosForModule, setSelectedPosForModule] = useState<string[]>([])

  const savePosMutation = useMutation({
    mutationFn: upsertJobPosition,
    onSuccess: async () => {
      setPosModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['org-positions'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan jabatan'),
  })

  const deletePosMutation = useMutation({
    mutationFn: deleteJobPosition,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['org-positions'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menghapus jabatan'),
  })

  const saveRbacMutation = useMutation({
    mutationFn: ({ positionId, keys }: { positionId: string; keys: string[] }) =>
      savePositionPermissions(positionId, keys),
    onSuccess: async () => {
      setRbacPos(null)
      await queryClient.invalidateQueries({ queryKey: ['org-position-permissions'] })
      await refreshPermissions()
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan hak akses'),
  })

  const saveModuleRbacMutation = useMutation({
    mutationFn: ({ moduleKey, posIds }: { moduleKey: string; posIds: string[] }) =>
      saveModulePermissions(moduleKey, posIds),
    onSuccess: async () => {
      setModuleModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['org-position-permissions'] })
      await refreshPermissions()
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan akses modul'),
  })

  function openAddPos() {
    setIsEditingPos(false)
    setPosForm({
      id_position: '',
      nama_jabatan: '',
      level_id: levels[0]?.id_level ?? null,
      reports_to_unit_id: null,
      coordination_to_unit_id: null,
      unit_id: units[0]?.id_unit ?? null,
      is_active: true,
    })
    setPosModalOpen(true)
  }

  function openEditPos(p: JobPosition) {
    setIsEditingPos(true)
    setPosForm({ ...p })
    setPosModalOpen(true)
  }

  function openRbacForPosition(p: JobPosition) {
    setRbacPos(p)
    setSelectedModules(permMap[p.id_position] || [])
  }

  function openModuleMatrix(modKey?: string) {
    const key = modKey || allModules[0]?.key || 'priority'
    setActiveModuleKey(key)
    const allowedPosIds = positions
      .filter((p) => (permMap[p.id_position] || []).includes(key))
      .map((p) => p.id_position)
    setSelectedPosForModule(allowedPosIds)
    setModuleModalOpen(true)
  }

  function handleSelectModuleInMatrix(nextKey: string) {
    setActiveModuleKey(nextKey)
    const allowedPosIds = positions
      .filter((p) => (permMap[p.id_position] || []).includes(nextKey))
      .map((p) => p.id_position)
    setSelectedPosForModule(allowedPosIds)
  }

  function handlePosSubmit(e: FormEvent) {
    e.preventDefault()
    savePosMutation.mutate(posForm)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex-1 min-w-0">
          <h4 className="text-xs font-bold text-slate-800">Master Posisi / Jabatan</h4>
          <p className="text-[10px] text-slate-500">
            Atur hierarki pelaporan &amp; matriks hak akses modul ({allModules.length} modul terdaftar)
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => openModuleMatrix()}
            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition whitespace-nowrap cursor-pointer"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Atur per Modul</span>
          </button>
          <button
            type="button"
            onClick={openAddPos}
            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tambah Jabatan</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat master posisi jabatan...
        </div>
      ) : (
        <div className="space-y-2">
          {positions.map((pos) => {
            const levelName = levels.find((l) => l.id_level === pos.level_id)?.nama_level
            const reportsTo = positions.find((p) => p.id_position === pos.reports_to_unit_id)?.nama_jabatan
            const activeCount = (permMap[pos.id_position] || []).length

            return (
              <div
                key={pos.id_position}
                className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-indigo-300 transition"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] font-bold text-slate-900">
                      {pos.id_position}
                    </span>
                    {levelName && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                        {levelName}
                      </span>
                    )}
                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                      {activeCount} Modul Aktif
                    </span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 truncate">
                    {pos.nama_jabatan}
                  </h5>
                  <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                    Melapor ke: <strong>{reportsTo || 'Puncak / Direksi'}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openRbacForPosition(pos)}
                    className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span>Hak Akses</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditPos(pos)}
                    className="p-2 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl transition cursor-pointer"
                    title="Edit Jabatan"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Hapus jabatan ${pos.nama_jabatan}?`)) {
                        deletePosMutation.mutate(pos.id_position)
                      }
                    }}
                    className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition cursor-pointer"
                    title="Hapus Jabatan"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Tambah / Edit Jabatan */}
      {posModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden text-xs">
            <div className="p-3.5 bg-indigo-900 text-white flex justify-between items-center">
              <h4 className="font-bold">
                {isEditingPos ? 'Edit Master Jabatan' : 'Tambah Jabatan Baru'}
              </h4>
              <button type="button" onClick={() => setPosModalOpen(false)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handlePosSubmit} className="p-4 space-y-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kode Jabatan *</label>
                <input
                  type="text"
                  required
                  disabled={isEditingPos}
                  value={posForm.id_position}
                  onChange={(e) => setPosForm({ ...posForm, id_position: e.target.value })}
                  placeholder="POS-SPV-OPS"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-mono font-bold uppercase disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Jabatan *</label>
                <input
                  type="text"
                  required
                  value={posForm.nama_jabatan}
                  onChange={(e) => setPosForm({ ...posForm, nama_jabatan: e.target.value })}
                  placeholder="Supervisor Operasional"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Level / Grade</label>
                  <select
                    value={posForm.level_id || ''}
                    onChange={(e) => setPosForm({ ...posForm, level_id: e.target.value || null })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                  >
                    <option value="">-- Pilih Level --</option>
                    {levels.map((l) => (
                      <option key={l.id_level} value={l.id_level}>
                        [{l.bobot_level}] {l.nama_level}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit Default</label>
                  <select
                    value={posForm.unit_id || ''}
                    onChange={(e) => setPosForm({ ...posForm, unit_id: e.target.value || null })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                  >
                    <option value="">-- Semua Unit --</option>
                    {units.map((u) => (
                      <option key={u.id_unit} value={u.id_unit}>
                        {u.nama_unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Melapor Langsung Ke (Atasan)
                </label>
                <select
                  value={posForm.reports_to_unit_id || ''}
                  onChange={(e) =>
                    setPosForm({ ...posForm, reports_to_unit_id: e.target.value || null })
                  }
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
                >
                  <option value="">-- Puncak / Tidak Ada --</option>
                  {positions
                    .filter((p) => p.id_position !== posForm.id_position)
                    .map((p) => (
                      <option key={p.id_position} value={p.id_position}>
                        {p.nama_jabatan} ({p.id_position})
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPosModalOpen(false)}
                  className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savePosMutation.isPending}
                  className="w-2/3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow cursor-pointer"
                >
                  {savePosMutation.isPending ? 'Menyimpan...' : 'Simpan Jabatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Hak Akses per Jabatan (Sinkron Otomatis dengan DASHBOARD_MENU_GROUPS) */}
      {rbacPos && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[85dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Hak Akses: {rbacPos.nama_jabatan}</h4>
                <p className="text-[11px] text-emerald-300">
                  {selectedModules.length} dari {allModules.length} modul diaktifkan
                </p>
              </div>
              <button type="button" onClick={() => setRbacPos(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {DASHBOARD_MENU_GROUPS.map((group) => (
                <div key={group.id} className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <div className={`w-1.5 h-3 ${group.accentBarClass} rounded-full`} />
                    <h5 className="text-[11px] font-bold text-slate-700 uppercase">
                      {group.title}
                    </h5>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {group.items.map((mod) => {
                      const active = selectedModules.includes(mod.key)
                      return (
                        <button
                          key={mod.key}
                          type="button"
                          onClick={() =>
                            setSelectedModules((prev) =>
                              prev.includes(mod.key)
                                ? prev.filter((k) => k !== mod.key)
                                : [...prev, mod.key],
                            )
                          }
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                            active
                              ? 'border-emerald-500 bg-emerald-50/70'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 truncate">{mod.label}</p>
                            <p className="text-[10px] text-slate-400 truncate">{mod.key}</p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                              active
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3.5 border-t border-slate-200 bg-slate-50 pb-safe flex gap-2">
              <button
                type="button"
                onClick={() => setRbacPos(null)}
                className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saveRbacMutation.isPending}
                onClick={() =>
                  saveRbacMutation.mutate({ positionId: rbacPos.id_position, keys: selectedModules })
                }
                className="w-2/3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow cursor-pointer"
              >
                {saveRbacMutation.isPending ? 'Menyimpan...' : 'Simpan Hak Akses'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Atur per Modul */}
      {moduleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[85dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="p-4 bg-emerald-900 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Atur Hak Akses per Modul</h4>
                <p className="text-[11px] text-emerald-200">
                  Pilih modul lalu centang jabatan yang berhak mengaksesnya
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModuleModalOpen(false)}
                className="cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <label className="block font-bold text-slate-700 mb-1">Pilih Modul Aplikasi:</label>
              <select
                value={activeModuleKey}
                onChange={(e) => handleSelectModuleInMatrix(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900"
              >
                {DASHBOARD_MENU_GROUPS.map((group) => (
                  <optgroup key={group.id} label={group.title}>
                    {group.items.map((mod) => (
                      <option key={mod.key} value={mod.key}>
                        {mod.label} ({mod.key})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {positions.map((pos) => {
                const checked = selectedPosForModule.includes(pos.id_position)
                return (
                  <button
                    key={pos.id_position}
                    type="button"
                    onClick={() =>
                      setSelectedPosForModule((prev) =>
                        prev.includes(pos.id_position)
                          ? prev.filter((id) => id !== pos.id_position)
                          : [...prev, pos.id_position],
                      )
                    }
                    className={`w-full p-2.5 rounded-xl border flex items-center justify-between text-left transition cursor-pointer ${
                      checked
                        ? 'border-emerald-500 bg-emerald-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-800">{pos.nama_jabatan}</p>
                      <p className="text-[10px] font-mono text-slate-400">{pos.id_position}</p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                        checked
                          ? 'bg-emerald-600 border-emerald-600 text-white'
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
                onClick={() => setModuleModalOpen(false)}
                className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saveModuleRbacMutation.isPending}
                onClick={() =>
                  saveModuleRbacMutation.mutate({
                    moduleKey: activeModuleKey,
                    posIds: selectedPosForModule,
                  })
                }
                className="w-2/3 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow cursor-pointer"
              >
                {saveModuleRbacMutation.isPending ? 'Menyimpan...' : 'Simpan Akses Modul'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
