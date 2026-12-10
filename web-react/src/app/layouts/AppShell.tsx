import { ChevronLeft, Home, LayoutGrid, Power, User } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { ForceChangePasswordModal } from '@/features/auth/components/ForceChangePasswordModal'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { cn } from '@/lib/utils'

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Digi Action',
  '/menu': 'Semua Menu',
  '/profile': 'Akun & Kepegawaian',
  '/visit': 'Form Visit FAC',
  '/visit_md': 'Form Visit MD',
  '/visit_dynamic': 'Form Kunjungan Dinamis',
  '/visit_form_builder': 'Builder Form Visit Dinamis',
  '/pipeline': 'Pipeline Onboarding',
  '/gps': 'GPS Maintenance',
  '/priority': 'Priority FAC',
  '/priority_md': 'Priority Visit MD',
  '/assignment': 'Assign Concern Visit',
  '/fac': 'Report GPS',
  '/absensi': 'Presensi Kehadiran',
  '/izin': 'Pengajuan Izin',
  '/persetujuan': 'Pusat Persetujuan',
  '/settings': 'In-App Management',
  '/history': 'Riwayat Aktivitas PIC',
  '/rekap_absen': 'Rekap Presensi & Kalender',
  '/rekap_tim': 'Presensi Tim & Monitoring PIC',
  '/slip_gaji': 'E-Slip Gaji Karyawan',
  '/personalia': 'Data Karyawan & Personalia',
  '/laporan_activity': 'Laporan Activity & Monitoring Kunjungan',
  '/cover_area_management': 'Manajemen Cover Area',
  '/ketentuan': 'Pustaka Ketentuan & SOP',
  '/sop_management': 'SOP & Policy Management',
  '/organization_setting': 'Organization Setting',
  '/banner_info': 'Banner Info',
  '/stok_gps': 'Stok GPS',
}

const PRIMARY_TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/menu', label: 'Menu', icon: LayoutGrid },
  { to: '/profile', label: 'Akun', icon: User },
]

const ROOT_TAB_PATHS = new Set(['/', '/menu', '/profile'])

export function AppShell() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  const isRootTab = ROOT_TAB_PATHS.has(location.pathname)
  const isHome = location.pathname === '/'
  const pageTitle = ROUTE_TITLES[location.pathname] || 'Digi Action'

  useEffect(() => {
    document.title = isHome ? 'Digi Action' : `Digi Action - ${pageTitle}`
  }, [isHome, pageTitle])

  const uName = user?.nama || user?.email || 'Pengguna'
  const uRole = user?.role || user?.role_id || 'Karyawan'
  const areaSuffix = user?.area_cover ? ` • Area: ${user.area_cover}` : ''
  const subtitle = `${uName} • ${uRole}${areaSuffix}`

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1)
    } else {
      navigate('/')
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="bg-slate-100 text-slate-800 antialiased min-h-dvh font-sans flex flex-col">
      {/* HEADER UTAMA — sticky, vertically centered + safe-area top */}
      <header className="bg-slate-900 text-white pt-safe sticky top-0 z-40 shadow w-full">
        <div className="max-w-7xl mx-auto px-3 py-3 flex justify-between items-center w-full">
          <div className="flex items-center space-x-2 min-w-0">
            {!isRootTab && (
              <button
                type="button"
                onClick={handleBack}
                className="text-slate-300 hover:text-white p-1 rounded-lg transition cursor-pointer shrink-0"
                aria-label="Kembali"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/profile')}
              title="Lihat Profil"
              className="text-left min-w-0 truncate cursor-pointer hover:bg-slate-800 px-1.5 py-0.5 -ml-1.5 rounded-md transition"
            >
              <h2 className="font-bold text-xs sm:text-sm leading-tight truncate">
                {isRootTab ? 'Digi Action' : pageTitle}
              </h2>
              <p className="text-[10px] sm:text-xs text-emerald-400 leading-tight truncate mt-0.5">
                {subtitle}
              </p>
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="text-slate-300 hover:text-red-400 text-xs px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 flex items-center space-x-1.5 shrink-0 ml-2 transition cursor-pointer"
          >
            <Power className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>

        {/* TOP NAVIGATION BAR KHUSUS DESKTOP (>= 768px) — tepat di bawah header */}
        <nav className="hidden md:block bg-white border-b border-slate-200 text-slate-600">
          <div className="max-w-7xl mx-auto px-3 flex items-center space-x-1">
            {PRIMARY_TABS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-colors',
                    isActive
                      ? 'border-teal-600 text-teal-700 bg-teal-50/50'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50',
                  )
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      {/* KONTEN UTAMA */}
      <main className="w-full flex-1 px-3 py-4 pb-24 md:pb-8 max-w-7xl mx-auto">
        <Outlet />
      </main>

      {/* BOTTOM NAVIGATION BAR KHUSUS MOBILE (< 768px) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <div className="grid grid-cols-3 h-16 max-w-lg mx-auto">
          {PRIMARY_TABS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
                  isActive ? 'text-teal-600' : 'text-slate-400 hover:text-slate-700',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'px-3.5 py-1 rounded-full transition-colors',
                      isActive && 'bg-teal-50',
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="leading-none">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      {/* MODAL WAJIB GANTI SANDI (setelah direset Admin) */}
      <ForceChangePasswordModal />
    </div>
  )
}
