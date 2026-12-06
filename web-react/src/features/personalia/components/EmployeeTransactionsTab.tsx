import { useQuery } from '@tanstack/react-query'
import { History, Loader2, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { fetchEmployeeTransactions } from '@/features/personalia/services/personaliaService'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'
import { formatDateId } from '@/lib/utils'

interface EmployeeTransactionsTabProps {
  employees: EmployeeDirectoryItem[]
}

export function EmployeeTransactionsTab({ employees }: EmployeeTransactionsTabProps) {
  const { data: transactions = [], isLoading } = useQuery({
    queryKey: ['personalia-transactions', employees.length],
    queryFn: () => fetchEmployeeTransactions(employees),
  })

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return transactions.filter((t) => {
      if (statusFilter !== 'ALL' && t.status.toUpperCase() !== statusFilter) return false
      if (!q) return true
      return (
        t.employee_name.toLowerCase().includes(q) ||
        t.nip.toLowerCase().includes(q) ||
        t.transaction_types.join(' ').toLowerCase().includes(q)
      )
    })
  }, [transactions, search, statusFilter])

  const statusBadge = (status: string) => {
    const s = status.toUpperCase()
    if (s === 'APPLIED' || s === 'APPROVED') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200'
    }
    if (s === 'REJECTED') {
      return 'bg-rose-50 text-rose-700 border-rose-200'
    }
    return 'bg-amber-50 text-amber-800 border-amber-200'
  }

  return (
    <div className="space-y-3">
      <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama karyawan, NIP, atau jenis transaksi..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold outline-none focus:bg-white focus:border-amber-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="ALL">Semua Status</option>
          <option value="APPLIED">APPLIED</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
          <option value="PENDING_AGREEMENT">PENDING AGREEMENT</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-amber-500 mx-auto mb-1.5" />
          Memuat riwayat transaksi kepegawaian...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <History className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Belum ada riwayat transaksi yang cocok.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((tx) => (
            <div
              key={tx.id}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono text-[10px] font-bold text-slate-600">{tx.nip}</span>
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase ${statusBadge(tx.status)}`}
                  >
                    {tx.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <h5 className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 truncate">
                  {tx.employee_name}
                </h5>
                <div className="flex flex-wrap gap-1 mt-1">
                  {tx.transaction_types.map((tp) => (
                    <span
                      key={tp}
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700"
                    >
                      {tp}
                    </span>
                  ))}
                </div>
              </div>
              <div className="text-left sm:text-right text-[10px] text-slate-500 shrink-0">
                <p>
                  Efektif: <strong className="text-slate-800">{formatDateId(tx.effective_date)}</strong>
                </p>
                <p className="mt-0.5">Oleh: {tx.created_by_nip}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
