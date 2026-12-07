import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Clock,
  FileSignature,
  IdCard,
  KeyRound,
  Loader2,
  Search,
  User,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { fetchOrgUnits } from '@/features/organization/services/organizationService'
import { CandidateModal } from '@/features/personalia/components/CandidateModal'
import { EmployeeDossierModal } from '@/features/personalia/components/EmployeeDossierModal'
import { EmployeeTransactionModal } from '@/features/personalia/components/EmployeeTransactionModal'
import { adminResetEmployeePassword } from '@/features/personalia/services/personaliaWriteService'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'

interface EmployeeDirectoryTabProps {
  employees: EmployeeDirectoryItem[]
  isLoading: boolean
}

export function EmployeeDirectoryTab({ employees, isLoading }: EmployeeDirectoryTabProps) {
  const queryClient = useQueryClient()
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })

  const [resettingNip, setResettingNip] = useState<string | null>(null)
  const resetPasswordMutation = useMutation({
    mutationFn: (emp: EmployeeDirectoryItem) => adminResetEmployeePassword(emp.nip),
    onMutate: (emp) => setResettingNip(emp.nip),
    onSuccess: async (_, emp) => {
      await queryClient.invalidateQueries({ queryKey: ['personalia-employees'] })
      alert(
        `Kata sandi untuk ${emp.name} (${emp.nip}) berhasil direset! Karyawan wajib membuat kata sandi baru saat login berikutnya.`,
      )
    },
    onError: (err) => {
      alert(`Gagal mereset sandi: ${err instanceof Error ? err.message : 'Terjadi kesalahan'}`)
    },
    onSettled: () => setResettingNip(null),
  })

  function handleResetPassword(emp: EmployeeDirectoryItem) {
    const ok = window.confirm(
      `KONFIRMASI RESET SANDI\n\nNIP: ${emp.nip}\nNama: ${emp.name}\n\nKata sandi karyawan ini akan diatur ulang ke kata sandi awal dan karyawan wajib membuat kata sandi baru saat masuk berikutnya.\n\nApakah Anda yakin ingin melanjutkan?`,
    )
    if (!ok) return
    resetPasswordMutation.mutate(emp)
  }

  const [search, setSearch] = useState('')
  const [filterUnit, setFilterUnit] = useState('ALL')
  const [filterStatusKerja, setFilterStatusKerja] = useState('ALL')
  const [filterActive, setFilterActive] = useState('ALL')
  const [selectedEmp, setSelectedEmp] = useState<EmployeeDirectoryItem | null>(null)
  const [candidateModalOpen, setCandidateModalOpen] = useState(false)
  const [txModalOpen, setTxModalOpen] = useState(false)

  const stats = useMemo(() => {
    const total = employees.length
    const active = employees.filter((e) => e.is_active).length
    const pkwtt = employees.filter((e) => e.status_kerja.toUpperCase() === 'PKWTT').length
    const pkwt = employees.filter((e) =>
      ['PKWT', 'PROBATION', 'MAGANG', 'KONTRAK'].includes(e.status_kerja.toUpperCase()),
    ).length
    return { total, active, pkwtt, pkwt }
  }, [employees])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return employees.filter((e) => {
      if (filterUnit !== 'ALL' && e.location_id !== filterUnit) return false
      if (
        filterStatusKerja !== 'ALL' &&
        e.status_kerja.toUpperCase() !== filterStatusKerja.toUpperCase()
      ) {
        return false
      }
      if (filterActive === 'ACTIVE' && !e.is_active) return false
      if (filterActive === 'INACTIVE' && e.is_active) return false
      if (!q) return true
      return (
        e.nip.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.jabatan.toLowerCase().includes(q) ||
        e.cabang.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q)
      )
    })
  }, [employees, search, filterUnit, filterStatusKerja, filterActive])

  return (
    <div className="space-y-4">
      {/* 4 KPI SUMMARY METRICS — identik screens/personalia.html */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Karyawan
            </span>
            <Users className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="text-lg font-black text-slate-900 mt-1">{stats.total}</div>
          <span className="text-[10px] text-slate-500 font-semibold">Seluruh karyawan terdaftar</span>
        </div>

        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
              Aktif
            </span>
            <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="text-lg font-black text-emerald-700 mt-1">{stats.active}</div>
          <span className="text-[10px] text-emerald-600 font-semibold">Dapat login &amp; bertugas</span>
        </div>

        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">
              PKWTT (Tetap)
            </span>
            <FileSignature className="h-3.5 w-3.5 text-indigo-500" />
          </div>
          <div className="text-lg font-black text-indigo-800 mt-1">{stats.pkwtt}</div>
          <span className="text-[10px] text-indigo-600 font-semibold">Karyawan permanen</span>
        </div>

        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">
              PKWT / Kontrak
            </span>
            <Clock className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <div className="text-lg font-black text-amber-800 mt-1">{stats.pkwt}</div>
          <span className="text-[10px] text-amber-600 font-semibold">Masa kontrak aktif</span>
        </div>
      </div>

      {/* TOOLBAR & FILTER PENCARIAN — identik screenshot v1 */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="relative flex-1">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIP, nama, jabatan, atau cabang..."
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-indigo-600 outline-none transition"
            />
          </div>
          <div className="flex items-center space-x-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setCandidateModalOpen(true)}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">+ Calon Karyawan</span>
              <span className="sm:hidden">+ Calon</span>
            </button>
            <button
              type="button"
              onClick={() => setTxModalOpen(true)}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow flex items-center space-x-1.5 transition cursor-pointer"
            >
              <Zap className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Transaksi Karyawan</span>
              <span className="sm:hidden">Transaksi</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
              Filter Cabang / Unit:
            </label>
            <select
              value={filterUnit}
              onChange={(e) => setFilterUnit(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="ALL">Semua Cabang / Unit</option>
              {units.map((u) => (
                <option key={u.id_unit} value={u.id_unit}>
                  {u.nama_unit}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
              Status Kerja:
            </label>
            <select
              value={filterStatusKerja}
              onChange={(e) => setFilterStatusKerja(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="ALL">Semua Status Kerja</option>
              <option value="PKWTT">PKWTT (Tetap)</option>
              <option value="PKWT">PKWT (Kontrak)</option>
              <option value="PROBATION">Probation</option>
              <option value="INTERNSHIP">Magang</option>
              <option value="RESIGN">Resign</option>
              <option value="PHK">PHK</option>
              <option value="PENSIUN">Pensiun</option>
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
              Status Login &amp; Aktif:
            </label>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 outline-none"
            >
              <option value="ALL">Semua Status Akun</option>
              <option value="ACTIVE">Hanya AKTIF</option>
              <option value="INACTIVE">Hanya NONAKTIF</option>
            </select>
          </div>
        </div>
      </div>

      {/* DAFTAR KARYAWAN — identik screenshot v1 */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat data master personalia...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Users className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Tidak ada data karyawan yang cocok.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((emp) => (
            <div
              key={emp.id}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs hover:border-indigo-300 transition flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      {emp.nip}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase ${
                        ['RESIGN', 'PHK', 'PENSIUN', 'NONAKTIF'].includes(
                          emp.status_kerja.toUpperCase(),
                        )
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : ['PKWT', 'MITRA LEPAS', 'PROBATION', 'MAGANG', 'CALON'].includes(
                                emp.status_kerja.toUpperCase(),
                              )
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                      }`}
                    >
                      {emp.status_kerja}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                        emp.is_active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {emp.is_active ? 'AKTIF' : 'NONAKTIF'}
                    </span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-extrabold text-slate-900 uppercase truncate mt-1">
                    {emp.name}
                  </h5>
                  <p className="text-[11px] text-slate-500 truncate">
                    <strong className="text-slate-700">{emp.jabatan}</strong> • Unit: {emp.cabang}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={resettingNip === emp.nip}
                  onClick={() => handleResetPassword(emp)}
                  title="Reset Password Karyawan"
                  className="w-9 h-9 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-500 border border-rose-100 flex items-center justify-center transition cursor-pointer"
                >
                  {resettingNip === emp.nip ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEmp(emp)}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <IdCard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Detail Personalia</span>
                  <span className="sm:hidden">Detail</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedEmp && (
        <EmployeeDossierModal
          employee={selectedEmp}
          allEmployees={employees}
          onClose={() => setSelectedEmp(null)}
        />
      )}

      {candidateModalOpen && (
        <CandidateModal onClose={() => setCandidateModalOpen(false)} />
      )}

      {txModalOpen && (
        <EmployeeTransactionModal
          employees={employees}
          onClose={() => setTxModalOpen(false)}
        />
      )}
    </div>
  )
}
