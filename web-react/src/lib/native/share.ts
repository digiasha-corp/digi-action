import { platform } from '@/lib/platform'

export interface SharePayload {
  title: string
  text?: string
  url?: string
}

/**
 * Single Native Adapter untuk Share & Download File (misal: Slip Gaji PDF, Laporan WA).
 * - Web / Safari iPhone: Web Share API dengan fallback clipboard/download.
 * - Capacitor APK (Fase 4): sambungkan @capacitor/share & @capacitor/filesystem di sini.
 */
export async function shareContent(payload: SharePayload): Promise<boolean> {
  if (platform.isNative()) {
    // TODO(Fase 4 - Capacitor): Integrasikan @capacitor/share di sini
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    await navigator.share(payload)
    return true
  }

  const fallbackText = [payload.title, payload.text, payload.url]
    .filter(Boolean)
    .join('\n')

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    await navigator.clipboard.writeText(fallbackText)
    return true
  }

  return false
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
