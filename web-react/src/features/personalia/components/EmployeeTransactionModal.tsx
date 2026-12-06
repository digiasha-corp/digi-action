import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Send, Trash2, X, Zap } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import {
  fetchJobPositions,
  fetchMasterLevels,
  fetchOrgUnits,
  fetchOrgWorkLocations,
} from '@/features/organization/services/organizationService'
import { TxBenefitSubform } from '@/features/personalia/components/transaction/TxBenefitSubform'
import { TxBiodataSubform } from '@/features/personalia/components/transaction/TxBiodataSubform'
import { TxCareerSubforms } from '@/features/personalia/components/transaction/TxCareerSubforms'
import { TxDocsSection } from '@/features/personalia/components/transaction/TxDocsSection'
import { TxExitSubform } from '@/features/personalia/components/transaction/TxExitSubform'
import {
  compute50thBirthday,
  EMPTY_BENEFIT_SNAPSHOT,
  EMPTY_BIODATA_STATE,
  type TxBenefitSnapshot,
  type TxBiodataState,
  type TxDocsMap,
} from '@/features/personalia/components/transaction/types'
import {
  fetchEmployeeTxContext,
  submitEmployeeTransaction,
} from '@/features/personalia/services/personaliaWriteService'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'

interface EmployeeTransactionModalProps {
  employees: EmployeeDirectoryItem[]
  onClose: () => void
}

interface TxOptionItem {
  code: string
  label: string
  value: string
  danger?: boolean
  full?: boolean
}

const TX_OPTIONS: TxOptionItem[] = [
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

const EXIT_VALUES = ['Resign', 'PHK', 'Pensiun']
const CONTRACT_VALUES = ['Tetap (PKWTT)', 'Pengangkatan Kontrak', 'Perpanjang Kontrak']
const MOVE_VALUES = ['Rotasi', 'Promosi', 'Demosi', 'Mutasi']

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
  const { data: levels = [] } = useQuery({
    queryKey: ['org-levels'],
    queryFn: fetchMasterLevels,
  })

  const todayStr = new Date().toISOString().slice(0, 10)
  const [selectedEmpId, setSelectedEmpId] = useState('')
  const [effectiveDate, setEffectiveDate] = useState(todayStr)
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])

  // Subform A: Penerimaan
  const [penerimaanWorkLocId, setPenerimaanWorkLocId] = useState('')
  const [penerimaanUnitId, setPenerimaanUnitId] = useState('')
  const [penerimaanPositionId, setPenerimaanPositionId] = useState('')
  const [penerimaanJoinDate, setPenerimaanJoinDate] = useState(todayStr)
  const [penerimaanStatus, setPenerimaanStatus] = useState('PKWT')
  const [penerimaanContractNo, setPenerimaanContractNo] = useState('')
  const [penerimaanContractStart, setPenerimaanContractStart] = useState('')
  const [penerimaanContractEnd, setPenerimaanContractEnd] = useState('')

  // Subform B: Tetap (PKWTT)
  const [tetapContractNo, setTetapContractNo] = useState('')
  const [tetapContractStart, setTetapContractStart] = useState(todayStr)

  // Subform C/D: Kontrak (PKWT)
  const [kontrakContractNo, setKontrakContractNo] = useState('')
  const [kontrakContractStart, setKontrakContractStart] = useState(todayStr)
  const [kontrakContractEnd, setKontrakContractEnd] = useState('')

  // Subform E/F/G/H: Pergerakan
  const [rotasiNewPosId, setRotasiNewPosId] = useState('')
  const [promosiNewLvlId, setPromosiNewLvlId] = useState('')
  const [promosiNewPosId, setPromosiNewPosId] = useState('')
  const [demosiNewLvlId, setDemosiNewLvlId] = useState('')
  const [demosiNewPosId, setDemosiNewPosId] = useState('')
  const [mutasiNewLocId, setMutasiNewLocId] = useState('')
  const [mutasiNewUnitId, setMutasiNewUnitId] = useState('')

  // Subform I: Benefit
  const [prevBenefit, setPrevBenefit] = useState<TxBenefitSnapshot>(EMPTY_BENEFIT_SNAPSHOT)
  const [newBenefit, setNewBenefit] = useState<TxBenefitSnapshot>(EMPTY_BENEFIT_SNAPSHOT)

  // Subform J/K/L: Exit
  const [exitUangPisah, setExitUangPisah] = useState(0)
  const [exitFormNo, setExitFormNo] = useState('')
  const [exitNotes, setExitNotes] = useState('')
  const [invReturned, setInvReturned] = useState<string[]>([])
  const [invNotReturned, setInvNotReturned] = useState<string[]>([])

  // Subform M: Biodata
  const [biodata, setBiodata] = useState<TxBiodataState>(EMPTY_BIODATA_STATE)

  // Section 4: Dokumen
  const [docs, setDocs] = useState<TxDocsMap>({})

  // Section 5: Staging Approvals
  const [approvers, setApprovers] = useState<string[]>([''])

  const selectedEmp = useMemo(
    () => employees.find((e) => e.id === selectedEmpId) ?? null,
    [employees, selectedEmpId],
  )

  const isCalon = useMemo(
    () =>
      Boolean(
        selectedEmp &&
          (selectedEmp.status_kerja === 'CALON' || selectedEmp.nip.startsWith('CAND-')),
      ),
    [selectedEmp],
  )

  const isExitedEmployee = useMemo(() => {
    if (!selectedEmp) return false
    const st = (selectedEmp.status_kerja || '').toUpperCase()
    return (
      !selectedEmp.is_active &&
      !isCalon &&
      (st.includes('RESIGN') || st.includes('PHK') || st.includes('PENSIUN') || st === 'NON-AKTIF')
    )
  }, [selectedEmp, isCalon])

  const isAlreadyPkwtt = useMemo(
    () => Boolean(selectedEmp && (selectedEmp.status_kerja || '').toUpperCase() === 'PKWTT'),
    [selectedEmp],
  )

  // Fetch context karyawan saat dipilih
  const { data: empCtx, isFetching: loadingCtx } = useQuery({
    queryKey: ['tx-employee-context', selectedEmp?.id],
    queryFn: () => fetchEmployeeTxContext(selectedEmp!),
    enabled: Boolean(selectedEmp),
  })

  useEffect(() => {
    if (!empCtx) {
      setPrevBenefit(EMPTY_BENEFIT_SNAPSHOT)
      setNewBenefit(EMPTY_BENEFIT_SNAPSHOT)
      setBiodata(EMPTY_BIODATA_STATE)
      setDocs({})
      return
    }
    setPrevBenefit(empCtx.benefit)
    setNewBenefit(empCtx.benefit)
    setBiodata(empCtx.biodata)
    setDocs(empCtx.docs)
  }, [empCtx])

  // Aturan tickmark otomatis saat ganti karyawan
  function handleEmployeeChange(empId: string) {
    setSelectedEmpId(empId)
    const emp = employees.find((e) => e.id === empId)
    if (!emp) {
      setSelectedTypes([])
      return
    }
    const calon = emp.status_kerja === 'CALON' || emp.nip.startsWith('CAND-')
    setSelectedTypes(calon ? ['Penerimaan Karyawan'] : [])
  }

  const isPenerimaan = selectedTypes.includes('Penerimaan Karyawan')
  const isTetap = selectedTypes.includes('Tetap (PKWTT)')
  const isKontrak =
    selectedTypes.includes('Pengangkatan Kontrak') || selectedTypes.includes('Perpanjang Kontrak')
  const isRotasi = selectedTypes.includes('Rotasi')
  const isPromosi = selectedTypes.includes('Promosi')
  const isDemosi = selectedTypes.includes('Demosi')
  const isMutasi = selectedTypes.includes('Mutasi')
  const isExit = EXIT_VALUES.some((v) => selectedTypes.includes(v))
  const isBenefit = selectedTypes.includes('Penyesuaian Benefit') && !isExit
  const isBiodata = selectedTypes.includes('Pembaruan Data Pribadi')

  // Cek apakah sebuah checkbox di-disable berdasarkan aturan bisnis v1
  function isOptionDisabled(val: string): boolean {
    if (!selectedEmp) return true

    // 1. Calon karyawan: HANYA boleh Penerimaan Karyawan
    if (isCalon) {
      return val !== 'Penerimaan Karyawan'
    }

    // 2. Pegawai aktif / non-calon: Penerimaan Karyawan dinonaktifkan
    if (val === 'Penerimaan Karyawan') {
      return true
    }

    // 3. Pegawai yang sudah berstatus Resign / PHK / Pensiun (non-aktif):
    //    Tidak boleh PKWTT, Kontrak, Rotasi/Promosi/Demosi/Mutasi, Benefit, atau Exit lagi
    if (isExitedEmployee) {
      return val !== 'Pembaruan Data Pribadi'
    }

    // 4. Pegawai yang sudah PKWTT (Tetap): tidak perlu Pengangkatan Tetap / Kontrak lagi
    if (isAlreadyPkwtt && CONTRACT_VALUES.includes(val)) {
      return true
    }

    // 5. Jika transaksi Exit (Resign / PHK / Pensiun) dicentang:
    //    Benefit, PKWTT, Kontrak, dan Pergerakan Jabatan dinonaktifkan
    if (
      isExit &&
      (val === 'Penyesuaian Benefit' || CONTRACT_VALUES.includes(val) || MOVE_VALUES.includes(val))
    ) {
      return true
    }

    // 6. Jika Pengangkatan Tetap (PKWTT) dicentang:
    //    Tidak bisa digabung dengan Kontrak / Exit (Resign/PHK/Pensiun)
    if (isTetap && (EXIT_VALUES.includes(val) || val === 'Pengangkatan Kontrak' || val === 'Perpanjang Kontrak')) {
      return true
    }

    // 7. Jika Pengangkatan/Perpanjang Kontrak dicentang:
    //    Tidak bisa digabung dengan PKWTT atau Exit
    if (isKontrak && (val === 'Tetap (PKWTT)' || EXIT_VALUES.includes(val))) {
      return true
    }

    return false
  }

  function toggleType(val: string) {
    if (isOptionDisabled(val)) return
    setSelectedTypes((prev) => {
      if (prev.includes(val)) {
        return prev.filter((item) => item !== val)
      }
      let next = [...prev, val]
      // Jika memilih Exit -> hapus Exit lain, hapus Benefit, Kontrak/PKWTT, dan Pergerakan
      if (EXIT_VALUES.includes(val)) {
        next = next.filter(
          (item) =>
            item === val ||
            (!EXIT_VALUES.includes(item) &&
              item !== 'Penyesuaian Benefit' &&
              !CONTRACT_VALUES.includes(item) &&
              !MOVE_VALUES.includes(item)),
        )
      }
      // Jika memilih PKWTT -> hapus Kontrak & Exit
      if (val === 'Tetap (PKWTT)') {
        next = next.filter(
          (item) =>
            !EXIT_VALUES.includes(item) &&
            item !== 'Pengangkatan Kontrak' &&
            item !== 'Perpanjang Kontrak',
        )
      }
      // Jika memilih Promosi -> hapus Demosi, dan sebaliknya
      if (val === 'Promosi') next = next.filter((item) => item !== 'Demosi')
      if (val === 'Demosi') next = next.filter((item) => item !== 'Promosi')
      return next
    })
  }

  // Hitung display level, unit, lokasi, dan ultah ke-50
  const currentPosObj = useMemo(
    () => positions.find((p) => p.id_position === (empCtx?.positionId || selectedEmp?.position_id)),
    [positions, empCtx, selectedEmp],
  )
  const prevLevelId = currentPosObj?.level_id || empCtx?.levelId || ''
  const prevLevelDisplay = useMemo(() => {
    if (!prevLevelId) return 'N/A'
    const lvl = levels.find((l) => l.id_level === prevLevelId)
    return lvl ? `${lvl.id_level} - ${lvl.nama_level}` : prevLevelId
  }, [levels, prevLevelId])

  const currentUnitObj = useMemo(
    () => units.find((u) => u.id_unit === (empCtx?.unitId || selectedEmp?.location_id)),
    [units, empCtx, selectedEmp],
  )

  const resolvedPrevWorkLocId = useMemo(
    () => empCtx?.workLocationId || currentUnitObj?.work_location_id || '',
    [empCtx, currentUnitObj],
  )

  const prevLocationDisplay = useMemo(() => {
    const raw = resolvedPrevWorkLocId.trim()
    if (!raw) return 'N/A'
    const loc = workLocs.find(
      (l) =>
        l.id_work_location === raw ||
        l.nama_lokasi.toLowerCase() === raw.toLowerCase(),
    )
    return loc?.nama_lokasi || raw
  }, [workLocs, resolvedPrevWorkLocId])

  const prevUnitDisplay = useMemo(() => {
    return currentUnitObj?.nama_unit || selectedEmp?.cabang || 'N/A'
  }, [currentUnitObj, selectedEmp])

  const birthday50 = useMemo(() => compute50thBirthday(empCtx?.dob || ''), [empCtx?.dob])

  const exitTitle = useMemo(() => {
    if (selectedTypes.includes('Resign')) return 'j. Pengunduran Diri (Resign)'
    if (selectedTypes.includes('PHK')) return 'k. Pemutusan Hubungan Kerja (PHK)'
    if (selectedTypes.includes('Pensiun')) return 'l. Pensiun Karyawan'
    return 'j/k/l. Pengakhiran Hubungan Kerja'
  }, [selectedTypes])

  const employeeOptions = useMemo<SearchableOption[]>(
    () =>
      employees.map((emp) => {
        const calon = emp.status_kerja === 'CALON' || emp.nip.startsWith('CAND-')
        return {
          value: emp.id,
          label: `${calon ? '[CALON]' : `[${emp.nip}]`} ${emp.name}`,
          sublabel: calon
            ? 'Calon Karyawan • Menunggu Penerimaan'
            : `${emp.jabatan} • ${emp.cabang} (${emp.status_kerja})`,
          searchText: `${emp.nip} ${emp.name} ${emp.jabatan} ${emp.cabang} ${emp.status_kerja}`,
        }
      }),
    [employees],
  )

  const approverOptions = useMemo<SearchableOption[]>(
    () =>
      employees
        .filter((e) => e.is_active && e.status_kerja !== 'CALON' && !e.nip.startsWith('CAND-'))
        .map((e) => ({
          value: e.nip,
          label: `${e.name} (${e.nip})`,
          sublabel: `${e.jabatan} • ${e.cabang}`,
          searchText: `${e.name} ${e.nip} ${e.jabatan} ${e.cabang}`,
        })),
    [employees],
  )

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!selectedEmp) {
        throw new Error('Silakan pilih calon karyawan atau pegawai aktif terlebih dahulu!')
      }
      return submitEmployeeTransaction({
        employee: selectedEmp,
        createdByNip: user?.nip ?? null,
        effectiveDate,
        selectedTypes,
        prevWorkLocationId: resolvedPrevWorkLocId || null,
        prevUnitId: empCtx?.unitId || selectedEmp.location_id || null,
        prevPositionId: empCtx?.positionId || selectedEmp.position_id || null,
        prevLevelId: prevLevelId || null,
        prevBenefit,
        penerimaanWorkLocId,
        penerimaanUnitId,
        penerimaanPositionId,
        penerimaanJoinDate,
        penerimaanStatus,
        penerimaanContractNo,
        penerimaanContractStart,
        penerimaanContractEnd,
        tetapContractNo,
        tetapContractStart,
        tetapEnd50Date: birthday50.date,
        kontrakContractNo,
        kontrakContractStart,
        kontrakContractEnd,
        rotasiNewPosId,
        promosiNewLvlId,
        promosiNewPosId,
        demosiNewLvlId,
        demosiNewPosId,
        mutasiNewLocId,
        mutasiNewUnitId,
        newBenefit,
        exitUangPisah,
        exitFormNo,
        exitNotes,
        invReturned,
        invNotReturned,
        biodata,
        docs,
        approverNips: approvers,
      })
    },
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['personalia-transactions'] })
      await queryClient.invalidateQueries({ queryKey: ['personalia-employees'] })
      await queryClient.invalidateQueries({ queryKey: ['persetujuan-list'] })
      const nextStepMsg = res.needsAgreement
        ? 'Menunggu tanda tangan persetujuan elektronik karyawan di menu Persetujuan.'
        : 'Diteruskan ke Approver Staging 1.'
      alert(`Transaksi [${selectedTypes.join(', ')}] berhasil diajukan!\n${nextStepMsg}`)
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
                Pilih Karyawan &amp; Tentukan Jenis Transaksi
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
              <span
                className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                  !selectedEmp
                    ? 'bg-slate-200 text-slate-700'
                    : isCalon
                      ? 'bg-amber-100 text-amber-800'
                      : isExitedEmployee
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {!selectedEmp
                  ? 'Pilih Karyawan'
                  : isCalon
                    ? 'CALON KARYAWAN'
                    : selectedEmp.status_kerja || 'PEGAWAI AKTIF'}
              </span>
            </div>

            <SearchableSelect
              options={employeeOptions}
              value={selectedEmpId}
              onChange={handleEmployeeChange}
              placeholder="-- Pilih Calon Karyawan atau Pegawai Aktif --"
              searchPlaceholder="Ketik NIP, Nama, Jabatan, atau Status..."
            />

            {selectedEmp && (
              <div className="p-2.5 bg-white border border-indigo-100 rounded-xl flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 block">{selectedEmp.name}</span>
                  <span className="text-[11px] text-slate-500">
                    {isCalon
                      ? 'Calon Karyawan • Menunggu Penerimaan'
                      : `${selectedEmp.jabatan} • ${selectedEmp.cabang}`}
                  </span>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-indigo-700 block">
                    {selectedEmp.nip}
                  </span>
                  {loadingCtx && (
                    <span className="text-[10px] text-slate-400">Memuat data profil...</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 2. Effective Date */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            <label className="block font-bold text-slate-800 mb-1">
              2. Tanggal Berlaku (<em>Effective Date</em>): <span className="text-rose-500">*</span>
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
            <div className="flex items-center justify-between flex-wrap gap-1">
              <label className="block font-bold text-indigo-950">
                3. Jenis Transaksi (Dapat Dicentang Lebih Dari Satu):{' '}
                <span className="text-rose-500">*</span>
              </label>
              {!selectedEmp && (
                <span className="text-[10px] text-amber-700 font-semibold">
                  Pilih karyawan terlebih dahulu
                </span>
              )}
              {isCalon && (
                <span className="text-[10px] text-amber-700 font-semibold">
                  Calon karyawan hanya dapat mengajukan Penerimaan Karyawan
                </span>
              )}
              {isExitedEmployee && (
                <span className="text-[10px] text-rose-700 font-semibold">
                  Status {selectedEmp?.status_kerja} tidak dapat mengajukan pengangkatan/kontrak/exit
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {TX_OPTIONS.map((opt) => {
                const checked = selectedTypes.includes(opt.value)
                const disabled = isOptionDisabled(opt.value)
                return (
                  <label
                    key={opt.code}
                    className={`flex items-center space-x-2 p-2 rounded-xl bg-white border transition ${
                      opt.full ? 'col-span-2 sm:col-span-3' : ''
                    } ${
                      disabled
                        ? 'opacity-45 cursor-not-allowed border-slate-200 bg-slate-50'
                        : checked
                          ? opt.danger
                            ? 'border-rose-500 bg-rose-50/50 cursor-pointer'
                            : 'border-indigo-500 bg-indigo-50/60 cursor-pointer'
                          : 'border-slate-200 hover:border-indigo-400 cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggleType(opt.value)}
                      className={`w-4 h-4 rounded ${opt.danger ? 'accent-rose-600' : 'accent-indigo-600'}`}
                    />
                    <span
                      className={`text-[11px] ${
                        opt.danger
                          ? 'font-semibold text-rose-800'
                          : opt.full
                            ? 'font-bold text-indigo-900'
                            : opt.code === 'a'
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

          {/* Subforms A s/d H */}
          <TxCareerSubforms
            isPenerimaan={isPenerimaan}
            isTetap={isTetap}
            isKontrak={isKontrak}
            isRotasi={isRotasi}
            isPromosi={isPromosi}
            isDemosi={isDemosi}
            isMutasi={isMutasi}
            workLocs={workLocs}
            units={units}
            positions={positions}
            levels={levels}
            prevPositionName={selectedEmp?.jabatan || 'N/A'}
            prevLevelId={prevLevelId}
            prevLevelDisplay={prevLevelDisplay}
            prevLocationDisplay={prevLocationDisplay}
            prevUnitDisplay={prevUnitDisplay}
            tetapCalcEndLabel={birthday50.label}
            penerimaanWorkLocId={penerimaanWorkLocId}
            setPenerimaanWorkLocId={setPenerimaanWorkLocId}
            penerimaanUnitId={penerimaanUnitId}
            setPenerimaanUnitId={setPenerimaanUnitId}
            penerimaanPositionId={penerimaanPositionId}
            setPenerimaanPositionId={setPenerimaanPositionId}
            penerimaanJoinDate={penerimaanJoinDate}
            setPenerimaanJoinDate={setPenerimaanJoinDate}
            penerimaanStatus={penerimaanStatus}
            setPenerimaanStatus={setPenerimaanStatus}
            penerimaanContractNo={penerimaanContractNo}
            setPenerimaanContractNo={setPenerimaanContractNo}
            penerimaanContractStart={penerimaanContractStart}
            setPenerimaanContractStart={setPenerimaanContractStart}
            penerimaanContractEnd={penerimaanContractEnd}
            setPenerimaanContractEnd={setPenerimaanContractEnd}
            tetapContractNo={tetapContractNo}
            setTetapContractNo={setTetapContractNo}
            tetapContractStart={tetapContractStart}
            setTetapContractStart={setTetapContractStart}
            kontrakContractNo={kontrakContractNo}
            setKontrakContractNo={setKontrakContractNo}
            kontrakContractStart={kontrakContractStart}
            setKontrakContractStart={setKontrakContractStart}
            kontrakContractEnd={kontrakContractEnd}
            setKontrakContractEnd={setKontrakContractEnd}
            rotasiNewPosId={rotasiNewPosId}
            setRotasiNewPosId={setRotasiNewPosId}
            promosiNewLvlId={promosiNewLvlId}
            setPromosiNewLvlId={setPromosiNewLvlId}
            promosiNewPosId={promosiNewPosId}
            setPromosiNewPosId={setPromosiNewPosId}
            demosiNewLvlId={demosiNewLvlId}
            setDemosiNewLvlId={setDemosiNewLvlId}
            demosiNewPosId={demosiNewPosId}
            setDemosiNewPosId={setDemosiNewPosId}
            mutasiNewLocId={mutasiNewLocId}
            setMutasiNewLocId={setMutasiNewLocId}
            mutasiNewUnitId={mutasiNewUnitId}
            setMutasiNewUnitId={setMutasiNewUnitId}
          />

          {/* Subform I: Penyesuaian Benefit */}
          {isBenefit && (
            <TxBenefitSubform prev={prevBenefit} value={newBenefit} onChange={setNewBenefit} />
          )}

          {/* Subform J/K/L: Exit */}
          {isExit && (
            <TxExitSubform
              title={exitTitle}
              uangPisah={exitUangPisah}
              setUangPisah={setExitUangPisah}
              formNo={exitFormNo}
              setFormNo={setExitFormNo}
              notes={exitNotes}
              setNotes={setExitNotes}
              invReturned={invReturned}
              setInvReturned={setInvReturned}
              invNotReturned={invNotReturned}
              setInvNotReturned={setInvNotReturned}
            />
          )}

          {/* Subform M: Biodata Sipil */}
          {isBiodata && <TxBiodataSubform value={biodata} onChange={setBiodata} />}

          {/* Section 4: Upload Dokumen Persyaratan */}
          <TxDocsSection
            employeeIdentifier={selectedEmp?.nip || selectedEmp?.id || 'EMP'}
            docs={docs}
            onChange={setDocs}
          />

          {/* Section 5: Rantai Persetujuan (Staging Approval) */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-slate-800">
                  5. Rantai Persetujuan (<em>Staging Approval</em>):
                </span>
                <p className="text-[10px] text-slate-400">
                  Boleh dikosongkan jika transaksi hanya butuh konfirmasi dari karyawan ybs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setApprovers((prev) => [...prev, ''])}
                className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                <span>Tambah Staging</span>
              </button>
            </div>
            <div className="space-y-2">
              {approvers.map((nipVal, idx) => (
                <div
                  key={idx}
                  className="p-2 bg-white border border-slate-200 rounded-xl flex items-center gap-2"
                >
                  <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold text-[10px] shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <SearchableSelect
                      options={approverOptions}
                      value={nipVal}
                      onChange={(val) =>
                        setApprovers((prev) => prev.map((item, i) => (i === idx ? val : item)))
                      }
                      placeholder={
                        idx === 0
                          ? '-- Lewati Staging Atasan (Cukup Konfirmasi Karyawan Ybs) --'
                          : `-- Pilih Approver Staging ${idx + 1} --`
                      }
                      searchPlaceholder="Cari nama atau NIP approver..."
                    />
                  </div>
                  {approvers.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setApprovers((prev) => prev.filter((_, i) => i !== idx))}
                      className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 cursor-pointer"
                      title="Hapus Stage"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitMutation.isPending}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs shadow flex items-center space-x-1.5 transition cursor-pointer"
            >
              {submitMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>
                {submitMutation.isPending ? 'Menyimpan Transaksi...' : 'Ajukan Transaksi Karyawan'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
