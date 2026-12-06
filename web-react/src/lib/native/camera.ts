import { platform } from '@/lib/platform'

export interface CapturedPhoto {
  file: File
  previewUrl: string
  mimeType: string
}

export interface CapturePhotoOptions {
  /** 'user' untuk kamera depan (selfie absensi), 'environment' untuk kamera belakang (visit) */
  facingMode?: 'user' | 'environment'
}

/**
 * Single Native Adapter untuk Kamera.
 * - Web / Safari iPhone: menggunakan input file capture bawaan browser.
 * - Capacitor APK (Fase 4): cukup sambungkan @capacitor/camera di sini tanpa mengubah halaman fitur.
 */
export async function capturePhoto(
  options: CapturePhotoOptions = {},
): Promise<CapturedPhoto | null> {
  const { facingMode = 'environment' } = options

  if (platform.isNative()) {
    // TODO(Fase 4 - Capacitor): Integrasikan @capacitor/camera di sini
  }

  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.capture = facingMode

    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) {
        resolve(null)
        return
      }
      resolve({
        file,
        previewUrl: URL.createObjectURL(file),
        mimeType: file.type || 'image/jpeg',
      })
    }

    input.oncancel = () => resolve(null)
    input.click()
  })
}
