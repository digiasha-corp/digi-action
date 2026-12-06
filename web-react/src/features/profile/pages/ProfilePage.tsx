import { useQuery } from '@tanstack/react-query'
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  CreditCard,
  IdCard,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { LoadingSpinner } from '@/components/ui/LoadingSpinner'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { supabase } from '@/lib/supabase'
import { formatDateId } from '@/lib/utils'

interface EmployeeDetailRow {
  nip: string | null
  name: string | null
  email: string | null
  no_hp: string | null
  status_kerja: string | null
  status_karyawan: string | null
  tanggal_bergabung: string | null
  nik_ktp: string | null
  npwp: string | null
  alamat_domisili: string | null
}

async function fetchEmployeeDetail(employeeId: string): Promise<EmployeeDetailRow | null> {
  const { data, error } = await supabase
    .from('hr_employees')
    .select(
      'nip, name, email, no_hp, status_kerja, status_karyawan, tanggal_bergabung, nik_ktp, npwp, alamat_domisili',
    )
    .eq('id', employeeId)
    .single()

  if (error || !data) return null
  return data as EmployeeDetailRow
}

export function ProfilePage() {
  const { user, permissions, logout } = useAuth()
  const navigate = useNavigate()

  const { data: detail, isLoading } = useQuery({
    queryKey: ['employee-profile-detail', user?.id],
    queryFn: () => fetchEmployeeDetail(user!.id),
    enabled: Boolean(user?.id),
  })

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  const displayName = detail?.name || user?.nama || 'Karyawan'
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

  const infoRows = [
    { icon: IdCard, label: 'NIP', value: detail?.nip || user?.nip || '-' },
    { icon: Briefcase, label: 'Jabatan', value: user?.jabatan || user?.role || '-' },
    { icon: Building2, label: 'Cabang / Unit', value: user?.cabang || '-' },
    { icon: MapPin, label: 'Tipe Unit', value: user?.tipe_unit || '-' },
    { icon: Mail, label: 'Email', value: detail?.email || user?.email || '-' },
    { icon: Phone, label: 'No. HP / WhatsApp', value: detail?.no_hp || '-' },
    {
      icon: Calendar,
      label: 'Tanggal Bergabung',
      value: detail?.tanggal_bergabung ? formatDateId(detail.tanggal_bergabung) : '-',
    },
    { icon: CreditCard, label: 'Status Karyawan', value: detail?.status_karyawan || '-' },
    { icon: ShieldCheck, label: 'NPWP', value: detail?.npwp || '-' },
  ]

  return (
    <div className="space-y-4">
      {/* Header Kartu Profil */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 rounded-3xl p-5 text-white shadow-lg border border-teal-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 flex items-center justify-center text-lg font-extrabold shrink-0">
            {initials || <User className="h-6 w-6" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-sm sm:text-base font-bold truncate">{displayName}</h1>
              <Badge tone="success" className="bg-emerald-500/20 text-emerald-300 ring-emerald-400/30">
                <BadgeCheck className="h-3 w-3 mr-1" />
                {detail?.status_kerja || 'AKTIF'}
              </Badge>
            </div>
            <p className="text-xs text-emerald-300 font-medium truncate mt-0.5">
              {user?.jabatan || user?.role || 'Karyawan'}
            </p>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              NIP: {detail?.nip || user?.nip || '-'} • {user?.cabang || 'Pusat'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="px-4 py-2 bg-white/10 hover:bg-rose-500/20 text-slate-100 hover:text-rose-200 border border-white/15 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition shrink-0 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar Akun</span>
        </button>
      </div>

      {/* Rincian Data Kepegawaian */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-xs border border-slate-200/80">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-3.5 bg-indigo-600 rounded-full" />
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Rincian Data Kepegawaian
            </h3>
          </div>
          <span className="text-[10px] text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full font-semibold">
            {permissions.length} Modul Aktif
          </span>
        </div>

        {isLoading ? (
          <LoadingSpinner label="Memuat data kepegawaian..." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {infoRows.map(({ icon: Icon, label, value }) => (
              <div
                key={label}
                className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/70"
              >
                <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 text-slate-600 flex items-center justify-center shrink-0">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                    {label}
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-800 break-words mt-0.5">
                    {value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}

        {detail?.alamat_domisili && (
          <div className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/70">
            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
              Alamat Domisili
            </p>
            <p className="text-xs sm:text-sm font-medium text-slate-700 mt-0.5">
              {detail.alamat_domisili}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
