import { CalendarCheck, Home, MapPin, User } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { cn } from '@/lib/utils'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/absensi', label: 'Absensi', icon: CalendarCheck },
  { to: '/visit', label: 'Visit', icon: MapPin },
  { to: '/profile', label: 'Profil', icon: User },
]

export function AppShell() {
  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-slate-100 text-slate-800">
      {/* Sidebar Desktop (>= 768px) */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-slate-900 text-white shrink-0">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-800">
          <img
            src="/logo-digi-action.png"
            alt="Digi Action"
            className="h-9 w-auto object-contain"
          />
          <div>
            <p className="text-sm font-bold tracking-wide">DIGI ACTION</p>
            <p className="text-[11px] text-slate-400">v2 React Workspace</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar Mobile (< 768px) */}
        <header className="md:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 pt-safe shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-digi-action.png"
              alt="Digi Action"
              className="h-7 w-auto object-contain"
            />
            <span className="text-sm font-bold tracking-wide">DIGI ACTION</span>
          </div>
          <span className="text-[11px] text-emerald-400 font-medium">v2 React</span>
        </header>

        <main className="flex-1 p-4 md:p-6 pb-24 md:pb-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>

        {/* Bottom Navigation Mobile (< 768px) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 pb-safe shadow-sm">
          <div className="grid grid-cols-4 h-16">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                    isActive ? 'text-indigo-600' : 'text-slate-500',
                  )
                }
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  )
}
