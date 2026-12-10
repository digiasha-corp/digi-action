import { Ban, Check, History, Info, Loader2, Wrench, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { getTodayWibDateStr } from '@/features/gps/services/facReportService'
import {
  FAC_COOLDOWN_DAYS,
  STATUS_MAP,
  type FacMonitoringItem,
} from '@/features/gps/types'

interface FacResponseModalProps {
  item: FacMonitoringItem | null
  saving: boolean
  onClose: () => void
  onSave: (payload: {
    actionChoice: string | null
    planDate: string | null
    keterangan: string
  }) => void
}

export function FacResponseModal({ item, saving, onClose, onSave }: FacResponseModalProps) {
  const [installChoice, setInstallChoice] = useState<'Akan Dipasang' | 'Tidak Dipasang'>(
    'Akan Dipasang',
  )
  const [planDate, setPlanDate] = useState(getTodayWibDateStr())
  const [keterangan, setKeterangan] = useState('')

  useEffect(() => {
    if (!item) return
    setInstallChoice(
      item.action_choice === 'Tidak Dipasang' ? 'Tidak Dipasang' : 'Akan Dipasang',
    )
    setPlanDate(item.plan_date || getTodayWibDateStr())
    setKeterangan(item.catatan || '')
  }, [item])

  if (!item) return null

  const hasBelumPasang = item.status_codes.includes('3')
  const isTidakPasang = hasBelumPasang && installChoice === 'Tidak Dipasang'
  const onlyPelepasan = item.status_codes.length === 1 && item.status_codes[0] === '6'

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!isTidakPasang) {
      if (!planDate) {
        alert('Tanggal Plan Tindak Lanjut wajib diisi!')
        return
      }
      if (!onlyPelepasan && !keterangan.trim()) {
        alert('Keterangan / tindak lanjut wajib diisi!')
        return
      }
    }
    onSave({
      actionChoice: hasBelumPasang ? installChoice : null,
      planDate: isTidakPasang ? null : planDate,
      keterangan: keterangan.trim(),
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Tanggapan Concern GPS
            </p>
            <h4 className="text-xs font-extrabold truncate mt-0.5">
              {item.dealer} • {item.nopol || '-'}
            </h4>
            <p className="text-[10px] text-slate-300 truncate">
              {item.unit_name || item.asset_desc}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 ml-2 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3 overflow-y-auto">
          {/* Badges Concern Aktif */}
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-slate-500 uppercase">
              Kondisi Concern Aktif:
            </p>
            <div className="flex flex-wrap gap-1">
              {item.status_codes.map((c) => {
                const lbl = STATUS_MAP[c]?.name || c
                const cd = FAC_COOLDOWN_DAYS[c] || 3
                const cdLabel = cd === 1 ? 'Wajib tiap hari' : `Wajib tiap ${cd} hari`
                return (
                  <span
                    key={c}
                    className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-bold"
                  >
                    {lbl} <span className="font-normal opacity-80">({cdLabel})</span>
                  </span>
                )
              })}
            </div>
          </div>

          {/* Info Tanggapan Terakhir */}
          {item.latest_response && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[10px] text-slate-600 space-y-0.5">
              <p className="font-bold text-slate-700 flex items-center gap-1">
                <History className="h-3 w-3" />
                <span>Tanggapan Terakhir ({item.latest_response.response_date}):</span>
              </p>
              <p>
                Plan: <b>{item.latest_response.plan_date || '-'}</b> • Keterangan:{' '}
                {item.latest_response.keterangan || item.latest_response.action_choice || '-'}
              </p>
            </div>
          )}

          {/* Opsi Khusus Belum Dipasang */}
          {hasBelumPasang && (
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-700">
                Keputusan Pemasangan GPS <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInstallChoice('Akan Dipasang')}
                  className={`border rounded-xl p-2.5 text-center text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    installChoice === 'Akan Dipasang'
                      ? 'bg-cyan-800 text-white border-cyan-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Akan Dipasang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInstallChoice('Tidak Dipasang')}
                  className={`border rounded-xl p-2.5 text-center text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    installChoice === 'Tidak Dipasang'
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>Tidak Dipasang</span>
                </button>
              </div>
              {isTidakPasang && (
                <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-start gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    Unit yang ditandai <b>Tidak Dipasang</b> tidak diwajibkan GPS dan akan otomatis
                    keluar dari monitoring harian selanjutnya.
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Field Gabungan: Tgl Plan & Keterangan */}
          {!isTidakPasang && (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Tanggal Plan Tindak Lanjut <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={planDate}
                  onChange={(e) => setPlanDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:border-cyan-700 focus:ring-1 focus:ring-cyan-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Keterangan / Tindak Lanjut{' '}
                  {!onlyPelepasan && <span className="text-rose-500">*</span>}
                </label>
                <textarea
                  rows={2}
                  value={keterangan}
                  onChange={(e) => setKeterangan(e.target.value)}
                  placeholder="Tuliskan alasan/kondisi dan rencana tindak lanjut FAC..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:bg-white focus:border-cyan-700 focus:ring-1 focus:ring-cyan-700 outline-none"
                />
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 border-t border-slate-100 flex space-x-2 pb-safe">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="w-2/3 py-2.5 bg-cyan-800 hover:bg-cyan-900 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow flex items-center justify-center space-x-1.5 transition cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>{saving ? 'Menyimpan...' : 'Simpan Tanggapan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
