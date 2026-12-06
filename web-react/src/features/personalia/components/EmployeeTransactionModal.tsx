import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Send, Trash2, UserCheck, X, Zap } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import {
  fetchJobPositions,
  fetchOrgUnits,
  fetchOrgWorkLocations,
} from '@/features/organization/services/organizationService'
import { submitEmployeeTransaction } from '@/features/personalia/services/personaliaWriteService'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'

interface EmployeeTransactionModalProps {
  employees: EmployeeDirectoryItem[]
  onClose: () => void
}

const TX_OPTIONS: { code: string; label: string; value: string; danger?: boolean; full?: boolean }[] = [
  { code: 'a', label: 'a. Penerimaan Karyawan', value: 'Penerimaan Karyawan' },
  { code: 'b', label: 'b. Pengangkatan Tetap (PKWTT)', value: 'Tetap (PKWTT)' },
  { code: 'c', label: 'c. Pengangkatan Kontrak (PKWT)', value: 'Pengangkatan Kontrak' },
  { code: 'd', label: 'd. Perpanjang Kontrak', value: 'Perpanjang Kontrak' },
  { code: 'e', label: 'e. Rotasi Jabatan', value: 'Rotasi' },
  { code: 'f', label: 'f. Promosi Jabatan', value: 'Promosi' },
  { code: 'g', label: 'g. Demosi Jabatan', value: 'Demosi' },
  { code: 'h', label: 'h. Mutasi Lokasi/Unit', value: 'Mutasi' },
  { code: 'i', label: 'i. Penyesuaian Benefit', value: 'Penyesuaian Benefit' },
  { code: 'j', label: 'j. Pengunduran Diri (Resign)', value: 'Resign', danger: true },
  { code: 'k', label: 'k. PHK (Pemutusan Kerja)', value: 'PHK', danger: true },
  { code: 'l', label: 'l. Pensiun', value: 'Pensiun', danger: true },
  {
    code: 'm',
    label: 'm. Pembaruan Data Pribadi (Biodata Sipil & Kontak)',
    value: 'Pembaruan Data Pribadi',
    full: true,
  },
]

export function EmployeeTransactionModal({ employees, onClose }: EmployeeTransactionModalProps) {
  const { user } = useAuth()
  const queryClient = useQueryClient()

  const { data: positions = [] } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
  })
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
  })
  const { data: workLocs = [] } = useQuery({
    queryKey: ['org-work-locations'],
    queryFn: fetchOrgWorkLocations,
  })

  const todayStr = new Date().toISOString().slice(0, 10)
  const [selectedEmpId, setSelectedEmpId] = useState('')
  const [effectiveDate, setEffectiveDate] = useState(todayStr)
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])

  // Subform Penerimaan / Kontrak
  const [workLocId, setWorkLocId] = useState('')
  const [unitId, setUnitId] = useState('')
  const [positionId, setPositionId] = useState('')
  const [joinDate, setJoinDate] = useState(todayStr)
  const [empStatus, setEmpStatus] = useState('PKWT')
  const [contractNo, setContractNo] = useState('')
  const [contractStart, setContractStart] = useState(todayStr)
  const [contractEnd, setContractEnd] = useState('')

  // Subform Pergerakan Posisi
  const [newPosId, setNewPosId] = useState('')
  const [newUnitId, setNewUnitId] = useState('')
  const [newLocId, setNewLocId] = useState('')

  // Subform Benefit
  const [basicSalary, setBasicSalary] = useState(0)
  const [allowJabatan, setAllowJabatan] = useState(0)
  const [allowTransport, setAllowTransport] = useState(0)
  const [allowKomunikasi, setAllowKomunikasi] = useState(0)
  const [allowTempatTinggal, setAllowTempatTinggal] = useState(0)

  // Subform Exit & Notes
  const [exitReason, setExitReason] = useState('')
  const [notes, setNotes] = useState('')

  // Staging Approvals
  const [approvers, setApprovers] = useState<string[]>([''])

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) ?? null,
    [employees, selectedEmpId],
  )

  const employeeOptions = useMemo<SearchableOption[]>(
    () =>
      employees.map((emp) => {
        const isCalon = emp.status_kerja === 'CALON' || emp.nip.startsWith('CAND-')
        return {
          value: emp.id,
          label: `${isCalon ? '[CALON]' : `[${emp.nip}]`} ${emp.name}`,
          sublabel: isCalon ? 'Calon Karyawan' : `${emp.jabatan} • ${emp.cabang}`,
          searchText: `${emp.nip} ${emp.name} ${emp.jabatan} ${emp.cabang} ${emp.status_kerja}`,
        }
      }),
    [employees],
  )

  const approverOptions = useMemo<SearchableOption[]>(
    () =>
      employees
        .filter((e) => e.is_active && e.status_kerja !== 'CALON')
        .map((e) => ({
          value: e.nip,
          label: `${e.name} (${e.nip})`,
          sublabel: `${e.jabatan} • ${e.cabang}`,
          searchText: `${e.name} ${e.nip} ${e.jabatan} ${e.cabang}`,
        })),
    [employees],
  )

  const isPenerimaan = selectedTypes.includes('Penerimaan Karyawan')
  const hasContract =
    isPenerimaan ||
    selectedTypes.includes('Tetap (PKWTT)') ||
    selectedTypes.includes('Pengangkatan Kontrak') ||
    selectedTypes.includes('Perpanjang Kontrak')
  const hasPositionMove =
    selectedTypes.includes('Rotasi') ||
    selectedTypes.includes('Promosi') ||
    selectedTypes.includes('Demosi') ||
    selectedTypes.includes('Mutasi')
  const hasBenefit = selectedTypes.includes('Penyesuaian Benefit')
  const hasExit =
    selectedTypes.includes('Resign') ||
    selectedTypes.includes('PHK') ||
    selectedTypes.includes('Pensiun')

  function toggleType(val: string) {
    setSelectedTypes((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val],
    )
  }

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!selectedEmp) throw new Error('Silakan pilih karyawan atau calon pegawai terlebih dahulu!')
      return submitEmployeeTransaction({
        employee: selectedEmp,
        createdByNip: user?.nip ?? null,
        effectiveDate,
        selectedTypes,
        workLocationId: workLocId || null,
        unitId: unitId || null,
        positionId: positionId || null,
        joinDate: joinDate || null,
        employmentStatus: empStatus,
        contractNo,
        contractStartDate: contractStart || null,
        contractEndDate: contractEnd || null,
        newPositionId: newPosId || null,
        newUnitId: newUnitId || null,
        newLocationId: newLocId || null,
        newBasicSalary: basicSalary,
        newAllowanceJabatan: allowJabatan,
        newAllowanceTransport: allowTransport,
        newAllowanceKomunikasi: allowKomunikasi,
        newAllowanceTempatTinggal: allowTempatTinggal,
        exitReason,
        notes,
        approverNips: approvers,
      })
    },
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['personalia-transactions'] })
      await queryClient.invalidateQueries({ queryKey: ['personalia-employees'] })
      alert(`Transaksi kepegawaian berhasil diajukan (Status: ${res.status})!`)
      onClose()
    },
    onError: (err) => alert(err instanceof Error ? err.message : 'Gagal mengajukan transaksi'),
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    submitMutation.mutate()
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm">Pengajuan Transaksi Kepegawaian</h4>
              <p className="text-[10px] text-slate-300">
                Pilih Karyawan &amp; Tentukan Jenis Transaksi (a s/d m)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4 text-xs">
          {/* 1. Pilih Karyawan / Calon Pegawai */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800">
                1. Pilih Karyawan / Calon Pegawai: <span className="text-rose-500">*</span>
              </label>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                {selectedEmp ? selectedEmp.status_kerja : 'Pilih Karyawan'}
              </span>
            </div>

            <SearchableSelect
              options={employeeOptions}
              value={selectedEmpId}
              onChange={setSelectedEmpId}
              placeholder="-- Pilih Calon Karyawan atau Pegawai Aktif --"
              searchPlaceholder="Ketik NIP, Nama, Jabatan, atau Status..."
            />

            {selectedEmp && (
              <div className="p-2.5 bg-white border border-indigo-100 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 block">{selectedEmp.name}</span>
                  <span className="text-[11px] text-slate-500">
                    {selectedEmp.jabatan} • {selectedEmp.cabang}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-indigo-700">
                  {selectedEmp.nip}
                </span>
              </div>
            )}
          </div>

          {/* 2. Effective Date */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            <label className="block font-bold text-slate-800 mb-1">
              2. Tanggal Berlaku (Effective Date): <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              required
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl p-2.5 font-bold text-slate-900 outline-none"
            />
            <span className="text-[10px] text-slate-400 mt-0.5 block">
              Data kepegawaian otomatis ter-update tepat pada tanggal berlaku setelah persetujuan
              selesai.
            </span>
          </div>

          {/* 3. Pilihan 13 Jenis Transaksi */}
          <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-2xl space-y-2">
            <label className="block font-bold text-indigo-950">
              3. Jenis Transaksi (Dapat Dicentang Lebih Dari Satu):{' '}
              <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {TX_OPTIONS.map((opt) => {
                const checked = selectedTypes.includes(opt.value)
                return (
                  <label
                    key={opt.code}
                    className={`flex items-center space-x-2 p-2 rounded-xl bg-white border cursor-pointer transition ${
                      opt.full ? 'col-span-2 sm:col-span-3' : ''
                    } ${
                      checked
                        ? opt.danger
                          ? 'border-rose-500 bg-rose-50/50'
                          : 'border-indigo-500 bg-indigo-50/60'
                        : 'border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleType(opt.value)}
                      className="w-4 h-4 rounded accent-indigo-600"
                    />
                    <span
                      className={`text-[11px] ${
                        opt.danger
                          ? 'font-semibold text-rose-800'
                          : opt.full || opt.code === 'a'
                            ? 'font-bold text-slate-800'
                            : 'font-semibold text-slate-800'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </label>
                )
              })}
            </div>
          </div>

          {/* 4A. Subform Penerimaan / Kontrak */}
          {hasContract && (
            <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-3">
              <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                Detail Penerimaan &amp; Kontrak Kerja
              </span>
              {isPenerimaan && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Work Location:</label>
                    <select
                      value={workLocId}
                      onChange={(e) => setWorkLocId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                    >
                      <option value="">-- Pilih Lokasi --</option>
                      {workLocs.map((l) => (
                        <option key={l.id_work_location} value={l.id_work_location}>
                          {l.nama_lokasi}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Unit Kerja:</label>
                    <select
                      value={unitId}
                      onChange={(e) => setUnitId(e.target.value)}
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
                    <label className="block font-semibold text-slate-700 mb-1">Jabatan:</label>
                    <select
                      value={positionId}
                      onChange={(e) => setPositionId(e.target.value)}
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
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {isPenerimaan && (
                  <>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Tanggal Bergabung:
                      </label>
                      <input
                        type="date"
                        value={joinDate}
                        onChange={(e) => setJoinDate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Status Kepegawaian:
                      </label>
                      <select
                        value={empStatus}
                        onChange={(e) => setEmpStatus(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold"
                      >
                        <option value="Mitra Lepas">Mitra Lepas</option>
                        <option value="Magang">Magang</option>
                        <option value="Probation">Probation</option>
                        <option value="PKWT">PKWT (Kontrak)</option>
                        <option value="PKWTT">PKWTT (Tetap)</option>
                      </select>
                    </div>
                  </>
                )}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nomor SK / Kontrak:</label>
                  <input
                    type="text"
                    value={contractNo}
                    onChange={(e) => setContractNo(e.target.value)}
                    placeholder="SK/HRD/2026/..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mulai Kontrak:</label>
                    <input
                      type="date"
                      value={contractStart}
                      onChange={(e) => setContractStart(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Akhir Kontrak:</label>
                    <input
                      type="date"
                      value={contractEnd}
                      onChange={(e) => setContractEnd(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4B. Subform Pergerakan Posisi (Rotasi / Promosi / Demosi / Mutasi) */}
          {hasPositionMove && (
            <div className="p-3.5 bg-white border-2 border-purple-200 rounded-2xl space-y-2.5">
              <span className="text-xs font-bold text-purple-900 block border-b border-slate-200 pb-1">
                Detail Pergerakan Jabatan &amp; Mutasi Unit
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jabatan Baru:</label>
                  <select
                    value={newPosId}
                    onChange={(e) => setNewPosId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                  >
                    <option value="">-- Tetap / Tidak Berubah --</option>
                    {positions.map((p) => (
                      <option key={p.id_position} value={p.id_position}>
                        {p.nama_jabatan}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit / Cabang Baru:</label>
                  <select
                    value={newUnitId}
                    onChange={(e) => setNewUnitId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                  >
                    <option value="">-- Tetap / Tidak Berubah --</option>
                    {units.map((u) => (
                      <option key={u.id_unit} value={u.id_unit}>
                        {u.nama_unit}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Work Location Baru:</label>
                  <select
                    value={newLocId}
                    onChange={(e) => setNewLocId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold"
                  >
                    <option value="">-- Tetap / Tidak Berubah --</option>
                    {workLocs.map((l) => (
                      <option key={l.id_work_location} value={l.id_work_location}>
                        {l.nama_lokasi}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* 4C. Subform Penyesuaian Benefit */}
          {hasBenefit && (
            <div className="p-3.5 bg-white border-2 border-emerald-200 rounded-2xl space-y-2.5">
              <span className="text-xs font-bold text-emerald-900 block border-b border-slate-200 pb-1">
                Detail Penyesuaian Benefit &amp; Remunerasi (Rp)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gaji Pokok Baru:</label>
                  <input
                    type="number"
                    min={0}
                    value={basicSalary}
                    onChange={(e) => setBasicSalary(Number(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tunjangan Jabatan:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={allowJabatan}
                    onChange={(e) => setAllowJabatan(Number(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tunjangan Transport:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={allowTransport}
                    onChange={(e) => setAllowTransport(Number(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tunjangan Komunikasi:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={allowKomunikasi}
                    onChange={(e) => setAllowKomunikasi(Number(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tunjangan Tempat Tinggal:
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={allowTempatTinggal}
                    onChange={(e) => setAllowTempatTinggal(Number(e.target.value) || 0)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4D. Subform Exit */}
          {hasExit && (
            <div className="p-3.5 bg-rose-50/60 border-2 border-rose-200 rounded-2xl space-y-2">
              <span className="text-xs font-bold text-rose-900 block">
                Detail Pengakhiran Hubungan Kerja (Exit)
              </span>
              <textarea
                rows={2}
                value={exitReason}
                onChange={(e) => setExitReason(e.target.value)}
                placeholder="Alasan pengunduran diri / PHK / pensiun & serah terima inventaris..."
                className="w-full bg-white border border-rose-200 rounded-xl p-2.5"
              />
            </div>
          )}

          {/* 5. Rantai Persetujuan (Staging Approvals) */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-800">
                4. Rantai Persetujuan (Staging Approval):
              </label>
              <button
                type="button"
                onClick={() => setApprovers((prev) => [...prev, ''])}
                className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Tambah Stage</span>
              </button>
            </div>
            <div className="space-y-2">
              {approvers.map((nipVal, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-500 w-16 shrink-0">
                    Stage {idx + 1}:
                  </span>
                  <div className="flex-1">
                    <SearchableSelect
                      options={approverOptions}
                      value={nipVal}
                      onChange={(val) =>
                        setApprovers((prev) => prev.map((item, i) => (i === idx ? val : item)))
                      }
                      placeholder="Pilih Approver..."
                      searchPlaceholder="Cari nama atau NIP approver..."
                    />
                  </div>
                  {approvers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setApprovers((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 bg-rose-50 text-rose-600 rounded-xl cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Catatan Tambahan */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Catatan Tambahan:</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan atau dasar pertimbangan pengajuan transaksi..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow flex items-center space-x-1.5 cursor-pointer"
            >
              {submitMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{submitMutation.isPending ? 'Menyimpan...' : 'Ajukan Transaksi'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
