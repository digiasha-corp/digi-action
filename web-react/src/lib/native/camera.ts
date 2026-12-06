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
 * - Web / Safari iPhone / Chrome Android: menggunakan <input type="file"> yang dipasang
 *   sementara ke document.body agar event `change` tidak hilang saat OS Camera app kembali.
 * - Capacitor APK (Fase 4): sambungkan @capacitor/camera di sini tanpa mengubah fitur.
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
    input.setAttribute('capture', facingMode)
    input.style.position = 'fixed'
    input.style.left = '-9999px'
    input.style.top = '0'
    input.style.opacity = '0'
    input.style.pointerEvents = 'none'

    let settled = false
    const cleanup = () => {
      input.removeEventListener('change', onChange)
      input.removeEventListener('cancel', onCancel)
      if (input.parentNode) {
        input.parentNode.removeChild(input)
      }
    }

    const finish = (result: CapturedPhoto | null) => {
      if (settled) return
      settled = true
      cleanup()
      resolve(result)
    }

    const onChange = () => {
      const file = input.files?.[0]
      if (!file) {
        finish(null)
        return
      }
      finish({
        file,
        previewUrl: URL.createObjectURL(file),
        mimeType: file.type || 'image/jpeg',
      })
    }

    const onCancel = () => finish(null)

    input.addEventListener('change', onChange)
    input.addEventListener('cancel', onCancel)
    document.body.appendChild(input)
    input.click()
  })
}
