import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  getStoredAuthUser,
  loginWithEmailOrNip,
  logoutSession,
  saveStoredAuthUser,
} from '@/features/auth/services/authService'
import {
  fetchJobPositionPermissions,
  getPermissionsForUser,
} from '@/features/auth/services/permissions'
import type { AuthUser, LoginResult } from '@/features/auth/types'

interface AuthContextValue {
  user: AuthUser | null
  permissions: string[]
  isAuthenticated: boolean
  login: (identifier: string, password: string) => Promise<LoginResult>
  logout: () => Promise<void>
  markPasswordChanged: () => void
  refreshPermissions: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredAuthUser())

  // Sinkronisasi ulang hak akses jabatan dari Supabase setiap kali sesi aktif dimuat
  useEffect(() => {
    if (!user?.role_id) return
    let cancelled = false

    fetchJobPositionPermissions(user.role_id).then((freshPerms) => {
      if (cancelled || !freshPerms) return
      setUser((prev) => {
        if (!prev) return prev
        const sameLength = prev.permissions.length === freshPerms.length
        const sameItems = sameLength && prev.permissions.every((p, idx) => p === freshPerms[idx])
        if (sameItems) return prev
        const updated: AuthUser = { ...prev, permissions: freshPerms }
        saveStoredAuthUser(updated)
        return updated
      })
    })

    return () => {
      cancelled = true
    }
  }, [user?.role_id])

  const login = useCallback(async (identifier: string, password: string): Promise<LoginResult> => {
    const res = await loginWithEmailOrNip(identifier, password)
    if (res.success && res.user) {
      setUser(res.user)
    }
    return res
  }, [])

  const logout = useCallback(async (): Promise<void> => {
    await logoutSession()
    setUser(null)
  }, [])

  const markPasswordChanged = useCallback(() => {
    setUser((prev) => {
      if (!prev) return prev
      const updated: AuthUser = { ...prev, status_ganti_pass: false }
      saveStoredAuthUser(updated)
      return updated
    })
  }, [])

  const refreshPermissions = useCallback(async () => {
    if (!user?.role_id) return
    const freshPerms = await fetchJobPositionPermissions(user.role_id)
    if (!freshPerms) return
    setUser((prev) => {
      if (!prev) return prev
      const updated: AuthUser = { ...prev, permissions: freshPerms }
      saveStoredAuthUser(updated)
      return updated
    })
  }, [user?.role_id])

  const permissions = useMemo(() => getPermissionsForUser(user), [user])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      permissions,
      isAuthenticated: Boolean(user),
      login,
      logout,
      markPasswordChanged,
      refreshPermissions,
    }),
    [user, permissions, login, logout, markPasswordChanged, refreshPermissions],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider')
  }
  return ctx
}
