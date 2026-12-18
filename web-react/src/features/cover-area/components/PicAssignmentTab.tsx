import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Save,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import {
  saveAreaMultiPics,
  savePicCoverAreas,
} from '@/features/cover-area/services/coverAreaService'
import type { CoverArea, PicEmployee } from '@/features/cover-area/types'

interface PicAssignmentTabProps {
  areas: CoverArea[]
  employees: PicEmployee[]
  isLoading: boolean
  tableReady: boolean
}

type AssignMode = 'by_pic' | 'by_area'

export function PicAssignmentTab({
  areas,
  employees,
  isLoading,
  tableReady,
}: PicAssignmentTabProps) {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<AssignMode>('by_pic')

  // Mode 1: Atur per PIC (pilih 1 karyawan -> centang Cover Area yang dipegang)
  const [selectedPicId, setSelectedPicId] = useState('')
  const [selectedAreaIds, setSelectedAreaIds] = useState<string[]>([])
  const [savedPicBanner, setSavedPicBanner] = useState(false)

  // Mode 2: Atur per Cover Area (tambah/hapus banyak PIC pada setiap area)
  const [areaDrafts, setAreaDrafts] = useState<Record<string, string[]>>({})
  const [savedAreaId, setSavedAreaId] = useState<string | null>(null)

  const empMap = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees])

  const employeeOptions = useMemo<SearchableOption[]>(
    () =>
      employees.map((emp) => ({
        value: emp.id,
        label: `${emp.name} (${emp.nip})`,
        sublabel: `${emp.jabatan} • ${emp.cabang}`,
        searchText: `${emp.name} ${emp.nip} ${emp.jabatan} ${emp.cabang}`,
      })),
    [employees],
  )

  const currentPicAreas = useMemo(() => {
    if (!selectedPicId) return []
    return areas.filter((a) => a.pic_ids.includes(selectedPicId)).map((a) => a.id_area)
  }, [areas, selectedPicId])

  useEffect(() => {
    setSelectedAreaIds(currentPicAreas)
  }, [currentPicAreas])

  const saveByPicMutation = useMutation({
    mutationFn: () => savePicCoverAreas(selectedPicId, selectedAreaIds, areas, employees),
    onSuccess: async () => {
      setSavedPicBanner(true)
      setTimeout(() => setSavedPicBanner(false), 2500)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cover-areas'] }),
        queryClient.invalidateQueries({ queryKey: ['fac-priority-dealers'] }),
      ])
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan cover area PIC'),
  })

  const saveByAreaMutation = useMutation({
    mutationFn: ({ idArea, picIds }: { idArea: string; picIds: string[] }) =>
      saveAreaMultiPics(idArea, picIds, employees),
    onSuccess: async (_, vars) => {
      setSavedAreaId(vars.idArea)
      setTimeout(() => setSavedAreaId((prev) => (prev === vars.idArea ? null : prev)), 2500)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['cover-areas'] }),
        queryClient.invalidateQueries({ queryKey: ['fac-priority-dealers'] }),
      ])
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan PIC area'),
  })

  const isPicDirty = useMemo(() => {
    if (!selectedPicId) return false
    const a = [...currentPicAreas].sort().join(',')
    const b = [...selectedAreaIds].sort().join(',')
    return a !== b
  }, [selectedPicId, currentPicAreas, selectedAreaIds])

  function getAreaPicDraft(area: CoverArea): string[] {
    return areaDrafts[area.id_area] ?? area.pic_ids
  }

  function addPicToArea(area: CoverArea, empId: string) {
    if (!empId) return
    const cur = getAreaPicDraft(area)
    if (cur.includes(empId)) return
    setAreaDrafts((prev) => ({ ...prev, [area.id_area]: [...cur, empId] }))
  }

  function removePicFromArea(area: CoverArea, empId: string) {
    const cur = getAreaPicDraft(area)
    setAreaDrafts((prev) => ({
      ...prev,
      [area.id_area]: cur.filter((id) => id !== empId),
    }))
  }

  const selectedPic = selectedPicId ? empMap.get(selectedPicId) : undefined

  return (
    <div className="space-y-3.5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-slate-800">Penugasan Cover Area per PIC (Multi-PIC)</h4>
          <p className="text-[10px] text-slate-500">
            1 Cover Area dapat memiliki banyak PIC (lintas jabatan), dan 1 PIC dapat memegang lebih dari 1 area.
          </p>
        </div>

        <div className="inline-flex bg-slate-200/80 p-1 rounded-xl text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setMode('by_pic')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
              mode === 'by_pic' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            <span>Atur per PIC</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('by_area')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer ${
              mode === 'by_area' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <MapPin className="h-3.5 w-3.5" />
            <span>Atur per Area</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat data penugasan PIC...
        </div>
      ) : areas.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Users className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada cover area untuk ditugaskan.
        </div>
      ) : mode === 'by_pic' ? (
        /* MODE 1: ATUR PER PIC */
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="flex-1">
              <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                1. Pilih Karyawan / PIC (Semua Jabatan)
              </label>
              <SearchableSelect
                options={employeeOptions}
                value={selectedPicId}
                onChange={setSelectedPicId}
                placeholder="Cari nama karyawan, NIP, jabatan, atau cabang..."
                searchPlaceholder="Ketik nama, NIP, jabatan, cabang..."
              />
            </div>

            {selectedPicId && (
              <button
                type="button"
                disabled={!tableReady || !isPicDirty || saveByPicMutation.isPending}
                onClick={() => saveByPicMutation.mutate()}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0 cursor-pointer ${
                  savedPicBanner
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : isPicDirty && tableReady
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {savedPicBanner ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Tersimpan</span>
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    <span>
                      {saveByPicMutation.isPending ? 'Menyimpan...' : 'Simpan Cover Area PIC'}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>

          {selectedPic && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <span className="font-bold text-slate-800">{selectedPic.name}</span>{' '}
                  <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                    {selectedPic.jabatan}
                  </span>{' '}
                  <span className="text-[11px] text-slate-500">• {selectedPic.cabang}</span>
                </div>
                <span className="text-[11px] font-bold text-teal-700">
                  {selectedAreaIds.length} Cover Area dipilih
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {areas.map((area) => {
                  const checked = selectedAreaIds.includes(area.id_area)
                  return (
                    <button
                      key={area.id_area}
                      type="button"
                      onClick={() =>
                        setSelectedAreaIds((prev) =>
                          prev.includes(area.id_area)
                            ? prev.filter((id) => id !== area.id_area)
                            : [...prev, area.id_area],
                        )
                      }
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        checked
                          ? 'bg-indigo-50/80 border-indigo-500 ring-1 ring-indigo-500'
                          : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 text-[9px] font-bold text-teal-700">
                          <Building2 className="h-2.5 w-2.5" />
                          {area.unit_name}
                        </span>
                        <p className="text-xs font-extrabold text-slate-900 truncate mt-0.5">
                          {area.nama_area}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {area.pic_ids.length} PIC aktif
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                          checked
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* MODE 2: ATUR PER COVER AREA */
        <div className="space-y-2.5">
          {areas.map((area) => {
            const draftIds = getAreaPicDraft(area)
            const isDirty =
              [...draftIds].sort().join(',') !== [...area.pic_ids].sort().join(',')
            const justSaved = savedAreaId === area.id_area
            const availableOptions = employeeOptions.filter(
              (opt) => !draftIds.includes(opt.value),
            )

            return (
              <div
                key={area.id_area}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                      {area.unit_name}
                    </span>
                    <h5 className="text-xs sm:text-sm font-bold text-slate-900 mt-1 truncate">
                      {area.nama_area}
                    </h5>
                  </div>

                  <button
                    type="button"
                    disabled={!tableReady || !isDirty || saveByAreaMutation.isPending}
                    onClick={() =>
                      saveByAreaMutation.mutate({ idArea: area.id_area, picIds: draftIds })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                      justSaved
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : isDirty && tableReady
                          ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow'
                          : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {justSaved ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Tersimpan</span>
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" />
                        <span>Simpan</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Chip daftar PIC di Cover Area ini */}
                <div className="flex flex-wrap gap-1.5">
                  {draftIds.length === 0 ? (
                    <span className="text-[11px] text-slate-400 italic">
                      Belum ada PIC ditugaskan di area ini.
                    </span>
                  ) : (
                    draftIds.map((eid) => {
                      const emp = empMap.get(eid)
                      return (
                        <span
                          key={eid}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-950"
                        >
                          <span>{emp ? emp.name : eid}</span>
                          {emp && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-white text-indigo-700 border border-indigo-200">
                              {emp.jabatan}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removePicFromArea(area, eid)}
                            className="p-0.5 rounded hover:bg-rose-100 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Hapus PIC dari area ini"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      )
                    })
                  )}
                </div>

                {/* Dropdown tambah PIC baru ke area ini */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                    + Tambah PIC ke {area.nama_area}
                  </label>
                  <SearchableSelect
                    options={availableOptions}
                    value=""
                    onChange={(val) => addPicToArea(area, val)}
                    placeholder="Cari & tambahkan PIC (bebas jabatan)..."
                    searchPlaceholder="Cari nama, NIP, jabatan, cabang..."
                  />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
