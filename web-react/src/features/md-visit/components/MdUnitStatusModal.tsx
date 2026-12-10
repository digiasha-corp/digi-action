import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  MD_UNIT_STATUS_OPTIONS,
  type MdContractStatusEntry,
} from '@/features/md-visit/types'

interface MdUnitStatusModalProps {
  contract: MdContractStatusEntry | null
  onClose: () => void
  onSave: (statuses: string[]) => void
}

export function MdUnitStatusModal({ contract, onClose, onSave }: MdUnitStatusModalProps) {
  const [selected, setSelected] = useState<string[]>([])

  useEffect(() => {
    if (contract) {
      setSelected([...contract.statuses])
    }
  }, [contract])

  if (!contract) return null

  function toggleStatus(val: string) {
    setSelected((prev) =>
      prev.includes(val) ? prev.filter((s) => s !== val) : [...prev, val],
    )
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-slate-900 text-white flex justify-between items-center shrink-0">
          <div className="min-w-0">
            <div className="flex items-center space-x-2">
              <h4 className="font-bold text-sm leading-tight truncate">{contract.nopol}</h4>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/15 text-indigo-200 font-mono font-bold">
                {contract.no_fasilitas || '-'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">{contract.unit}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto flex-1 text-xs">
          <p className="text-[11px] text-slate-600 font-medium">
            Pilih informasi status aset aktif yang didapatkan untuk unit ini (bisa pilih lebih dari
            1):
          </p>

          <div className="grid grid-cols-1 gap-2">
            {MD_UNIT_STATUS_OPTIONS.map((opt) => {
              const active = selected.includes(opt)
              return (
                <label
                  key={opt}
                  className={`flex items-center space-x-2.5 p-2.5 rounded-xl border cursor-pointer transition select-none ${
                    active
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-slate-200 bg-slate-50 hover:bg-indigo-50/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleStatus(opt)}
                    className="w-4 h-4 rounded accent-indigo-600"
                  />
                  <span className="font-bold text-slate-800">{opt}</span>
                </label>
              )
            })}
          </div>
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-200 flex space-x-2 shrink-0 pb-safe">
          <button
            type="button"
            onClick={() => onSave([])}
            className="px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold rounded-xl text-xs transition cursor-pointer"
          >
            Kosongkan
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onSave(selected)}
            className="flex-1 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white font-bold rounded-xl text-xs shadow transition cursor-pointer"
          >
            Simpan Status
          </button>
        </div>
      </div>
    </div>
  )
}
