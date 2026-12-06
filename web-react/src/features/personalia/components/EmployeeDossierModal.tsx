import { useQuery } from '@tanstack/react-query'
import {
  Banknote,
  Briefcase,
  ExternalLink,
  FolderOpen,
  History,
  IdCard,
  Loader2,
  Lock,
  MapPin,
  PhoneCall,
  User,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  fetchEmployeePayrollInfo,
  fetchEmployeePersonalDetail,
  fetchEmployeeTransactions,
} from '@/features/personalia/services/personaliaService'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'
import { formatDateId, formatRupiah } from '@/lib/utils'

type DossierTab = 'personal' | 'job' | 'payroll' | 'history' | 'documents'

interface EmployeeDossierModalProps {
  employee: EmployeeDirectoryItem
  allEmployees: EmployeeDirectoryItem[]
  onClose: () => void
}

function ReadonlyBox({
  label,
  value,
  mono = false,
}: {
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div>
      <label className="block font-semibold text-slate-700 mb-1">{label}</label>
      <div
        className={`w-full bg-slate-100 border border-slate-300 rounded-xl p-2.5 text-slate-900 cursor-not-allowed ${
          mono ? 'font-mono font-bold' : 'font-semibold'
        }`}
      >
        {value || '-'}
      </div>
    </div>
  )
}

/**
 * Modal Detail Personalia (5 Tab) — 100% READ-ONLY (Terkunci).
 * Seluruh perubahan data kepegawaian, jabatan, penempatan, & payroll
 * wajib dilakukan melalui menu Transaksi Karyawan (dengan audit trail & trigger atasan otomatis Supabase).
 */
export function EmployeeDossierModal({
  employee,
  allEmployees,
  onClose,
}: EmployeeDossierModalProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('personal')

  const { data: personal, isLoading: loadingPersonal } = useQuery({
    queryKey: ['dossier-personal', employee.id],
    queryFn: () => fetchEmployeePersonalDetail(employee.id),
  })

  const { data: payroll, isLoading: loadingPayroll } = useQuery({
    queryKey: ['dossier-payroll', employee.id],
    queryFn: () => fetchEmployeePayrollInfo(employee.id),
  })

  const { data: history = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['dossier-history', employee.id],
    queryFn: () => fetchEmployeeTransactions(allEmployees, employee.id),
  })

  const supervisor = employee.supervisor_id
    ? allEmployees.find((e) => e.id === employee.supervisor_id)
    : undefined

  const docCount = personal?.documents.length ?? 0

  return (
    <div
      className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-2xl max-h-[92dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Dossier Gelap — 100% mengikuti index.html v1 */}
        <div className="p-4 bg-slate-900 text-white flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 flex items-center justify-center shrink-0 overflow-hidden">
              {personal?.foto_profile_url ? (
                <img
                  src={personal.foto_profile_url}
                  alt={employee.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-6 w-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1">
                <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-extrabold rounded-full bg-indigo-500/30 text-indigo-200 border border-indigo-400/40">
                  Detail Personalia
                </span>
                <span className="font-mono font-bold text-[11px] bg-indigo-500/20 px-2 py-0.5 rounded text-indigo-300 border border-indigo-500/30">
                  {employee.nip}
                </span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase">
                  {employee.status_kerja}
                </span>
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                    employee.is_active ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
                  }`}
                >
                  {employee.is_active ? 'AKTIF' : 'NONAKTIF'}
                </span>
              </div>
              <h4 className="font-bold text-sm sm:text-base leading-tight mt-1 truncate">
                {employee.name}
              </h4>
              <p className="text-[11px] text-slate-300 truncate">
                {employee.jabatan} • {employee.cabang}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-white/70 hover:text-white p-1 cursor-pointer shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigasi 5 Tab Dossier */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-3 pt-2 space-x-1 text-xs font-bold overflow-x-auto shrink-0">
          {[
            { id: 'personal' as const, label: 'Data Pribadi', icon: IdCard },
            { id: 'job' as const, label: 'Kepegawaian', icon: Briefcase },
            { id: 'payroll' as const, label: 'Payroll', icon: Banknote },
            { id: 'history' as const, label: 'History', icon: History },
            { id: 'documents' as const, label: 'Berkas', icon: FolderOpen, count: docCount },
          ].map(({ id, label, icon: Icon, count }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-3 py-2 rounded-t-xl whitespace-nowrap flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-white text-indigo-700 border-t border-x border-slate-200 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${id === 'documents' ? 'text-amber-500' : ''}`} />
                <span>{label}</span>
                {typeof count === 'number' && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200 text-slate-700">
                    {count}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        {/* Content Dossier (100% Read-Only) */}
        <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-4">
          {/* TAB 1: DATA PRIBADI */}
          {activeTab === 'personal' &&
            (loadingPersonal || !personal ? (
              <div className="p-10 text-center text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
                Memuat data pribadi...
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Identitas Kependudukan
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadonlyBox label="Nama Lengkap:" value={employee.name} />
                    <ReadonlyBox label="NIK KTP:" value={personal.ktp_number} mono />
                    <ReadonlyBox label="Nomor NPWP:" value={personal.npwp} mono />
                    <ReadonlyBox label="Agama:" value={personal.religion} />
                    <ReadonlyBox label="Tempat Lahir:" value={personal.pob} />
                    <ReadonlyBox
                      label="Tanggal Lahir:"
                      value={personal.dob ? formatDateId(personal.dob) : '-'}
                    />
                    <ReadonlyBox label="Jenis Kelamin:" value={personal.gender} />
                    <ReadonlyBox label="Status Pernikahan:" value={personal.marital_status} />
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Data Keluarga &amp; Anak
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadonlyBox
                      label="Nama Istri / Suami (Pasangan):"
                      value={personal.spouse_name}
                    />
                    <ReadonlyBox label="Jumlah Anak:" value={String(personal.children_count)} />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Daftar Nama Anak:
                    </label>
                    <div className="p-2.5 bg-white border border-slate-200 rounded-xl min-h-[40px]">
                      {personal.children_names.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-800 font-medium">
                          {personal.children_names.map((child, idx) => (
                            <li key={idx}>{child}</li>
                          ))}
                        </ul>
                      ) : (
                        <span className="text-slate-400 italic text-[11px]">
                          - Tidak ada data anak terdaftar -
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Alamat &amp; Geotagging Domisili
                  </span>
                  <ReadonlyBox label="Alamat Sesuai KTP:" value={personal.address_ktp} />
                  <ReadonlyBox label="Alamat Domisili Saat Ini:" value={personal.address_domicile} />
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Latitude Domisili:
                      </label>
                      {personal.domicile_lat && personal.domicile_lng ? (
                        <a
                          href={`https://maps.google.com/?q=${personal.domicile_lat},${personal.domicile_lng}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-mono text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                        >
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{personal.domicile_lat}</span>
                        </a>
                      ) : (
                        <div className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-mono text-slate-500">
                          -
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Longitude Domisili:
                      </label>
                      <div className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-mono text-slate-600">
                        {personal.domicile_lng || '-'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                    <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                      Kontak
                    </span>
                    <ReadonlyBox label="Nomor HP:" value={personal.phone} mono />
                    <ReadonlyBox label="Nomor WhatsApp:" value={personal.whatsapp} mono />
                  </div>
                  <div className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-2xl space-y-2">
                    <span className="text-[10px] font-bold text-rose-800 uppercase flex items-center gap-1">
                      <PhoneCall className="h-3 w-3" /> Kontak Darurat
                    </span>
                    <ReadonlyBox label="Nama Kontak:" value={personal.emergency_contact_name} />
                    <ReadonlyBox label="Hubungan:" value={personal.emergency_contact_relation} />
                    <ReadonlyBox
                      label="No HP Darurat:"
                      value={personal.emergency_contact_phone}
                      mono
                    />
                  </div>
                </div>
              </div>
            ))}

          {/* TAB 2: KEPEGAWAIAN (100% READ-ONLY / TERKUNCI) */}
          {activeTab === 'job' && (
            <div className="space-y-3.5">
              <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-start gap-2 text-[11px] text-amber-900">
                <Lock className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  Seluruh data kepegawaian terkunci (Read-Only). Perubahan jabatan, unit, status
                  kerja, atau kontrak wajib melalui menu <strong>Transaksi Karyawan</strong>.
                  Atasan langsung otomatis dihitung oleh sistem hierarki database.
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                  Informasi Kepegawaian &amp; Penempatan
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ReadonlyBox label="NIP:" value={employee.nip} mono />
                  <ReadonlyBox label="Email Kerja:" value={employee.email} />
                  <ReadonlyBox label="Jabatan Aktif:" value={employee.jabatan} />
                  <ReadonlyBox label="Unit / Cabang:" value={employee.cabang} />
                  <ReadonlyBox label="Status Kerja:" value={employee.status_kerja} />
                  <ReadonlyBox
                    label="Status Akun:"
                    value={employee.is_active ? 'AKTIF' : 'NONAKTIF'}
                  />
                  <ReadonlyBox
                    label="Tanggal Bergabung:"
                    value={employee.tanggal_masuk ? formatDateId(employee.tanggal_masuk) : '-'}
                  />
                  <ReadonlyBox
                    label="Akhir Kontrak:"
                    value={
                      employee.tanggal_selesai_kontrak
                        ? formatDateId(employee.tanggal_selesai_kontrak)
                        : '-'
                    }
                  />
                </div>
                <ReadonlyBox
                  label="Atasan Langsung (Otomatis dari Hierarki Jabatan & Unit):"
                  value={
                    supervisor
                      ? `${supervisor.name} (${supervisor.nip}) — ${supervisor.jabatan}`
                      : 'Puncak / Tidak Ada Atasan'
                  }
                />
              </div>
            </div>
          )}

          {/* TAB 3: PAYROLL (100% READ-ONLY) */}
          {activeTab === 'payroll' &&
            (loadingPayroll ? (
              <div className="p-10 text-center text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-emerald-600 mx-auto mb-1.5" />
                Memuat data payroll...
              </div>
            ) : !payroll ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500">
                Belum ada riwayat komponen payroll tercatat untuk karyawan ini.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Struktur Remunerasi Aktif{' '}
                    {payroll.effective_date
                      ? `(Efektif ${formatDateId(payroll.effective_date)})`
                      : ''}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ReadonlyBox label="Gaji Pokok:" value={formatRupiah(payroll.basic_salary)} />
                    <ReadonlyBox
                      label="Tunjangan Jabatan:"
                      value={formatRupiah(payroll.allowance_jabatan)}
                    />
                    <ReadonlyBox
                      label="Tunjangan Transport:"
                      value={formatRupiah(payroll.allowance_transport)}
                    />
                    <ReadonlyBox
                      label="Tunjangan Komunikasi:"
                      value={formatRupiah(payroll.allowance_komunikasi)}
                    />
                    <ReadonlyBox
                      label="Tunjangan Tempat Tinggal:"
                      value={formatRupiah(payroll.allowance_tempat_tinggal)}
                    />
                  </div>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
                    Informasi Rekening Penggajian
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <ReadonlyBox label="Bank:" value={payroll.bank_name} />
                    <ReadonlyBox label="No. Rekening:" value={payroll.bank_account_no} mono />
                    <ReadonlyBox label="Atas Nama:" value={payroll.bank_account_holder} />
                  </div>
                </div>
              </div>
            ))}

          {/* TAB 4: HISTORY (100% READ-ONLY) */}
          {activeTab === 'history' &&
            (loadingHistory ? (
              <div className="p-10 text-center text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-amber-500 mx-auto mb-1.5" />
                Memuat riwayat karir &amp; transaksi...
              </div>
            ) : history.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500">
                Belum ada riwayat transaksi untuk karyawan ini.
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((tx) => (
                  <div
                    key={tx.id}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="flex flex-wrap gap-1">
                        {tx.transaction_types.map((tp) => (
                          <span
                            key={tp}
                            className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700"
                          >
                            {tp}
                          </span>
                        ))}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Efektif: <strong>{formatDateId(tx.effective_date)}</strong> • Status:{' '}
                        <strong>{tx.status}</strong>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ))}

          {/* TAB 5: BERKAS (100% READ-ONLY) */}
          {activeTab === 'documents' &&
            (docCount === 0 ? (
              <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl text-slate-500">
                Belum ada berkas dokumen terlampir untuk karyawan ini.
              </div>
            ) : (
              <div className="space-y-2">
                {personal?.documents.map((doc, idx) => (
                  <a
                    key={idx}
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-3 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2 transition"
                  >
                    <span className="font-bold text-slate-800">{doc.label}</span>
                    <ExternalLink className="h-4 w-4 text-indigo-600" />
                  </a>
                ))}
              </div>
            ))}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50 pb-safe flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-xl text-xs cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}
