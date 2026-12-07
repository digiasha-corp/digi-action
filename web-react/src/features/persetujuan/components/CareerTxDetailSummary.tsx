import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeftRight,
  Banknote,
  ExternalLink,
  FileSignature,
  LogOut,
  MapPin,
  Paperclip,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserPen,
} from 'lucide-react'
import {
  fetchJobPositions,
  fetchMasterLevels,
  fetchOrgUnits,
  fetchOrgWorkLocations,
} from '@/features/organization/services/organizationService'
import type { ApprovalItem } from '@/features/persetujuan/types'
import { formatDateId } from '@/lib/utils'

interface CareerTxDetailSummaryProps {
  item: ApprovalItem
}

function asNum(v: unknown): number {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

function asStr(v: unknown): string {
  return v == null ? '' : String(v)
}

function fmtRp(n: number): string {
  return `Rp ${n.toLocaleString('id-ID')}`
}

export function CareerTxDetailSummary({ item }: CareerTxDetailSummaryProps) {
  const tx = item.rawTx
  const { data: positions = [] } = useQuery({
    queryKey: ['org-positions'],
    queryFn: fetchJobPositions,
    enabled: Boolean(tx),
  })
  const { data: levels = [] } = useQuery({
    queryKey: ['org-levels'],
    queryFn: fetchMasterLevels,
    enabled: Boolean(tx),
  })
  const { data: units = [] } = useQuery({
    queryKey: ['org-units'],
    queryFn: fetchOrgUnits,
    enabled: Boolean(tx),
  })
  const { data: workLocs = [] } = useQuery({
    queryKey: ['org-work-locations'],
    queryFn: fetchOrgWorkLocations,
    enabled: Boolean(tx),
  })

  if (!tx) {
    return (
      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
        {item.catatan}
      </div>
    )
  }

  const types = Array.isArray(tx.transaction_types)
    ? (tx.transaction_types as unknown[]).map(String)
    : [asStr(tx.transaction_types) || 'Transaksi Kepegawaian']

  const getPosName = (raw: unknown) => {
    const id = asStr(raw).trim()
    if (!id) return '-'
    return (
      positions.find((p) => p.id_position === id || p.nama_jabatan === id)?.nama_jabatan || id
    )
  }
  const getLvlName = (raw: unknown) => {
    const id = asStr(raw).trim()
    if (!id) return '-'
    const found = levels.find((l) => l.id_level === id || l.nama_level === id)
    return found ? `${found.id_level} - ${found.nama_level}` : id
  }
  const getUnitName = (raw: unknown) => {
    const id = asStr(raw).trim()
    if (!id) return '-'
    return units.find((u) => u.id_unit === id || u.nama_unit === id)?.nama_unit || id
  }
  const getLocName = (raw: unknown) => {
    const id = asStr(raw).trim()
    if (!id) return '-'
    return (
      workLocs.find(
        (w) =>
          w.id_work_location === id || w.nama_lokasi.toLowerCase() === id.toLowerCase(),
      )?.nama_lokasi || id
    )
  }

  const hasPenerimaan = types.some((t) => t.toLowerCase().includes('penerimaan'))
  const hasPromosi = types.some((t) => t.toLowerCase().includes('promosi'))
  const hasDemosi = types.some((t) => t.toLowerCase().includes('demosi'))
  const hasRotasi = types.some((t) => t.toLowerCase().includes('rotasi'))
  const hasMutasi = types.some((t) => t.toLowerCase().includes('mutasi'))
  const hasBenefit = types.some((t) => t.toLowerCase().includes('benefit'))
  const hasTetap = types.some(
    (t) => t.toLowerCase().includes('tetap') || t.toLowerCase().includes('pkwtt'),
  )
  const hasKontrak = types.some((t) => t.toLowerCase().includes('kontrak'))
  const hasExit = types.some((t) =>
    ['resign', 'phk', 'pensiun'].some((k) => t.toLowerCase().includes(k)),
  )

  const newSalary = asNum(tx.new_basic_salary)
  const prevSalary = asNum(tx.prev_basic_salary)
  const allowances = [
    { label: 'Tunj. Jabatan', oldVal: asNum(tx.prev_allowance_jabatan), newVal: asNum(tx.new_allowance_jabatan) },
    { label: 'Tunj. Transport', oldVal: asNum(tx.prev_allowance_transport), newVal: asNum(tx.new_allowance_transport) },
    { label: 'Tunj. Komunikasi', oldVal: asNum(tx.prev_allowance_komunikasi), newVal: asNum(tx.new_allowance_komunikasi) },
    { label: 'Tunj. Tempat Tinggal', oldVal: asNum(tx.prev_allowance_tempat_tinggal), newVal: asNum(tx.new_allowance_tempat_tinggal) },
    { label: 'Tunj. Penempatan', oldVal: asNum(tx.prev_allowance_penempatan), newVal: asNum(tx.new_allowance_penempatan) },
    { label: 'Tunj. Kemahalan', oldVal: asNum(tx.prev_allowance_kemahalan), newVal: asNum(tx.new_allowance_kemahalan) },
    { label: 'Tunj. Makan', oldVal: asNum(tx.prev_allowance_makan), newVal: asNum(tx.new_allowance_makan) },
    { label: 'Tunj. Khusus', oldVal: asNum(tx.prev_allowance_khusus), newVal: asNum(tx.new_allowance_khusus) },
    { label: 'Tunj. Insentif', oldVal: asNum(tx.prev_allowance_insentif), newVal: asNum(tx.new_allowance_insentif) },
  ].filter((a) => a.newVal > 0 || a.oldVal > 0)

  const deductions = (tx.payroll_deductions_json ?? {}) as Record<string, unknown>
  const bankName = asStr(tx.bank_name || deductions.bank_name)
  const bankAcc = asStr(tx.bank_account_no || deductions.bank_account_no)
  const bankHolder = asStr(tx.bank_account_holder || deductions.bank_account_holder)

  let personalUpdates: Record<string, unknown> | null = null
  if (tx.personal_data_updates) {
    if (typeof tx.personal_data_updates === 'string') {
      try {
        personalUpdates = JSON.parse(tx.personal_data_updates) as Record<string, unknown>
      } catch {
        personalUpdates = null
      }
    } else if (typeof tx.personal_data_updates === 'object') {
      personalUpdates = tx.personal_data_updates as Record<string, unknown>
    }
  }

  const puChildren =
    personalUpdates && Array.isArray(personalUpdates.children)
      ? (personalUpdates.children as unknown[]).map(String).filter(Boolean)
      : []

  const attachedDocs = [
    { label: 'Curriculum Vitae (CV)', url: asStr(tx.doc_cv_url) },
    { label: 'Scan KTP Asli', url: asStr(tx.doc_ktp_url) },
    { label: 'Kartu Keluarga (KK)', url: asStr(tx.doc_kk_url) },
    { label: 'NPWP', url: asStr(tx.doc_npwp_url) },
    { label: 'Kontrak Kerja / SK', url: asStr(tx.doc_kontrak_url) },
  ].filter((d) => Boolean(d.url))

  return (
    <div className="space-y-2.5 text-xs">
      {/* Header Ringkasan Jenis & Tanggal Berlaku */}
      <div className="p-2.5 bg-white rounded-xl border border-indigo-100 space-y-1">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Jenis Transaksi:
          </span>
          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
            {types.join(', ')}
          </span>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
          <span className="text-slate-500">Tanggal Berlaku Efektif:</span>
          <strong className="text-indigo-950 font-bold">
            {formatDateId(asStr(tx.effective_date))}
          </strong>
        </div>
      </div>

      {/* 0. Detail Penerimaan & Penempatan Karyawan (sama dengan v1: tampil jika ada field penempatan) */}
      {(hasPenerimaan ||
        Boolean(tx.position_id) ||
        Boolean(tx.work_location_id) ||
        Boolean(tx.unit_id) ||
        Boolean(tx.join_date)) && (
        <div className="p-3 rounded-2xl border bg-emerald-50/70 border-emerald-200 text-emerald-950 space-y-2">
          <div className="flex items-center gap-1.5 font-bold border-b border-emerald-200/60 pb-1 text-emerald-900">
            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span className="text-[11px] uppercase tracking-wide">
              Detail Penerimaan &amp; Penempatan Karyawan
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white/90 p-2 rounded-xl border border-emerald-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Jabatan:</span>
              <strong className="text-emerald-950">{getPosName(tx.position_id)}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-xl border border-emerald-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Status Kerja:</span>
              <strong className="text-emerald-950">{asStr(tx.employment_status) || '-'}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-xl border border-emerald-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Unit Kerja:</span>
              <strong className="text-emerald-950">{getUnitName(tx.unit_id)}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-xl border border-emerald-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Work Location:</span>
              <strong className="text-emerald-950">{getLocName(tx.work_location_id)}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-xl border border-emerald-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">Tanggal Bergabung:</span>
              <strong>{formatDateId(asStr(tx.join_date || tx.effective_date))}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-xl border border-emerald-100">
              <span className="text-slate-400 block text-[10px] uppercase font-semibold">NIP:</span>
              <strong className="font-mono text-indigo-900">{asStr(tx.nip) || '-'}</strong>
            </div>
          </div>
        </div>
      )}

      {/* 1. Promosi / Demosi */}
      {(hasPromosi || hasDemosi || Boolean(tx.new_level_id)) && (
        <div
          className={`p-2.5 rounded-xl border space-y-2 ${
            hasDemosi && !hasPromosi
              ? 'bg-orange-50 border-orange-200 text-orange-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-1.5 font-bold border-b border-black/5 pb-1">
            {hasDemosi && !hasPromosi ? (
              <TrendingDown className="h-3.5 w-3.5 text-orange-600" />
            ) : (
              <TrendingUp className="h-3.5 w-3.5 text-amber-600" />
            )}
            <span>{hasDemosi && !hasPromosi ? 'Detail Demosi Pegawai' : 'Detail Promosi Pegawai'}</span>
          </div>
          {Boolean(tx.new_level_id) && (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Level Sebelumnya:</span>
                <strong className="text-slate-700">{getLvlName(tx.prev_level_id)}</strong>
              </div>
              <div className="bg-white border border-amber-300 rounded-lg p-2">
                <span className="text-[10px] text-amber-700 font-bold block">Level Baru:</span>
                <strong className="text-amber-950">{getLvlName(tx.new_level_id)}</strong>
              </div>
            </div>
          )}
          {Boolean(tx.new_position_id) && (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Jabatan Sebelumnya:</span>
                <strong className="text-slate-700">{getPosName(tx.prev_position_id)}</strong>
              </div>
              <div className="bg-white border border-amber-300 rounded-lg p-2">
                <span className="text-[10px] text-amber-700 font-bold block">Jabatan Baru:</span>
                <strong className="text-amber-950">{getPosName(tx.new_position_id)}</strong>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Rotasi Jabatan */}
      {hasRotasi && !hasPromosi && !hasDemosi && Boolean(tx.new_position_id) && (
        <div className="p-2.5 rounded-xl border bg-blue-50 border-blue-200 text-blue-950 space-y-2">
          <div className="flex items-center gap-1.5 font-bold border-b border-blue-200/50 pb-1">
            <ArrowLeftRight className="h-3.5 w-3.5 text-blue-600" />
            <span>Detail Rotasi Jabatan</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
              <span className="text-[10px] text-slate-500 block">Jabatan Sebelumnya:</span>
              <strong className="text-slate-700">{getPosName(tx.prev_position_id)}</strong>
            </div>
            <div className="bg-white border border-blue-300 rounded-lg p-2">
              <span className="text-[10px] text-blue-700 font-bold block">Jabatan Baru:</span>
              <strong className="text-blue-950">{getPosName(tx.new_position_id)}</strong>
            </div>
          </div>
        </div>
      )}

      {/* 3. Mutasi Lokasi / Unit */}
      {(hasMutasi || Boolean(tx.new_location_id) || Boolean(tx.new_unit_id)) && (
        <div className="p-2.5 rounded-xl border bg-cyan-50 border-cyan-200 text-cyan-950 space-y-2">
          <div className="flex items-center gap-1.5 font-bold border-b border-cyan-200/50 pb-1">
            <MapPin className="h-3.5 w-3.5 text-cyan-600" />
            <span>Detail Mutasi Penempatan &amp; Unit Kerja</span>
          </div>
          {Boolean(tx.new_location_id) && (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Lokasi Sebelumnya:</span>
                <strong className="text-slate-700">{getLocName(tx.prev_location_id)}</strong>
              </div>
              <div className="bg-white border border-cyan-300 rounded-lg p-2">
                <span className="text-[10px] text-cyan-700 font-bold block">Lokasi Baru:</span>
                <strong className="text-cyan-950">{getLocName(tx.new_location_id)}</strong>
              </div>
            </div>
          )}
          {Boolean(tx.new_unit_id) && (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Unit Sebelumnya:</span>
                <strong className="text-slate-700">{getUnitName(tx.prev_unit_id)}</strong>
              </div>
              <div className="bg-white border border-cyan-300 rounded-lg p-2">
                <span className="text-[10px] text-cyan-700 font-bold block">Unit Baru:</span>
                <strong className="text-cyan-950">{getUnitName(tx.new_unit_id)}</strong>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Penyesuaian Benefit & Remunerasi */}
      {(hasBenefit || newSalary > 0) && (
        <div className="p-2.5 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-950 space-y-2">
          <div className="flex items-center gap-1.5 font-bold border-b border-emerald-200/50 pb-1">
            <Banknote className="h-3.5 w-3.5 text-emerald-600" />
            <span>Detail Penyesuaian Remunerasi &amp; Benefit</span>
          </div>
          {newSalary > 0 && (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Gaji Pokok Sebelumnya:</span>
                <strong className="font-mono text-slate-600">
                  {prevSalary > 0 ? fmtRp(prevSalary) : '-'}
                </strong>
              </div>
              <div className="bg-white border border-emerald-300 rounded-lg p-2">
                <span className="text-[10px] text-emerald-700 font-bold block">Gaji Pokok Baru:</span>
                <strong className="font-mono text-emerald-900">{fmtRp(newSalary)}</strong>
              </div>
              <div className="bg-white/80 border border-emerald-100 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Periode Penggajian:</span>
                <strong>
                  {asStr(tx.payroll_period_type) === 'BULANAN' || asStr(tx.payroll_period_type) === '1-30'
                    ? '1-30'
                    : '16-15'}
                </strong>
              </div>
              <div className="bg-white/80 border border-emerald-100 rounded-lg p-2">
                <span className="text-[10px] text-slate-500 block">Skema PPh:</span>
                <strong>{asStr(tx.pph_scheme || deductions.pph_scheme) || 'Not Set'}</strong>
              </div>
            </div>
          )}
          {(bankName || bankAcc) && (
            <div className="bg-white/90 border border-emerald-100 rounded-lg p-2 text-[11px]">
              <span className="text-[10px] text-slate-500 block">Rekening Payroll Baru:</span>
              <strong className="font-mono text-slate-800">
                {bankName || '-'} - {bankAcc || '-'} {bankHolder ? `(a/n ${bankHolder})` : ''}
              </strong>
            </div>
          )}
          {allowances.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              {allowances.map((a) => (
                <div
                  key={a.label}
                  className="bg-white/90 border border-emerald-100 rounded-lg p-2 flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="text-[10px] text-slate-500 block">{a.label}</span>
                    <span className="text-[10px] font-mono text-slate-400 line-through">
                      {fmtRp(a.oldVal)}
                    </span>
                  </div>
                  <strong className="font-mono text-emerald-800">{fmtRp(a.newVal)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Perjanjian / Kontrak Kerja */}
      {(hasTetap || hasKontrak || Boolean(tx.contract_no)) && (
        <div className="p-2.5 rounded-xl border bg-violet-50/80 border-violet-200 text-violet-950 space-y-2">
          <div className="flex items-center gap-1.5 font-bold border-b border-violet-200/60 pb-1">
            <FileSignature className="h-3.5 w-3.5 text-violet-600" />
            <span>Detail Perjanjian / Kontrak Kerja</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white/90 p-2 rounded-lg border border-violet-100">
              <span className="text-[10px] text-slate-400 block">Status Hubungan Kerja:</span>
              <strong>{asStr(tx.employment_status) || (hasTetap ? 'PKWTT' : 'PKWT')}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-lg border border-violet-100">
              <span className="text-[10px] text-slate-400 block">No. Perjanjian / SK:</span>
              <strong className="font-mono">{asStr(tx.contract_no) || '-'}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-lg border border-violet-100">
              <span className="text-[10px] text-slate-400 block">Tgl Mulai:</span>
              <strong>{formatDateId(asStr(tx.contract_start_date || tx.effective_date))}</strong>
            </div>
            <div className="bg-white/90 p-2 rounded-lg border border-violet-100">
              <span className="text-[10px] text-slate-400 block">Tgl Berakhir:</span>
              <strong>
                {tx.contract_end_date
                  ? formatDateId(asStr(tx.contract_end_date))
                  : hasTetap
                    ? 'Pensiun (Usia 50 Thn)'
                    : '-'}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* 6. Pengakhiran (Resign / PHK / Pensiun) */}
      {(hasExit || Boolean(tx.exit_interview_no) || asNum(tx.uang_pisah) > 0) && (
        <div className="p-2.5 rounded-xl border bg-rose-50 border-rose-200 text-rose-950 space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold border-b border-rose-200/50 pb-1">
            <LogOut className="h-3.5 w-3.5 text-rose-600" />
            <span>Detail Pengakhiran Hubungan Kerja</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-white/80 p-1.5 rounded-lg border border-rose-100">
              <span className="text-slate-400 block text-[10px]">No Form Exit:</span>
              <strong>{asStr(tx.exit_interview_no) || '-'}</strong>
            </div>
            <div className="bg-white/80 p-1.5 rounded-lg border border-rose-100">
              <span className="text-slate-400 block text-[10px]">Uang Pisah / Kompensasi:</span>
              <strong className="font-mono text-rose-900">{fmtRp(asNum(tx.uang_pisah))}</strong>
            </div>
          </div>
          {Boolean(tx.inventory_returned) && (
            <div className="text-[10px] text-slate-700 bg-white/80 p-1.5 rounded-lg">
              Inventaris Dikembalikan: <strong>{asStr(tx.inventory_returned)}</strong>
            </div>
          )}
          {Boolean(tx.inventory_not_returned) && (
            <div className="text-[10px] text-rose-700 bg-white/80 p-1.5 rounded-lg">
              Inventaris Belum Dikembalikan: <strong>{asStr(tx.inventory_not_returned)}</strong>
            </div>
          )}
          {Boolean(tx.uang_pisah_notes) && (
            <div className="text-[10px] italic text-slate-600">
              Catatan: {asStr(tx.uang_pisah_notes)}
            </div>
          )}
        </div>
      )}

      {/* 7. Pembaruan Data Pribadi (Biodata Sipil) */}
      {personalUpdates && (
        <div className="p-2.5 bg-white rounded-xl border border-indigo-200 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-indigo-900 border-b border-indigo-100 pb-1">
            <UserPen className="h-3.5 w-3.5 text-indigo-600" />
            <span>Pembaruan Data Pribadi / Sipil Pegawai</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div>
              <span className="text-slate-400">NIK (KTP): </span>
              <strong className="font-mono">
                {asStr(personalUpdates.ktp_number || personalUpdates.nik_ktp) || '-'}
              </strong>
            </div>
            <div>
              <span className="text-slate-400">Nama Lengkap: </span>
              <strong>{asStr(personalUpdates.nama_lengkap) || '-'}</strong>
            </div>
            {Boolean(personalUpdates.npwp_number) && (
              <div>
                <span className="text-slate-400">NPWP: </span>
                <strong className="font-mono">{asStr(personalUpdates.npwp_number)}</strong>
              </div>
            )}
            <div>
              <span className="text-slate-400">TTL: </span>
              <strong>
                {[asStr(personalUpdates.pob), asStr(personalUpdates.dob)]
                  .filter(Boolean)
                  .join(', ') || '-'}
              </strong>
            </div>
            <div>
              <span className="text-slate-400">Gender: </span>
              <strong>{asStr(personalUpdates.gender) || '-'}</strong>
            </div>
            <div>
              <span className="text-slate-400">Agama: </span>
              <strong>{asStr(personalUpdates.religion) || '-'}</strong>
            </div>
            <div>
              <span className="text-slate-400">Status Nikah: </span>
              <strong>{asStr(personalUpdates.marital_status) || '-'}</strong>
            </div>
            {Boolean(personalUpdates.spouse_name) && (
              <div>
                <span className="text-slate-400">Pasangan: </span>
                <strong>{asStr(personalUpdates.spouse_name)}</strong>
              </div>
            )}
            <div>
              <span className="text-slate-400">Tanggungan Anak: </span>
              <strong>
                {String(personalUpdates.number_of_dependents ?? puChildren.length)} Anak
              </strong>
            </div>
            {puChildren.length > 0 && (
              <div className="col-span-2 text-[10px] bg-slate-50 p-1.5 rounded-lg border border-slate-100">
                <span className="text-slate-400 font-bold block">Daftar Anak:</span>
                <span className="text-slate-700 font-medium">{puChildren.join(', ')}</span>
              </div>
            )}
            <div>
              <span className="text-slate-400">No HP: </span>
              <strong className="font-mono">{asStr(personalUpdates.phone) || '-'}</strong>
            </div>
            <div>
              <span className="text-slate-400">WhatsApp: </span>
              <strong className="font-mono">
                {asStr(personalUpdates.wa || personalUpdates.phone) || '-'}
              </strong>
            </div>
            {(Boolean(personalUpdates.education_level) ||
              Boolean(personalUpdates.education_major)) && (
              <div className="col-span-2">
                <span className="text-slate-400">Pendidikan: </span>
                <strong>{asStr(personalUpdates.education_level) || '-'}</strong>
                {Boolean(personalUpdates.education_major) && (
                  <> — Jurusan <strong>{asStr(personalUpdates.education_major)}</strong></>
                )}
              </div>
            )}
            {Boolean(personalUpdates.emergency_contact_name) && (
              <div className="col-span-2 text-[10px] bg-rose-50/70 border border-rose-100 p-1.5 rounded-lg">
                <span className="text-rose-500 font-bold block">Kontak Darurat:</span>
                <strong className="text-rose-950">
                  {asStr(personalUpdates.emergency_contact_name)}
                </strong>{' '}
                <span className="text-rose-700">
                  ({asStr(personalUpdates.emergency_contact_relation) || '-'})
                </span>{' '}
                •{' '}
                <strong className="font-mono text-rose-900">
                  {asStr(personalUpdates.emergency_contact_phone) || '-'}
                </strong>
              </div>
            )}
            {Boolean(personalUpdates.address_ktp) && (
              <div className="col-span-2 text-[10px] text-slate-600">
                <span className="text-slate-400 font-semibold">Alamat KTP: </span>
                {asStr(personalUpdates.address_ktp)}
              </div>
            )}
            {Boolean(personalUpdates.address_domicile) && (
              <div className="col-span-2 text-[10px] text-slate-600">
                <span className="text-slate-400 font-semibold">Alamat Domisili: </span>
                {asStr(personalUpdates.address_domicile)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 8. Lampiran Dokumen */}
      {attachedDocs.length > 0 && (
        <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Paperclip className="h-3.5 w-3.5 text-indigo-600" />
              Lampiran Dokumen Persyaratan ({attachedDocs.length})
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {attachedDocs.map((doc) => (
              <a
                key={doc.label}
                href={doc.url}
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 flex items-center justify-between gap-2 transition"
              >
                <span className="text-[11px] font-bold text-slate-700 truncate">{doc.label}</span>
                <span className="text-[10px] font-bold text-indigo-600 flex items-center gap-1 shrink-0">
                  Lihat <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
