import { Check, X } from 'lucide-react'
import {
  formatRupiahInputVal,
  parseRupiahInput,
} from '@/features/personalia/components/transaction/types'

interface TxExitSubformProps {
  title: string
  uangPisah: number
  setUangPisah: (v: number) => void
  formNo: string
  setFormNo: (v: string) => void
  notes: string
  setNotes: (v: string) => void
  invReturned: string[]
  setInvReturned: (v: string[]) => void
  invNotReturned: string[]
  setInvNotReturned: (v: string[]) => void
}

export function TxExitSubform({
  title,
  uangPisah,
  setUangPisah,
  formNo,
  setFormNo,
  notes,
  setNotes,
  invReturned,
  setInvReturned,
  invNotReturned,
  setInvNotReturned,
}: TxExitSubformProps) {
  return (
    <div className="p-3.5 bg-rose-50/50 border-2 border-rose-200 rounded-2xl space-y-3">
      <span className="text-xs font-bold text-rose-900 block border-b border-rose-200 pb-1">
        {title}
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Uang Pisah / Pesangon (Rp):
          </label>
          <input
            type="text"
            placeholder="0"
            value={uangPisah > 0 ? formatRupiahInputVal(String(uangPisah)) : ''}
            onChange={(e) => setUangPisah(parseRupiahInput(e.target.value))}
            className="w-full bg-white border border-slate-300 rounded-xl p-2 font-mono font-bold text-rose-900"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">
            Nomor Form Exit Interview:
          </label>
          <input
            type="text"
            value={formNo}
            onChange={(e) => setFormNo(e.target.value)}
            placeholder="Contoh: EXT-2026-001"
            className="w-full bg-white border border-slate-300 rounded-xl p-2 font-mono text-slate-900"
          />
        </div>
      </div>

      <div>
        <label className="block font-semibold text-slate-700 mb-1">
          Catatan Uang Pisah / Keterangan Tambahan:
        </label>
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Catatan kesepakatan uang pisah atau alasan pemutusan..."
          className="w-full bg-white border border-slate-300 rounded-xl p-2 text-slate-900 outline-none"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        {/* Inventaris SUDAH dikembalikan */}
        <div className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-emerald-800 text-[11px] flex items-center gap-1">
              <Check className="h-3.5 w-3.5" /> Inventaris SUDAH Dikembalikan:
            </span>
            <button
              type="button"
              onClick={() => setInvReturned([...invReturned, ''])}
              className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[10px] font-bold border border-emerald-200 cursor-pointer"
            >
              + Tambah
            </button>
          </div>
          <div className="space-y-1">
            {invReturned.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={item}
                  onChange={(e) =>
                    setInvReturned(invReturned.map((v, i) => (i === idx ? e.target.value : v)))
                  }
                  placeholder="Nama inventaris (laptop, seragam, dll)"
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-xs text-slate-800 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setInvReturned(invReturned.filter((_, i) => i !== idx))}
                  className="w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                  title="Hapus"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Inventaris BELUM dikembalikan */}
        <div className="p-2.5 bg-white border border-slate-200 rounded-xl space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-rose-800 text-[11px] flex items-center gap-1">
              <X className="h-3.5 w-3.5" /> Inventaris BELUM Dikembalikan:
            </span>
            <button
              type="button"
              onClick={() => setInvNotReturned([...invNotReturned, ''])}
              className="px-2 py-0.5 bg-rose-50 text-rose-700 rounded text-[10px] font-bold border border-rose-200 cursor-pointer"
            >
              + Tambah
            </button>
          </div>
          <div className="space-y-1">
            {invNotReturned.map((item, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={item}
                  onChange={(e) =>
                    setInvNotReturned(
                      invNotReturned.map((v, i) => (i === idx ? e.target.value : v)),
                    )
                  }
                  placeholder="Nama inventaris yang belum kembali"
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-lg p-1.5 text-xs text-slate-800 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setInvNotReturned(invNotReturned.filter((_, i) => i !== idx))}
                  className="w-6 h-6 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                  title="Hapus"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
