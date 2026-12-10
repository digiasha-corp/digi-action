import { Construction } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { DashboardMenuGroup } from '@/features/dashboard/types'

interface MenuGridSectionProps {
  group: DashboardMenuGroup
  allowedKeys: string[]
  pendingApprovalCount?: number
}

export function MenuGridSection({
  group,
  allowedKeys,
  pendingApprovalCount = 0,
}: MenuGridSectionProps) {
  const navigate = useNavigate()
  const visibleItems = group.items.filter((item) => allowedKeys.includes(item.key))

  if (visibleItems.length === 0) return null

  return (
    <div className="bg-white rounded-3xl p-3.5 shadow-xs border border-slate-200/80">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-3.5 ${group.accentBarClass} rounded-full`} />
          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            {group.title}
          </h4>
        </div>
        <span className={`text-[10px] ${group.badgeClass} px-2 py-0.5 rounded-full font-semibold`}>
          {group.badgeText}
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2 text-center">
        {visibleItems.map((item) => {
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
    </div>
  )
}
