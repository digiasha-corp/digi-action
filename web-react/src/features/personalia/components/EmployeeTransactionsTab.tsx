import { useQuery } from '@tanstack/react-query'
import {
  Check,
  Clock,
  FileText,
  GitBranch,
  Loader2,
  RefreshCw,
  Search,
  X,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { fetchEmployeeTransactions } from '@/features/personalia/services/personaliaService'
import type { EmployeeDirectoryItem, EmployeeTransactionItem } from '@/features/personalia/types'
import { CareerTxDetailSummary } from '@/features/persetujuan/components/CareerTxDetailSummary'
import type { ApprovalItem } from '@/features/persetujuan/types'
import { formatDateId } from '@/lib/utils'

interface EmployeeTransactionsTabProps {
  employees: EmployeeDirectoryItem[]
}

interface StagingRow {
  id: string
  stage_order: number
  approver_nip: string | null
  approver_role?: string | null
  status: string | null
  notes?: string | null
  approved_at?: string | null
}

function getEodBadge(tx: EmployeeTransactionItem) {
  const s = tx.status.toUpperCase()
  if (s === 'APPROVED' && tx.is_applied) {
    return {
      label: '✓ Applied',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    }
  }
  if (s === 'APPROVED') {
    return {
      label: 'Pending EOD',
      cls: 'bg-sky-50 text-sky-700 border-sky-200',
    }
  }
  if (s === 'PENDING_AGREEMENT') {
    return {
      label: 'Ttd Pribadi',
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
    }
  }
  if (s === 'REJECTED') {
    return {
      label: 'Ditolak',
      cls: 'bg-rose-50 text-rose-700 border-rose-200',
    }
  }
  return {
    label: 'In Review',
    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  }
}

export function EmployeeTransactionsTab({ employees }: EmployeeTransactionsTabProps) {
  const {
    data: transactions = [],
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ['personalia-transactions', employees.length],
    queryFn: () => fetchEmployeeTransactions(employees),
  })

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [reviewTx, setReviewTx] = useState<EmployeeTransactionItem | null>(null)

  const empNameByNip = useMemo(
    () => new Map(employees.map((e) => [e.nip, e.name])),
    [employees],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((tx) => {
      const s = tx.status.toUpperCase()
      if (statusFilter === 'APPLIED' && !(s === 'APPROVED' && tx.is_applied)) return false
      if (statusFilter === 'APPROVED' && s !== 'APPROVED') return false
      if (statusFilter === 'PENDING_AGREEMENT' && s !== 'PENDING_AGREEMENT') return false
      if (statusFilter === 'IN_REVIEW' && !['IN_REVIEW', 'PENDING_APPROVAL', 'PENDING'].includes(s))
        return false
      if (statusFilter === 'REJECTED' && s !== 'REJECTED') return false
      if (!q) return true
      return (
        tx.employee_name.toLowerCase().includes(q) ||
        tx.nip.toLowerCase().includes(q) ||
        tx.transaction_types.join(' ').toLowerCase().includes(q)
      )
    })
  }, [transactions, search, statusFilter])

  function toApprovalAdapter(tx: EmployeeTransactionItem): ApprovalItem {
    return {
      id: `TX-${tx.id}`,
      isCareerTx: true,
      txId: tx.id,
      employeeId: tx.employee_id,
      nip: tx.nip,
      nama: tx.employee_name,
      cabang: tx.cabang,
      jenis: tx.transaction_types.join(', ') || 'Transaksi Kepegawaian',
      tglMulai: tx.effective_date,
      tglSelesai: tx.effective_date,
      catatan: '',
      selfieUrl: '',
      picApprovalNip: '-',
      picApprovalNama: '-',
      statusApproval: tx.status === 'APPROVED' ? 'APPROVED' : tx.status === 'REJECTED' ? 'REJECTED' : 'PENDING',
      timestamp: tx.created_at,
      isForMeAsApprover: false,
      isMyOwn: false,
      needsPersonalAgreement: false,
      rawTx: tx.rawTx,
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Header Card — identik screenshot v1 */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
            <GitBranch className="h-4 w-4" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900 text-xs sm:text-sm">Semua Riwayat Transaksi</h4>
            <p className="text-[10px] sm:text-[11px] text-slate-400">
              Pantau seluruh pengajuan, approval, dan eksekusi.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          title="Muat Ulang"
          className="w-8 h-8 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 flex items-center justify-center transition cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Toolbar Search + Filter Status */}
      <div className="p-3.5 border-b border-slate-100 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama karyawan..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-indigo-500 outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 outline-none"
        >
          <option value="ALL">Semua Status</option>
          <option value="APPLIED">✓ Applied</option>
          <option value="APPROVED">Approved</option>
          <option value="PENDING_AGREEMENT">Ttd Pribadi</option>
          <option value="IN_REVIEW">In Review</option>
          <option value="REJECTED">Ditolak</option>
        </select>
      </div>

      {/* Tabel 5 Kolom — identik screenshot v1 */}
      {isLoading ? (
        <div className="p-10 text-center text-xs text-slate-400">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat riwayat transaksi...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          Belum ada riwayat transaksi yang sesuai filter.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-4">Tanggal &amp; Jenis</th>
                <th className="py-2.5 px-4">Karyawan</th>
                <th className="py-2.5 px-4">Tgl Berlaku</th>
                <th className="py-2.5 px-4">Status EOD</th>
                <th className="py-2.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.map((tx) => {
                const badge = getEodBadge(tx)
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3 px-4 align-middle">
                      <div className="font-bold text-slate-800">
                        {formatDateId(tx.created_at.slice(0, 10))}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {tx.transaction_types.join(', ') || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-middle">
                      <div className="font-bold text-slate-900 uppercase">{tx.employee_name}</div>
                      <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                        NIP: {tx.nip}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-middle text-slate-700 font-medium whitespace-nowrap">
                      {formatDateId(tx.effective_date)}
                    </td>
                    <td className="py-3 px-4 align-middle">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 align-middle text-right">
                      <button
                        type="button"
                        onClick={() => setReviewTx(tx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-indigo-600 hover:bg-indigo-50 font-bold text-[11px] transition cursor-pointer"
                      >
                        <Search className="h-3 w-3" />
                        <span>Review</span>
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL DETAIL PENGAJUAN TRANSAKSI KEPEGAWAIAN — identik screenshot 3 v1 */}
      {reviewTx && (
        <div
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-3"
          onClick={() => setReviewTx(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/25 text-indigo-200 flex items-center justify-center">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs sm:text-sm">
                    Detail Pengajuan Transaksi Kepegawaian
                  </h4>
                  <p className="text-[10px] text-slate-300">
                    {reviewTx.transaction_types.join(', ')} • Efektif: {reviewTx.effective_date || '-'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReviewTx(null)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body Modal */}
            <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3 text-xs">
              {/* Kartu Header Karyawan */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-slate-900 uppercase">
                      {reviewTx.employee_name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                        reviewTx.status === 'APPROVED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : reviewTx.status === 'REJECTED'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {reviewTx.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    NIP: {reviewTx.nip} • {reviewTx.jabatan} • {reviewTx.cabang}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-400 block">Tgl Pengajuan:</span>
                  <strong className="text-[11px] text-slate-700 font-mono">
                    {reviewTx.created_at.slice(0, 10) || '-'}
                  </strong>
                </div>
              </div>

              {/* Rincian Komparatif Lengkap */}
              <CareerTxDetailSummary item={toApprovalAdapter(reviewTx)} />

              {/* Jejak Rantai Persetujuan (Staging Approvals) */}
              {Array.isArray(reviewTx.rawTx.hr_transaction_staging_approvals) &&
                (reviewTx.rawTx.hr_transaction_staging_approvals as StagingRow[]).length > 0 && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
                    <span className="text-[11px] font-bold text-slate-800 block border-b border-slate-200 pb-1">
                      Rantai Persetujuan (Staging Approval)
                    </span>
                    <div className="space-y-1.5">
                      {[...(reviewTx.rawTx.hr_transaction_staging_approvals as StagingRow[])]
                        .sort((a, b) => a.stage_order - b.stage_order)
                        .map((st) => {
                          const stUpper = String(st.status || 'WAITING').toUpperCase()
                          const approverName = st.approver_nip
                            ? empNameByNip.get(st.approver_nip) || st.approver_nip
                            : '-'
                          return (
                            <div
                              key={st.id}
                              className="p-2 bg-white border border-slate-200 rounded-xl flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                                  {st.stage_order}
                                </span>
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-800 block truncate">
                                    {approverName}{' '}
                                    {st.approver_nip && (
                                      <span className="font-mono text-slate-400 font-normal">
                                        ({st.approver_nip})
                                      </span>
                                    )}
                                  </span>
                                  {st.notes && (
                                    <span className="text-[10px] italic text-slate-500 block">
                                      Catatan: {st.notes}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border shrink-0 ${
                                  stUpper === 'APPROVED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : stUpper === 'REJECTED'
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {stUpper === 'APPROVED' ? (
                                  <Check className="h-2.5 w-2.5" />
                                ) : stUpper === 'REJECTED' ? (
                                  <XCircle className="h-2.5 w-2.5" />
                                ) : (
                                  <Clock className="h-2.5 w-2.5" />
                                )}
                                {stUpper}
                              </span>
                            </div>
                          )
                        })}
                    </div>
                  </div>
                )}
            </div>

            {/* Footer Modal */}
            <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex justify-start shrink-0">
              <button
                type="button"
                onClick={() => setReviewTx(null)}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
