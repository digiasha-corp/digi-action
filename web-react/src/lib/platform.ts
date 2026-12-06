import { Capacitor } from '@capacitor/core'

export type PlatformType = 'android' | 'ios' | 'web'

export const platform = {
  /** True jika berjalan di dalam Capacitor Native APK / IPA */
  isNative: (): boolean => Capacitor.isNativePlatform(),

  /** Mengembalikan 'android' | 'ios' | 'web' */
  getPlatform: (): PlatformType => {
    const current = Capacitor.getPlatform()
    if (current === 'android' || current === 'ios') return current
    return 'web'
  },

  isAndroidNative: (): boolean => Capacitor.getPlatform() === 'android',
  isIOSNative: (): boolean => Capacitor.getPlatform() === 'ios',
  isWeb: (): boolean => !Capacitor.isNativePlatform(),

  /** True jika dibuka lewat browser Safari/Chrome di iPhone/iPad */
  isIOSBrowser: (): boolean => {
    if (Capacitor.isNativePlatform() || typeof navigator === 'undefined') return false
    return /iPad|iPhone|iPod/.test(navigator.userAgent)
  },

  /** True jika dijalankan sebagai PWA Standalone (Add to Home Screen) */
  isStandalonePWA: (): boolean => {
    if (typeof window === 'undefined') return false
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      nav.standalone === true
    )
  },
}
