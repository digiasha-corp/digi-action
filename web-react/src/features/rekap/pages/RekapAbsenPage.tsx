import { useAuth } from '@/features/auth/hooks/AuthContext'
import { AttendanceCalendarView } from '@/features/rekap/components/AttendanceCalendarView'

export function RekapAbsenPage() {
  const { user } = useAuth()

  if (!user?.nip) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-xs text-slate-500">
        Data NIP akun Anda belum tersedia untuk memuat kalender presensi.
      </div>
    )
  }

  return (
    <div className="pb-6">
      <AttendanceCalendarView nip={user.nip} />
    </div>
  )
}
