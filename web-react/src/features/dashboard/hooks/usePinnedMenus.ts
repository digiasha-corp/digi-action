import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import type { AuthUser } from '@/features/auth/types'
import { DASHBOARD_MENU_GROUPS } from '@/features/dashboard/data/menuGroups'
import { supabase } from '@/lib/supabase'

const DEFAULT_MAX_PINNED = 8

function getStorageKey(userKey: string): string {
  return `DIGIASHA_PINNED_MENUS_${userKey}`
}

function loadLocalKeys(userKey: string): string[] | null {
  try {
    const raw = localStorage.getItem(getStorageKey(userKey))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed)) {
      return parsed.filter((k): k is string => typeof k === 'string')
    }
  } catch {
    // ignore storage errors
  }
  return null
}

function saveLocalKeys(userKey: string, keys: string[] | null): void {
  try {
    if (keys === null) {
      localStorage.removeItem(getStorageKey(userKey))
    } else {
      localStorage.setItem(getStorageKey(userKey), JSON.stringify(keys))
    }
  } catch {
    // ignore
  }
}

async function fetchRemotePinnedMenus(userId: string): Promise<string[] | null> {
  const { data, error } = await supabase
    .from('app_user_preferences')
    .select('home_pinned_menus')
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data) return null
  const raw = data.home_pinned_menus
  if (Array.isArray(raw)) {
    return raw.filter((k): k is string => typeof k === 'string')
  }
  return null
}

async function upsertRemotePinnedMenus(
  userId: string,
  nip: string | null,
  keys: string[],
): Promise<void> {
  const { error } = await supabase.from('app_user_preferences').upsert(
    {
      user_id: userId,
      nip,
      home_pinned_menus: keys,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  )

  if (error) {
    console.warn('[Preferences] Gagal sinkron ke Supabase:', error.message)
  }
}

/**
 * Mengelola Main Menu pilihan user di halaman Home:
 * - Tersinkron ke Supabase (app_user_preferences) lintas perangkat (HP/Laptop/APK)
 * - Tetap menggunakan localStorage sebagai cache instan
 * - Selalu difilter ketat hanya dari menu yang diizinkan untuk jabatan user (allowedKeys)
 */
export function usePinnedMenus(user: AuthUser | null, allowedKeys: string[]) {
  const queryClient = useQueryClient()
  const userKey = user?.nip || user?.id || 'default'
  const queryKey = ['user-pinned-menus', user?.user_id] as const

  const allAllowedItems = useMemo(
    () =>
      DASHBOARD_MENU_GROUPS.flatMap((g) => g.items).filter((item) =>
        allowedKeys.includes(item.key),
      ),
    [allowedKeys],
  )

  const defaultKeys = useMemo(
    () => allAllowedItems.slice(0, DEFAULT_MAX_PINNED).map((item) => item.key),
    [allAllowedItems],
  )

  const { data: remoteKeys } = useQuery({
    queryKey,
    queryFn: async () => {
      const fetched = await fetchRemotePinnedMenus(user!.user_id)
      if (fetched !== null) {
        saveLocalKeys(userKey, fetched)
      }
      return fetched
    },
    enabled: Boolean(user?.user_id),
    initialData: () => loadLocalKeys(userKey),
  })

  const { mutate: syncToSupabase, isPending: isSaving } = useMutation({
    mutationFn: async (nextKeys: string[]) => {
      saveLocalKeys(userKey, nextKeys)
      if (user?.user_id) {
        await upsertRemotePinnedMenus(user.user_id, user.nip, nextKeys)
      }
      return nextKeys
    },
    onMutate: async (nextKeys) => {
      queryClient.setQueryData(queryKey, nextKeys)
    },
  })

  const pinnedKeys = useMemo(() => {
    const source = remoteKeys ?? defaultKeys
    return source.filter((key) => allowedKeys.includes(key))
  }, [remoteKeys, defaultKeys, allowedKeys])

  const pinnedItems = useMemo(
    () =>
      pinnedKeys
        .map((key) => allAllowedItems.find((item) => item.key === key))
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [pinnedKeys, allAllowedItems],
  )

  const toggleMenu = useCallback(
    (key: string) => {
      if (!allowedKeys.includes(key)) return
      const current = (remoteKeys ?? defaultKeys).filter((k) => allowedKeys.includes(k))
      const exists = current.includes(key)
      const next = exists ? current.filter((k) => k !== key) : [...current, key]
      syncToSupabase(next)
    },
    [allowedKeys, remoteKeys, defaultKeys, syncToSupabase],
  )

  const resetDefaults = useCallback(() => {
    syncToSupabase(defaultKeys)
  }, [defaultKeys, syncToSupabase])

  return {
    pinnedKeys,
    pinnedItems,
    isSaving,
    toggleMenu,
    resetDefaults,
  }
}
