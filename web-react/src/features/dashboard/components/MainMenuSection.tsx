import { Check, CloudCheck, Construction, LayoutGrid, Loader2, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DASHBOARD_MENU_GROUPS } from '@/features/dashboard/data/menuGroups'
import type { DashboardMenuItem } from '@/features/dashboard/types'

interface MainMenuSectionProps {
  pinnedItems: DashboardMenuItem[]
  pinnedKeys: string[]
  allowedKeys: string[]
  pendingApprovalCount: number
  isSaving?: boolean
  onToggleMenu: (key: string) => void
  onResetDefaults: () => void
}

export function MainMenuSection({
  pinnedItems,
  pinnedKeys,
  allowedKeys,
  pendingApprovalCount,
  isSaving = false,
  onToggleMenu,
  onResetDefaults,
}: MainMenuSectionProps) {
  const navigate = useNavigate()
  const [isModalOpen, setIsModalOpen] = useState(false)

  return (
    <>
      <div className="bg-white rounded-3xl p-3.5 shadow-xs border border-slate-200/80">
        <div className="flex items-center justify-between mb-3 px-1 gap-2">
          <div className="flex items-center space-x-2">
            <div className="w-2 h-3.5 bg-teal-600 rounded-full" />
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Main Menu
            </h4>
          </div>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="text-[11px] text-teal-700 bg-teal-50 hover:bg-teal-100 px-2.5 py-1 rounded-full font-semibold flex items-center space-x-1 transition cursor-pointer"
            >
              <SlidersHorizontal className="h-3 w-3" />
              <span>Atur Menu</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/menu')}
              className="text-[11px] text-slate-600 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-full font-semibold flex items-center space-x-1 transition cursor-pointer"
            >
              <LayoutGrid className="h-3 w-3" />
              <span>Semua</span>
            </button>
          </div>
        </div>

        {pinnedItems.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs text-slate-500">
              Belum ada menu yang dipilih untuk halaman Home.
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-3.5 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition cursor-pointer"
            >
              Pilih Menu Favorit
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 text-center">
            {pinnedItems.map((item) => {
              const Icon = item.icon
              const showBadge = item.key === 'persetujuan' && pendingApprovalCount > 0

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => navigate(item.to)}
                  className={`group flex flex-col items-center p-2 rounded-2xl ${item.hoverBgClass} transition active:scale-95 cursor-pointer relative`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${item.gradientClass} text-white flex items-center justify-center shadow-sm group-hover:shadow transition relative ${
                      item.underConstruction ? 'opacity-80' : ''
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {showBadge && (
                      <span className="absolute -top-1.5 -right-1.5 text-[9px] bg-rose-500 text-white font-bold px-1.5 py-0.5 rounded-full shadow border-2 border-white">
                        {pendingApprovalCount}
                      </span>
                    )}
                    {item.underConstruction && (
                      <span
                        title="Under Construction"
                        className="absolute -top-2 -right-2 text-[8px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-full shadow border-2 border-white inline-flex items-center gap-0.5 uppercase tracking-tight"
                      >
                        <Construction className="h-2.5 w-2.5" />
                        <span>Dev</span>
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-bold text-slate-700 mt-1.5 leading-tight ${item.hoverTextClass}`}
                  >
                    {item.label}
                  </span>
                  <span className="text-[9px] text-slate-400">{item.subtitle}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal Atur Main Menu — hanya menampilkan menu sesuai hak akses jabatan */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg max-h-[85dvh] rounded-t-3xl sm:rounded-3xl shadow-xl flex flex-col overflow-hidden">
            <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">Atur Main Menu Home</h3>
                <p className="text-[11px] text-slate-300">
                  Khusus menu sesuai hak akses jabatan Anda ({pinnedKeys.length} dipilih)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {DASHBOARD_MENU_GROUPS.map((group) => {
                const groupItems = group.items.filter((i) => allowedKeys.includes(i.key))
                if (groupItems.length === 0) return null

                return (
                  <div key={group.id} className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <div className={`w-1.5 h-3 ${group.accentBarClass} rounded-full`} />
                      <h5 className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        {group.title}
                      </h5>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {groupItems.map((item) => {
                        const Icon = item.icon
                        const isSelected = pinnedKeys.includes(item.key)

                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => onToggleMenu(item.key)}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                              isSelected
                                ? 'border-teal-500 bg-teal-50/70'
                                : 'border-slate-200 bg-white hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div
                                className={`w-8 h-8 rounded-xl bg-gradient-to-br ${item.gradientClass} text-white flex items-center justify-center shrink-0`}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {item.label}
                                </p>
                                <p className="text-[10px] text-slate-400 truncate">
                                  {item.subtitle}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${
                                isSelected
                                  ? 'bg-teal-600 border-teal-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3" />}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 pb-safe flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 rounded-xl hover:bg-slate-200/70 transition cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
                <span className="text-[11px] text-slate-500 flex items-center gap-1">
                  {isSaving ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin text-teal-600" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <CloudCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Tersinkron</span>
                    </>
                  )}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow transition cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
