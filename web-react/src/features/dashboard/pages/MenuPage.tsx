import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { MenuGridSection } from '@/features/dashboard/components/MenuGridSection'
import { DASHBOARD_MENU_GROUPS } from '@/features/dashboard/data/menuGroups'
import { fetchPendingApprovalCount } from '@/features/dashboard/services/dashboardService'

/**
 * Halaman Menu — menampilkan seluruh fitur aplikasi sesuai pengelompokan & RBAC.
 */
export function MenuPage() {
  const { user, permissions } = useAuth()
  const canApprove = permissions.includes('persetujuan')

  const { data: pendingApprovalCount = 0 } = useQuery({
    queryKey: ['dashboard-pending-approvals', user?.nip],
    queryFn: () => fetchPendingApprovalCount(user?.nip ?? null),
    enabled: Boolean(user?.nip) && canApprove,
  })

  return (
    <div className="space-y-4">
      {DASHBOARD_MENU_GROUPS.map((group) => (
        <MenuGridSection
          key={group.id}
          group={group}
          allowedKeys={permissions}
          pendingApprovalCount={pendingApprovalCount}
        />
      ))}
    </div>
  )
}
