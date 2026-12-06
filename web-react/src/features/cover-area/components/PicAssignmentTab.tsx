import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Loader2, Save, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { updateAreaPics } from '@/features/cover-area/services/coverAreaService'
import type { CoverArea, PicEmployee } from '@/features/cover-area/types'

interface PicAssignmentTabProps {
  areas: CoverArea[]
  employees: PicEmployee[]
  isLoading: boolean
}

export function PicAssignmentTab({ areas, employees, isLoading }: PicAssignmentTabProps) {
  const queryClient = useQueryClient()
  const [drafts, setDrafts] = useState<
    Record<string, { facId: string; mktId: string }>
  >({})
  const [savedAreaId, setSavedAreaId] = useState<string | null>(null)

  const saveMutation = useMutation({
    mutationFn: ({
      idArea,
      facId,
      mktId,
    }: {
      idArea: string
      facId: string | null
      mktId: string | null
    }) => updateAreaPics(idArea, facId, mktId),
    onSuccess: async (_, vars) => {
      setSavedAreaId(vars.idArea)
      setTimeout(() => setSavedAreaId((prev) => (prev === vars.idArea ? null : prev)), 2500)
      await queryClient.invalidateQueries({ queryKey: ['cover-areas'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan penugasan PIC'),
  })

  function getDraft(area: CoverArea) {
    return (
      drafts[area.id_area] ?? {
        facId: area.pic_fac_id || '',
        mktId: area.pic_marketing_id || '',
      }
    )
  }

  function updateDraft(area: CoverArea, field: 'facId' | 'mktId', value: string) {
    const current = getDraft(area)
    setDrafts((prev) => ({
      ...prev,
      [area.id_area]: { ...current, [field]: value },
    }))
  }

  return (
    <div className="space-y-3">
      <div>
        <h4 className="text-xs font-bold text-slate-800">Matriks Penugasan PIC</h4>
        <p className="text-[10px] text-slate-500">
          Tugaskan PIC FAC dan PIC Marketing (MD) untuk masing-masing Cover Area
        </p>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat matriks penugasan PIC...
        </div>
      ) : areas.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <UserCheck className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada cover area untuk ditugaskan.
        </div>
      ) : (
        <div className="space-y-2.5">
          {areas.map((area) => {
            const draft = getDraft(area)
            const isDirty =
              draft.facId !== (area.pic_fac_id || '') ||
              draft.mktId !== (area.pic_marketing_id || '')
            const justSaved = savedAreaId === area.id_area

            return (
              <div
                key={area.id_area}
                className="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                      {area.unit_name}
                    </span>
                    <h5 className="text-xs sm:text-sm font-bold text-slate-900 mt-1 truncate">
                      {area.nama_area}
                    </h5>
                  </div>

                  <button
                    type="button"
                    disabled={!isDirty || saveMutation.isPending}
                    onClick={() =>
                      saveMutation.mutate({
                        idArea: area.id_area,
                        facId: draft.facId || null,
                        mktId: draft.mktId || null,
                      })
                    }
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                      justSaved
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : isDirty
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      PIC FAC
                    </label>
                    <select
                      value={draft.facId}
                      onChange={(e) => updateDraft(area, 'facId', e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-slate-800"
                    >
                      <option value="">-- Belum Ditugaskan --</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.nip}) — {emp.jabatan}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                      PIC Marketing (MD)
                    </label>
                    <select
                      value={draft.mktId}
                      onChange={(e) => updateDraft(area, 'mktId', e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-slate-800"
                    >
                      <option value="">-- Belum Ditugaskan --</option>
                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name} ({emp.nip}) — {emp.jabatan}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
