import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Ban,
  Camera,
  Check,
  CheckCircle2,
  FileSignature,
  Loader2,
  Stamp,
  User,
  X,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { CareerTxDetailSummary } from '@/features/persetujuan/components/CareerTxDetailSummary'
import { ElectronicAgreementModal } from '@/features/persetujuan/components/ElectronicAgreementModal'
import {
  cancelOwnIzin,
  fetchAllApprovals,
  processCareerTxStageApproval,
  processIzinApproval,
} from '@/features/persetujuan/services/persetujuanService'
import type {
  ApprovalItem,
  ApprovalScope,
  ApprovalStatusFilter,
} from '@/features/persetujuan/types'
import { formatDateId } from '@/lib/utils'

const FILTER_BUTTONS: { id: ApprovalStatusFilter; label: string }[] = [
  { id: 'PENDING', label: 'Menunggu Respon' },
  { id: 'ALL', label: 'Semua Riwayat' },
  { id: 'APPROVED', label: 'Disetujui' },
  { id: 'REJECTED', label: 'Ditolak' },
  { id: 'CANCELLED', label: 'Dibatalkan' },
]

export function PersetujuanPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['approval-hub-list', user?.nip, user?.id],
    queryFn: () => fetchAllApprovals(user!),
    enabled: Boolean(user),
  })

  const [scope, setScope] = useState<ApprovalScope>('INBOX')
  const [statusFilter, setStatusFilter] = useState<ApprovalStatusFilter>('PENDING')
  const [toastMsg, setToastMsg] = useState<string | null>(null)

  // Modal Approve / Reject
  const [actionModal, setActionModal] = useState<{
    item: ApprovalItem
    decision: 'APPROVED' | 'REJECTED'
  } | null>(null)
  const [approverNotes, setApproverNotes] = useState('')

  // Modal Cancel Own Izin
  const [cancelModalItem, setCancelModalItem] = useState<ApprovalItem | null>(null)

  // Modal Electronic Agreement (Persetujuan Pribadi)
  const [agreementItem, setAgreementItem] = useState<ApprovalItem | null>(null)

  // Modal Preview Foto
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null)

  const inboxItems = useMemo(() => items.filter((i) => i.isForMeAsApprover), [items])
  const myItems = useMemo(() => items.filter((i) => i.isMyOwn), [items])

  const inboxPendingCount = useMemo(
    () => inboxItems.filter((i) => i.statusApproval === 'PENDING').length,
    [inboxItems],
  )
  const myPendingCount = useMemo(
    () => myItems.filter((i) => i.statusApproval === 'PENDING').length,
    [myItems],
  )

  const scopedItems = scope === 'INBOX' ? inboxItems : myItems
  const pendingInScope = useMemo(
    () => scopedItems.filter((i) => i.statusApproval === 'PENDING').length,
    [scopedItems],
  )

  const filteredItems = useMemo(() => {
    if (statusFilter === 'ALL') return scopedItems
    return scopedItems.filter((i) => i.statusApproval === statusFilter)
  }, [scopedItems, statusFilter])

  const approveMutation = useMutation({
    mutationFn: async () => {
      if (!actionModal) return
      const { item, decision } = actionModal
      if (item.isCareerTx && item.txId) {
        await processCareerTxStageApproval(
          item.txId,
          item.stageId,
          item.currentStageOrder || 1,
          decision,
          approverNotes,
        )
      } else {
        await processIzinApproval(item.id, decision, approverNotes)
      }
    },
    onSuccess: async () => {
      const verb = actionModal?.decision === 'APPROVED' ? 'disetujui' : 'ditolak'
      setActionModal(null)
      setApproverNotes('')
      setToastMsg(`Pengajuan berhasil ${verb}!`)
      await queryClient.invalidateQueries({ queryKey: ['approval-hub-list'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-pending-approvals'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal memproses persetujuan'),
  })

  const cancelMutation = useMutation({
    mutationFn: (izinId: string) => cancelOwnIzin(izinId),
    onSuccess: async () => {
      setCancelModalItem(null)
      setToastMsg('Pengajuan izin berhasil dibatalkan.')
      await queryClient.invalidateQueries({ queryKey: ['approval-hub-list'] })
      await queryClient.invalidateQueries({ queryKey: ['dashboard-pending-approvals'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal membatalkan pengajuan'),
  })

  const statusBadge = (item: ApprovalItem) => {
    if (item.needsPersonalAgreement) {
      return 'bg-amber-100 text-amber-800 border-amber-300'
    }
    if (item.statusApproval === 'APPROVED') return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    if (item.statusApproval === 'REJECTED') return 'bg-rose-100 text-rose-800 border-rose-200'
    if (item.statusApproval === 'CANCELLED') return 'bg-slate-100 text-slate-500 border-slate-200'
    return 'bg-amber-50 text-amber-700 border-amber-200'
  }

  return (
    <div className="space-y-4">
      {/* Header Banner — identik screens/persetujuan.html */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-4 shadow-sm flex items-center justify-between">
        <div className="min-w-0">
          <span className="text-[10px] uppercase font-bold text-indigo-300 block">Approval Hub</span>
          <h3 className="text-sm font-bold">Pusat Persetujuan Pengajuan</h3>
          <p className="text-[11px] text-slate-300 mt-0.5 truncate">
            {user?.nama || '-'} ({user?.nip || '-'}) • {user?.jabatan || '-'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-indigo-300 shrink-0">
          <Stamp className="h-5 w-5" />
        </div>
      </div>

      {toastMsg && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            {toastMsg}
          </span>
          <button type="button" onClick={() => setToastMsg(null)} className="cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Tab Scope Navigation: Perlu Persetujuan Tim vs Pengajuan Saya */}
      <div className="flex bg-slate-200/80 rounded-2xl p-1 gap-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => setScope('INBOX')}
          className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer ${
            scope === 'INBOX'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Stamp className="h-3.5 w-3.5" />
          <span>Perlu Persetujuan Tim</span>
          <span
            className={`ml-1 text-[9px] px-1.5 py-0.5 rounded-full font-extrabold ${
              scope === 'INBOX' ? 'bg-white/20 text-white' : 'bg-slate-300 text-slate-700'
            }`}
          >
            {inboxPendingCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setScope('MY')}
          className={`flex-1 py-2.5 px-3 rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer ${
            scope === 'MY'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span>Pengajuan Saya</span>
          <span
            className={`ml-1 text-[9px] px-1.5 py-0.5 rounded-full font-extrabold ${
              scope === 'MY'
                ? 'bg-white/20 text-white'
                : myPendingCount > 0
                  ? 'bg-amber-500 text-white'
                  : 'bg-slate-300 text-slate-700'
            }`}
          >
            {myPendingCount}
          </span>
        </button>
      </div>

      {/* Filter Status Pills */}
      <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 text-xs">
        {FILTER_BUTTONS.map((btn) => {
          const active = statusFilter === btn.id
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setStatusFilter(btn.id)}
              className={`px-3 py-1.5 rounded-xl font-bold shrink-0 transition cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {btn.id === 'PENDING' ? `${btn.label} (${pendingInScope})` : btn.label}
            </button>
          )
        })}
      </div>

      {/* Daftar Pengajuan */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-slate-700 mx-auto mb-1.5" />
          Memuat daftar permohonan persetujuan...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Stamp className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Tidak ada permohonan pada kategori ini.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <div
              key={`${item.id}-${scope}`}
              className={`bg-white rounded-2xl border p-4 shadow-xs space-y-2.5 ${
                item.needsPersonalAgreement ? 'border-amber-400 ring-1 ring-amber-200' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase ${
                        item.isCareerTx
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          : 'bg-teal-50 text-teal-700 border-teal-200'
                      }`}
                    >
                      {item.jenis}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase ${statusBadge(item)}`}
                    >
                      {item.needsPersonalAgreement
                        ? 'MENUNGGU TTD PRIBADI'
                        : item.statusApproval}
                    </span>
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-slate-900 mt-1">
                    {item.nama}{' '}
                    <span className="font-mono text-[10px] text-slate-400 font-normal">
                      ({item.nip})
                    </span>
                  </h4>
                  <p className="text-[10px] text-slate-500">
                    {item.cabang} • Periode:{' '}
                    <strong>
                      {formatDateId(item.tglMulai)}
                      {item.tglSelesai && item.tglSelesai !== item.tglMulai
                        ? ` s/d ${formatDateId(item.tglSelesai)}`
                        : ''}
                    </strong>
                  </p>
                </div>

                {item.selfieUrl && (
                  <button
                    type="button"
                    onClick={() => setPreviewPhotoUrl(item.selfieUrl)}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Foto</span>
                  </button>
                )}
              </div>

              {item.isCareerTx && item.rawTx ? (
                <CareerTxDetailSummary item={item} />
              ) : (
                <div className="p-2.5 bg-slate-50 border border-slate-200/70 rounded-xl text-xs text-slate-700">
                  {item.catatan}
                </div>
              )}

              {/* Action Buttons */}
              {scope === 'INBOX' && item.statusApproval === 'PENDING' && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setApproverNotes('')
                      setActionModal({ item, decision: 'REJECTED' })
                    }}
                    className="flex-1 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Tolak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setApproverNotes('')
                      setActionModal({ item, decision: 'APPROVED' })
                    }}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Setujui</span>
                  </button>
                </div>
              )}

              {scope === 'MY' && item.needsPersonalAgreement && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setAgreementItem(item)}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-extrabold shadow flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <FileSignature className="h-4 w-4" />
                    <span>Tinjau &amp; Setujui Secara Elektronik</span>
                  </button>
                </div>
              )}

              {scope === 'MY' && !item.isCareerTx && item.statusApproval === 'PENDING' && (
                <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                  <span>
                    Menunggu: <strong className="text-indigo-700">{item.picApprovalNama}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCancelModalItem(item)}
                    className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Ban className="h-3 w-3" />
                    <span>Batalkan</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Konfirmasi Approve / Reject */}
      {actionModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl p-5 space-y-4 text-xs max-h-[90dvh] flex flex-col">
            <div className="text-center shrink-0">
              <div
                className={`w-12 h-12 rounded-2xl mx-auto mb-2 flex items-center justify-center ${
                  actionModal.decision === 'APPROVED'
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-rose-50 text-rose-600'
                }`}
              >
                {actionModal.decision === 'APPROVED' ? (
                  <Check className="h-6 w-6" />
                ) : (
                  <XCircle className="h-6 w-6" />
                )}
              </div>
              <h4 className="font-bold text-sm text-slate-900">
                {actionModal.decision === 'APPROVED'
                  ? 'Konfirmasi Persetujuan'
                  : 'Konfirmasi Penolakan'}
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pengajuan oleh {actionModal.item.nama}
              </p>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3">
              {actionModal.item.isCareerTx && actionModal.item.rawTx ? (
                <CareerTxDetailSummary item={actionModal.item} />
              ) : (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Jenis:</span>
                    <span className="font-bold text-slate-800">{actionModal.item.jenis}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Periode:</span>
                    <span className="font-semibold text-slate-700">
                      {formatDateId(actionModal.item.tglMulai)}
                    </span>
                  </div>
                  <div className="pt-1">
                    <span className="text-slate-400 block">Alasan / Rincian:</span>
                    <div className="mt-0.5 p-2 bg-white rounded-lg border border-slate-200 text-[11px] max-h-28 overflow-y-auto">
                      {actionModal.item.catatan}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {actionModal.decision === 'REJECTED'
                    ? 'Alasan Penolakan:'
                    : 'Catatan Tambahan Approver (Opsional):'}
                </label>
                <input
                  type="text"
                  value={approverNotes}
                  onChange={(e) => setApproverNotes(e.target.value)}
                  placeholder="Contoh: Disetujui..."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>

            <div className="flex space-x-2 shrink-0">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="w-1/3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold rounded-xl cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={approveMutation.isPending}
                onClick={() => approveMutation.mutate()}
                className={`w-2/3 py-2.5 text-white font-bold rounded-xl shadow-md cursor-pointer ${
                  actionModal.decision === 'APPROVED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {approveMutation.isPending ? 'Memproses...' : 'Konfirmasi'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Batalkan Pengajuan Izin */}
      {cancelModalItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-3xl shadow-2xl p-5 space-y-4 text-xs">
            <div className="text-center">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-2">
                <Ban className="h-6 w-6" />
              </div>
              <h4 className="font-bold text-sm text-slate-900">Batalkan Pengajuan Izin?</h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pengajuan yang dibatalkan tidak akan diproses lagi oleh atasan.
              </p>
            </div>
            <div className="flex space-x-2">
              <button
                type="button"
                onClick={() => setCancelModalItem(null)}
                className="w-1/3 py-2.5 bg-slate-100 text-slate-600 font-bold rounded-xl cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() => cancelMutation.mutate(cancelModalItem.id)}
                className="w-2/3 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow cursor-pointer"
              >
                {cancelMutation.isPending ? 'Membatalkan...' : 'Ya, Batalkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Persetujuan Elektronik Pribadi */}
      {agreementItem && (
        <ElectronicAgreementModal
          item={agreementItem}
          onClose={() => setAgreementItem(null)}
          onSuccessMessage={(msg) => setToastMsg(msg)}
        />
      )}

      {/* Modal Preview Foto Selfie */}
      {previewPhotoUrl && (
        <div
          className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div
            className="bg-white rounded-3xl overflow-hidden max-w-sm w-full shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-3 bg-slate-900 text-white flex justify-between items-center text-xs font-bold">
              <span>Foto Selfie Lampiran</span>
              <button
                type="button"
                onClick={() => setPreviewPhotoUrl(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-900 flex items-center justify-center">
              <img
                src={previewPhotoUrl}
                alt="Lampiran Foto"
                className="max-h-80 w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
