import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, FileSignature, Loader2, ShieldCheck, X, XCircle } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { CareerTxDetailSummary } from '@/features/persetujuan/components/CareerTxDetailSummary'
import {
  rejectElectronicAgreement,
  submitElectronicAgreement,
} from '@/features/persetujuan/services/persetujuanService'
import type { ApprovalItem } from '@/features/persetujuan/types'
import { formatDateId } from '@/lib/utils'

interface ElectronicAgreementModalProps {
  item: ApprovalItem
  onClose: () => void
  onSuccessMessage: (msg: string) => void
}

export function ElectronicAgreementModal({
  item,
  onClose,
  onSuccessMessage,
}: ElectronicAgreementModalProps) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [agreed, setAgreed] = useState(false)
  const [rejectMode, setRejectMode] = useState(false)
  const [rejectReason, setRejectReason] = useState('')

  const statementText = `Saya (${user?.nama || item.nama} / NIP: ${user?.nip || item.nip}) telah membaca, memahami, dan menyetujui secara sadar tanpa paksaan atas rincian ${item.jenis} yang berlaku efektif mulai ${formatDateId(item.tglMulai)}.`

  const agreeMutation = useMutation({
    mutationFn: () => submitElectronicAgreement(item, user!, statementText),
    onSuccess: async (msg) => {
      await queryClient.invalidateQueries({ queryKey: ['approval-hub-list'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-pending-approvals'] })
      onSuccessMessage(msg)
      onClose()
    },
    onError: (err) =>
      alert(err instanceof Error ? err.message : 'Gagal menandatangani persetujuan elektronik'),
  })

  const rejectMutation = useMutation({
    mutationFn: () => rejectElectronicAgreement(item, user!, rejectReason),
    onSuccess: async (msg) => {
      await queryClient.invalidateQueries({ queryKey: ['approval-hub-list'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-pending-approvals'] })
      onSuccessMessage(msg)
      onClose()
    },
    onError: (err) =>
      alert(err instanceof Error ? err.message : 'Gagal mengirim penolakan persetujuan elektronik'),
  })

  const isBusy = agreeMutation.isPending || rejectMutation.isPending

  return (
    <div
      className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden text-xs flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
              <FileSignature className="h-5 w-5" />
            </div>
            <div>
              <h4 className="font-bold text-sm">Persetujuan Elektronik Pribadi</h4>
              <p className="text-[10px] text-emerald-300">
                Konfirmasi Resmi Karyawan Ybs — Tinjau Seluruh Poin Perubahan
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/70 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
          {/* Rincian Komparatif Seluruh Poin Perubahan Transaksi Karyawan */}
          <CareerTxDetailSummary item={item} />

          {!rejectMode ? (
            <>
              <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-2xl space-y-1.5">
                <span className="text-[10px] font-bold text-indigo-800 uppercase flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> Pernyataan Persetujuan Elektronik
                </span>
                <p className="text-[11px] text-indigo-950 leading-relaxed">{statementText}</p>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-slate-200 bg-white cursor-pointer hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-[11px] font-semibold text-slate-700 leading-snug">
                  Saya menyatakan setuju dan bersedia menandatangani dokumen transaksi ini secara
                  elektronik.
                </span>
              </label>
            </>
          ) : (
            <div className="p-3.5 bg-rose-50 border-2 border-rose-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                  <XCircle className="h-4 w-4 text-rose-600" />
                  Konfirmasi Tidak Setuju / Penolakan
                </span>
                <button
                  type="button"
                  onClick={() => setRejectMode(false)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Kembali
                </button>
              </div>
              <p className="text-[11px] text-rose-800">
                Silakan masukkan alasan mengapa Anda tidak menyetujui pengajuan transaksi ini:
              </p>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Contoh: Nominal tunjangan atau data alamat belum sesuai..."
                className="w-full bg-white border border-rose-300 rounded-xl p-2.5 text-xs text-slate-900 outline-none focus:border-rose-500"
              />
            </div>
          )}
        </div>

        <div className="p-3.5 border-t border-slate-200 bg-slate-50 pb-safe flex flex-wrap gap-2 shrink-0">
          {!rejectMode ? (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={onClose}
                className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setRejectMode(true)}
                className="flex-1 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <XCircle className="h-4 w-4" />
                <span>Tidak Setuju</span>
              </button>
              <button
                type="button"
                disabled={!agreed || isBusy}
                onClick={() => agreeMutation.mutate()}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {agreeMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>
                  {agreeMutation.isPending ? 'Memproses...' : 'Tanda Tangani & Setujui'}
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => setRejectMode(false)}
                className="w-1/3 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || isBusy}
                onClick={() => rejectMutation.mutate()}
                className="w-2/3 py-2.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {rejectMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                <span>
                  {rejectMutation.isPending ? 'Mengirim Penolakan...' : 'Kirim Penolakan (Tidak Setuju)'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
