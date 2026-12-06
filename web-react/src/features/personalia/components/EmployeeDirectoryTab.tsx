import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Clock,
  FileSignature,
  Loader2,
  Pencil,
  Search,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import { fetchJobPositions, fetchOrgUnits } from '@/features/organization/services/organizationService'
import {
  fetchEmployeePersonalDetail,
  updateEmployeeAndDetails,
} from '@/features/personalia/services/personaliaService'
import type { EmployeeDirectoryItem, EmployeePersonalDetail } from '@/features/personalia/types'
import { formatDateId } from '@/lib/utils'

interface EmployeeDirectoryTabProps {
  employees: EmployeeDirectoryItem[]
  isLoading: boolean
}

export function EmployeeDirectoryTab({ employees, isLoading }: EmployeeDirectoryTabProps) {
  const queryClient = useQueryClient()

  const { data: positions = [] } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
  })
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })

  const [search, setSearch] = useState('')
  const [filterUnit, setFilterUnit] = useState('ALL')
  const [filterStatus, setFilterStatus] = useState('ALL')

  // Modal Detail & Edit Dossier
  const [selectedEmp, setSelectedEmp] = useState<EmployeeDirectoryItem | null>(null)
  const [editCore, setEditCore] = useState<{
    name: string
    email: string
    position_id: string | null
    location_id: string | null
    supervisor_id: string | null
    status_kerja: string
    tanggal_masuk: string | null
  } | null>(null)
  const [editPersonal, setEditPersonal] = useState<EmployeePersonalDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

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
      if (filterStatus === 'AKTIF' && !e.is_active) return false
      if (filterStatus === 'NONAKTIF' && e.is_active) return false
      if (
        filterStatus !== 'ALL' &&
        filterStatus !== 'AKTIF' &&
        filterStatus !== 'NONAKTIF' &&
        e.status_kerja.toUpperCase() !== filterStatus
      ) {
        return false
      }
      if (!q) return true
      return (
        e.nip.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.jabatan.toLowerCase().includes(q) ||
        e.cabang.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q)
      )
    })
  }, [employees, search, filterUnit, filterStatus])

  const supervisorOptions = useMemo<SearchableOption[]>(
    () =>
      employees
        .filter((e) => e.id !== selectedEmp?.id && e.is_active)
        .map((e) => ({
          value: e.id,
          label: `${e.name} (${e.nip})`,
          sublabel: `${e.jabatan} • ${e.cabang}`,
          searchText: `${e.name} ${e.nip} ${e.jabatan} ${e.cabang}`,
        })),
    [employees, selectedEmp?.id],
  )

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedEmp || !editCore || !editPersonal) return
      await updateEmployeeAndDetails({ id: selectedEmp.id, ...editCore }, editPersonal)
    },
    onSuccess: async () => {
      setSelectedEmp(null)
      await queryClient.invalidateQueries({ queryKey: ['personalia-employees'] })
      await queryClient.invalidateQueries({ queryKey: ['org-employee-holders'] })
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal menyimpan data karyawan'),
  })

  async function openDossier(emp: EmployeeDirectoryItem) {
    setSelectedEmp(emp)
    setEditCore({
      name: emp.name,
      email: emp.email === '-' ? '' : emp.email,
      position_id: emp.position_id,
      location_id: emp.location_id,
      supervisor_id: emp.supervisor_id,
      status_kerja: emp.status_kerja,
      tanggal_masuk: emp.tanggal_masuk,
    })
    setLoadingDetail(true)
    const detail = await fetchEmployeePersonalDetail(emp.id)
    setEditPersonal(detail)
    setLoadingDetail(false)
  }

  function handleSave(e: FormEvent) {
    e.preventDefault()
    saveMutation.mutate()
  }

  return (
    <div className="space-y-4">
      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              Total Karyawan
            </span>
            <Users className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="text-lg font-black text-slate-900 mt-1">{stats.total}</div>
          <span className="text-[10px] text-slate-500 font-semibold">Seluruh terdaftar</span>
        </div>

        <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">
              Aktif
            </span>
            <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
          </div>
          <div className="text-lg font-black text-emerald-700 mt-1">{stats.active}</div>
          <span className="text-[10px] text-emerald-600 font-semibold">Dapat login &amp; tugas</span>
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
          <span className="text-[10px] text-amber-600 font-semibold">Kontrak / Probation</span>
        </div>
      </div>

      {/* Toolbar Search & Filter */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIP, nama, jabatan, email, atau cabang..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-indigo-600"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterUnit}
            onChange={(e) => setFilterUnit(e.target.value)}
            className="flex-1 sm:flex-initial bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Semua Cabang</option>
            {units.map((u) => (
              <option key={u.id_unit} value={u.id_unit}>
                {u.nama_unit}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Semua Status</option>
            <option value="AKTIF">Aktif</option>
            <option value="PKWTT">PKWTT</option>
            <option value="PKWT">PKWT</option>
            <option value="PROBATION">Probation</option>
            <option value="NONAKTIF">Nonaktif</option>
          </select>
        </div>
      </div>

      {/* Daftar Buku Induk Karyawan */}
      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat data karyawan...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Users className="h-6 w-6 text-slate-300 mx-auto mb-1.5" />
          Tidak ada data karyawan yang cocok.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((emp) => (
            <div
              key={emp.id}
              onClick={() => void openDossier(emp)}
              className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs hover:border-indigo-300 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center shrink-0">
                  <User className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[11px] font-bold text-slate-900">
                      {emp.nip}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                        emp.is_active
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {emp.status_kerja}
                    </span>
                  </div>
                  <h5 className="text-xs sm:text-sm font-bold text-slate-800 truncate mt-0.5">
                    {emp.name}
                  </h5>
                  <p className="text-[10px] text-slate-500 truncate">
                    <strong>{emp.jabatan}</strong> • {emp.cabang}
                    {emp.tanggal_masuk ? ` • Bergabung ${formatDateId(emp.tanggal_masuk)}` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  void openDossier(emp)
                }}
                className="px-2.5 py-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Detail</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Modal Detail Dossier & Edit Karyawan */}
      {selectedEmp && editCore && (
        <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl max-h-[90dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-xs">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="min-w-0">
                <h4 className="font-bold text-sm truncate">{selectedEmp.name}</h4>
                <p className="text-[11px] text-emerald-300 font-mono">
                  NIP: {selectedEmp.nip} • {selectedEmp.jabatan}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmp(null)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {loadingDetail || !editPersonal ? (
              <div className="p-10 text-center text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
                Memuat detail personalia...
              </div>
            ) : (
              <form onSubmit={handleSave} className="p-4 overflow-y-auto space-y-4 flex-1">
                {/* Bagian 1: Data Kepegawaian */}
                <div className="space-y-2.5">
                  <h5 className="text-[11px] font-bold text-indigo-700 uppercase tracking-wider border-b border-slate-100 pb-1">
                    1. Data Kepegawaian &amp; Penempatan
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                      <input
                        type="text"
                        required
                        value={editCore.name}
                        onChange={(e) => setEditCore({ ...editCore, name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Email Kerja</label>
                      <input
                        type="email"
                        value={editCore.email}
                        onChange={(e) => setEditCore({ ...editCore, email: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Jabatan</label>
                      <select
                        value={editCore.position_id || ''}
                        onChange={(e) =>
                          setEditCore({ ...editCore, position_id: e.target.value || null })
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                      >
                        <option value="">-- Pilih Jabatan --</option>
                        {positions.map((p) => (
                          <option key={p.id_position} value={p.id_position}>
                            {p.nama_jabatan}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Cabang / Unit</label>
                      <select
                        value={editCore.location_id || ''}
                        onChange={(e) =>
                          setEditCore({ ...editCore, location_id: e.target.value || null })
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                      >
                        <option value="">-- Pilih Unit --</option>
                        {units.map((u) => (
                          <option key={u.id_unit} value={u.id_unit}>
                            {u.nama_unit}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Status Kerja</label>
                      <select
                        value={editCore.status_kerja}
                        onChange={(e) => setEditCore({ ...editCore, status_kerja: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                      >
                        <option value="PKWTT">PKWTT (Tetap)</option>
                        <option value="PKWT">PKWT (Kontrak)</option>
                        <option value="PROBATION">Probation</option>
                        <option value="MAGANG">Magang</option>
                        <option value="NONAKTIF">NONAKTIF</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Tanggal Masuk</label>
                      <input
                        type="date"
                        value={editCore.tanggal_masuk || ''}
                        onChange={(e) =>
                          setEditCore({ ...editCore, tanggal_masuk: e.target.value || null })
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Atasan Langsung (PIC Approval)
                    </label>
                    <SearchableSelect
                      options={supervisorOptions}
                      value={editCore.supervisor_id || ''}
                      onChange={(val) => setEditCore({ ...editCore, supervisor_id: val || null })}
                      placeholder="Pilih atasan langsung..."
                      searchPlaceholder="Cari nama atau NIP atasan..."
                    />
                  </div>
                </div>

                {/* Bagian 2: Data Pribadi Sipil */}
                <div className="space-y-2.5">
                  <h5 className="text-[11px] font-bold text-teal-700 uppercase tracking-wider border-b border-slate-100 pb-1">
                    2. Data Pribadi Sipil
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">NIK KTP</label>
                      <input
                        type="text"
                        value={editPersonal.ktp_number}
                        onChange={(e) =>
                          setEditPersonal({ ...editPersonal, ktp_number: e.target.value })
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">No. HP / WA</label>
                      <input
                        type="text"
                        value={editPersonal.phone}
                        onChange={(e) => setEditPersonal({ ...editPersonal, phone: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Tempat Lahir</label>
                      <input
                        type="text"
                        value={editPersonal.pob}
                        onChange={(e) => setEditPersonal({ ...editPersonal, pob: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Tanggal Lahir</label>
                      <input
                        type="date"
                        value={editPersonal.dob}
                        onChange={(e) => setEditPersonal({ ...editPersonal, dob: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                      <select
                        value={editPersonal.gender}
                        onChange={(e) => setEditPersonal({ ...editPersonal, gender: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      >
                        <option value="">-- Pilih --</option>
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Status Pernikahan</label>
                      <select
                        value={editPersonal.marital_status}
                        onChange={(e) =>
                          setEditPersonal({ ...editPersonal, marital_status: e.target.value })
                        }
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                      >
                        <option value="">-- Pilih --</option>
                        <option value="Lajang">Lajang</option>
                        <option value="Menikah">Menikah</option>
                        <option value="Cerai">Cerai</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Alamat Domisili</label>
                    <textarea
                      rows={2}
                      value={editPersonal.address_domicile}
                      onChange={(e) =>
                        setEditPersonal({ ...editPersonal, address_domicile: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-3 border-t border-slate-200 pb-safe">
                  <button
                    type="button"
                    onClick={() => setSelectedEmp(null)}
                    className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={saveMutation.isPending}
                    className="w-2/3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow cursor-pointer"
                  >
                    {saveMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
