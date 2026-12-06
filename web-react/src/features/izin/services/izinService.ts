import type { SubmitIzinInput, SubmitIzinResult, SupervisorInfo } from '@/features/izin/types'
import { SUPABASE_MEDIA_BUCKET, supabase } from '@/lib/supabase'

/**
 * Ambil data PIC Approval (atasan langsung) dari hr_employees.supervisor_id.
 */
export async function fetchLiveSupervisor(nip: string | null): Promise<SupervisorInfo> {
  const fallback: SupervisorInfo = { nip: '-', nama: 'Atasan Langsung' }
  if (!nip) return fallback

  try {
    const { data: myData } = await supabase
      .from('hr_employees')
      .select('supervisor_id')
      .eq('nip', nip)
      .single()

    if (myData?.supervisor_id) {
      const { data: spvData } = await supabase
        .from('hr_employees')
        .select('nip, name')
        .eq('id', myData.supervisor_id)
        .single()

      if (spvData?.nip) {
        return {
          nip: String(spvData.nip),
          nama: String(spvData.name || 'Atasan Langsung'),
        }
      }
    }
  } catch {
    // fallback
  }

  return fallback
}

async function compressSelfie(file: File, maxDimension = 1024, quality = 0.75): Promise<Blob> {
  if (typeof document === 'undefined' || !file.type.startsWith('image/')) {
    return file
  }
  try {
    const objectUrl = URL.createObjectURL(file)
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal memuat gambar'))
      el.src = objectUrl
    })
    URL.revokeObjectURL(objectUrl)

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    )
    return blob || file
  } catch {
    return file
  }
}

async function uploadIzinSelfie(file: File, nip: string): Promise<string> {
  const safeNip = (nip || 'USER').replace(/[^a-zA-Z0-9_-]/g, '')
  const filePath = `absensi/IZIN-${safeNip}-${Date.now()}.jpg`
  const blob = await compressSelfie(file)

  const { error } = await supabase.storage.from(SUPABASE_MEDIA_BUCKET).upload(filePath, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  })

  if (error) {
    throw new Error(`Gagal mengunggah foto verifikasi: ${error.message}`)
  }

  const { data } = supabase.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(filePath)
  return data.publicUrl
}

/**
 * Simpan pengajuan izin ke hr_izin_log, identik dengan supabaseSubmitIzin() di app.js v1.
 */
export async function submitIzin(input: SubmitIzinInput): Promise<SubmitIzinResult> {
  const now = new Date()
  const izinId = `IZN-${Date.now()}-${Math.floor(Math.random() * 1000)}`

  let selfieUrl = ''
  if (input.selfieFile) {
    selfieUrl = await uploadIzinSelfie(input.selfieFile, input.nip)
  }

  let finalPicNip = input.picApprovalNip || '-'
  const finalPicNama = input.picApprovalNama || 'Atasan Langsung'
  if (finalPicNip.length > 20 && finalPicNip.includes('-')) {
    finalPicNip = '-'
  }

  const finalCatatan =
    input.jenisIzin === 'Datang Terlambat' && input.jamTiba
      ? `[Est. Tiba: ${input.jamTiba}] ${input.catatan}`
      : input.catatan

  const payload = {
    izin_id: izinId,
    timestamp: now.toISOString(),
    nip: input.nip || '-',
    nama: input.nama || 'Karyawan',
    cabang: input.cabang || '-',
    jenis_izin: input.jenisIzin,
    tgl_mulai: input.tglMulai || now.toISOString().slice(0, 10),
    tgl_selesai: input.tglSelesai || input.tglMulai || now.toISOString().slice(0, 10),
    catatan: finalCatatan || '-',
    lat: Number(input.lat || 0),
    long: Number(input.long || 0),
    selfie_url: selfieUrl,
    pic_approval_nip: finalPicNip,
    pic_approval_nama: finalPicNama,
    status_approval: 'PENDING',
  }

  const { error } = await supabase.from('hr_izin_log').insert([payload])
  if (error) {
    throw new Error(`Gagal menyimpan pengajuan izin: ${error.message}`)
  }

  return {
    success: true,
    izinId,
    message: `Pengajuan Izin "${input.jenisIzin}" berhasil dikirimkan ke PIC Approval (${finalPicNama}).`,
  }
}
