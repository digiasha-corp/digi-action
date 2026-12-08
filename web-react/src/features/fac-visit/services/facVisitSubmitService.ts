import type { AuthUser } from '@/features/auth/types'
import { getTodayWibIso, isUnitNearJTO } from '@/features/fac-visit/services/facMasterService'
import type {
  OnboardingValidationState,
  StockMediaItem,
  UnitCheckFormState,
} from '@/features/fac-visit/types'
import { supabase } from '@/lib/supabase'

const MEDIA_BUCKET = import.meta.env.VITE_SUPABASE_MEDIA_BUCKET || 'digiasha-media'

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl)
  return res.blob()
}

async function uploadMediaBlob(
  blob: Blob,
  folder: string,
  prefix: string,
  ext = 'jpg',
): Promise<string> {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'MEDIA'
  const fileName = `${folder}/${safePrefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`
  const contentType =
    blob.type || (ext === 'mp4' ? 'video/mp4' : ext === 'webm' ? 'video/webm' : 'image/jpeg')

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(fileName, blob, {
    contentType,
    upsert: true,
  })
  if (error) {
    throw new Error(`Gagal mengunggah media (${prefix}): ${error.message}`)
  }

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(fileName)
  return data.publicUrl
}

function isMitraGroup1Done(lokasi: string, bertemu: string): boolean {
  const lok = lokasi.toLowerCase()
  const bert = bertemu.toLowerCase()
  return lok.includes('showroom') || bert.includes('owner')
}

function isUnitVisitDone(u: UnitCheckFormState, bertemu: string): boolean {
  const isTerlihat = u.terlihat === 'Ya'
  const isOwner = bertemu.toLowerCase().includes('owner')
  if (u.is_ovd || u.is_h3_jto) {
    const hasKomitmen = Boolean(u.komitmen && u.komitmen !== 'Tidak Ada')
    return (isTerlihat || isOwner) && hasKomitmen
  }
  return isTerlihat
}

export interface SubmitFacVisitInput {
  currentUser: AuthUser
  dealerId: string
  dealerName: string
  lokasi: string
  bertemu: string
  isNoShowroomInfo: boolean
  stock: string
  sales: string
  issueDigi: string
  issueInternal: string
  issueKomp: string
  catatanVisit: string
  lat: number
  lng: number
  showroomPhotoDataUrl: string
  isNewMitra: boolean
  onboarding: OnboardingValidationState | null
  stockMediaList: StockMediaItem[]
  unitCheckList: UnitCheckFormState[]
  onProgress?: (msg: string) => void
}

export interface SubmitFacVisitResult {
  visitId: string
  waText: string
}

export async function submitFacVisit(input: SubmitFacVisitInput): Promise<SubmitFacVisitResult> {
  const progress = input.onProgress ?? (() => {})
  const visitId = `VST-${Date.now()}-${Math.floor(Math.random() * 1000)}`

  // 1. Upload Selfie Kunjungan (WAJIB)
  progress('Mengunggah selfie kunjungan...')
  const selfieBlob = await dataUrlToBlob(input.showroomPhotoDataUrl)
  const showroomPhotoUrl = await uploadMediaBlob(selfieBlob, 'visits', `VISIT-${input.dealerId}`)

  // 2. Upload Foto Domisili Onboarding (jika New Mitra & Visit Rumah)
  let onbDomisiliPhotoUrl = ''
  if (input.isNewMitra && input.onboarding?.visitRumah && input.onboarding.domisiliPhotoDataUrl) {
    progress('Mengunggah foto domisili onboarding...')
    const domBlob = await dataUrlToBlob(input.onboarding.domisiliPhotoDataUrl)
    onbDomisiliPhotoUrl = await uploadMediaBlob(domBlob, 'onboarding', `DOM-${input.dealerId}`)
  }

  // 3. Upload Multi-Media Stock Unit
  const uploadedStockUrls: string[] = []
  for (let i = 0; i < input.stockMediaList.length; i++) {
    const item = input.stockMediaList[i]
    progress(`Mengunggah media stock ${i + 1}/${input.stockMediaList.length}...`)
    if (item.file) {
      const ext =
        item.file.name.split('.').pop()?.toLowerCase() || (item.type === 'video' ? 'mp4' : 'jpg')
      const url = await uploadMediaBlob(item.file, 'stock_media', `STK-${input.dealerId}-${i + 1}`, ext)
      uploadedStockUrls.push(url)
    } else if (item.dataUrl) {
      const blob = await dataUrlToBlob(item.dataUrl)
      const url = await uploadMediaBlob(blob, 'stock_media', `STK-${input.dealerId}-${i + 1}`, 'jpg')
      uploadedStockUrls.push(url)
    }
  }

  // 4. Upload Foto Unit Fasilitas
  const preparedUnits: Record<string, unknown>[] = []
  const unitPhotoUrls: { no_fasilitas: string; nopol: string; url: string }[] = []

  for (let i = 0; i < input.unitCheckList.length; i++) {
    const u = input.unitCheckList[i]
    let unitPhotoUrl = ''
    if (u.foto_unit_data_url) {
      progress(`Mengunggah foto unit ${i + 1}/${input.unitCheckList.length} (${u.nopol})...`)
      const blob = await dataUrlToBlob(u.foto_unit_data_url)
      unitPhotoUrl = await uploadMediaBlob(blob, 'units', `UNIT-${u.nopol}`)
    } else if (u.terlihat === 'Ya') {
      throw new Error(`Foto fisik unit ${u.nopol || u.no_fasilitas} belum diambil.`)
    }

    unitPhotoUrls.push({ no_fasilitas: u.no_fasilitas, nopol: u.nopol, url: unitPhotoUrl })

    preparedUnits.push({
      check_id: `CHK-${Date.now()}-${i}`,
      visit_id: visitId,
      dealer_name: input.dealerName,
      no_fasilitas: u.no_fasilitas || '',
      nopol: u.nopol,
      unit_desc: u.unit,
      status_keberadaan: u.terlihat,
      kondisi_unit: u.gps_match || 'Ya',
      foto_unit_url: unitPhotoUrl,
      catatan_unit: `Indikasi: ${u.indikasi || '-'}; Info: ${u.info_unit.join(', ')}; Komitmen: ${u.komitmen || '-'}${u.tgl_komitmen ? ` (${u.tgl_komitmen})` : ''}; Plan OVD: ${u.ovd_plan || '-'}`,
      indikasi_unit: u.indikasi || null,
      info_status_fasilitas: u.info_unit,
      komitmen_pembayaran: u.komitmen || 'Tidak Ada',
      tanggal_komitmen: u.tgl_komitmen || null,
      ovd_plan: u.ovd_plan || null,
      is_checked: true,
      is_done: isUnitVisitDone(u, input.bertemu),
    })
  }

  const isBertemu =
    Boolean(input.bertemu) &&
    input.bertemu !== '-' &&
    !input.bertemu.toLowerCase().includes('tidak bertemu') &&
    input.bertemu.toLowerCase() !== 'tidak'

  const vo = input.isNewMitra ? input.onboarding : null

  const extendedVisitRow = {
    visit_id: visitId,
    nip: input.currentUser.nip || null,
    dealer_name: input.dealerName,
    lokasi: input.lokasi || 'Showroom',
    bertemu_owner: input.bertemu,
    owner_reason: isBertemu ? '-' : 'Tidak Bertemu',
    stock: input.isNoShowroomInfo ? 0 : parseInt(input.stock, 10) || 0,
    sales: input.isNoShowroomInfo ? 0 : parseInt(input.sales, 10) || 0,
    issue_digi: input.isNoShowroomInfo ? '-' : input.issueDigi || '-',
    issue_internal: input.isNoShowroomInfo ? '-' : input.issueInternal || '-',
    issue_komp: input.isNoShowroomInfo ? '-' : input.issueKomp || '-',
    total_unit: preparedUnits.length,
    catatan_visit: input.catatanVisit || '-',
    tindak_lanjut_concern: '-',
    lat: input.lat,
    long: input.lng,
    showroom_photo_url: showroomPhotoUrl,
    onb_visit_rumah: Boolean(vo?.visitRumah),
    onb_domisili_status: vo?.visitRumah ? vo.domisiliStatus || null : null,
    onb_domisili_lat: vo?.visitRumah ? vo.domisiliLat : null,
    onb_domisili_long: vo?.visitRumah ? vo.domisiliLng : null,
    onb_domisili_photo_url: vo?.visitRumah ? onbDomisiliPhotoUrl || null : null,
    onb_domisili_note: vo?.visitRumah ? vo.domisiliNote || null : null,
    onb_visit_showroom: Boolean(vo?.visitShowroom),
    onb_showroom_status: vo?.visitShowroom ? vo.showroomStatus || null : null,
    onb_showroom_lat: vo?.visitShowroom ? vo.showroomLat : null,
    onb_showroom_long: vo?.visitShowroom ? vo.showroomLng : null,
    onb_showroom_note: vo?.visitShowroom ? vo.showroomNote || null : null,
    stock_media_urls: uploadedStockUrls,
  }

  // 5. Commit Atomik via RPC submit_visit_atomic
  progress('Menyimpan laporan & sinkronisasi prioritas...')
  const { data: rpcRes, error: rpcErr } = await supabase.rpc('submit_visit_atomic', {
    p_visit: extendedVisitRow,
    p_units: preparedUnits,
    p_dealer_eval: {
      dealer_id: input.dealerId || null,
      is_new_mitra: input.isNewMitra,
      is_mitra_group1_done: isMitraGroup1Done(input.lokasi, input.bertemu),
      onb_rumah_done: Boolean(vo?.prevRumahValidated || vo?.visitRumah),
      onb_showroom_done: Boolean(vo?.prevShowroomValidated || vo?.visitShowroom),
    },
  })

  if (rpcErr || !rpcRes?.success) {
    const msg = String(rpcErr?.message || '')
    const isRpcMissing =
      rpcErr?.code === '42883' || rpcErr?.code === 'PGRST202' || msg.includes('submit_visit_atomic')
    if (!isRpcMissing && rpcErr) {
      throw new Error(`Gagal menyimpan laporan kunjungan: ${msg}`)
    }

    // Fallback insert langsung
    const { error: insErr } = await supabase.from('tr_laporan_visit').insert([extendedVisitRow])
    if (insErr) throw new Error(`Gagal menyimpan header kunjungan: ${insErr.message}`)

    if (preparedUnits.length > 0) {
      const cleanUnits = preparedUnits.map(({ is_checked: _c, is_done: _d, ...rest }) => rest)
      await supabase.from('tr_visit_unit_check').insert(cleanUnits)
      const todayWib = getTodayWibIso()
      for (const u of preparedUnits) {
        if (u.no_fasilitas && u.is_done) {
          await supabase
            .from('m_facility_unit')
            .update({
              last_visit_date: todayWib,
              aging_visit_unit: 0,
              priority_level: 'Normal',
              priority_score: 0,
              priority_reason: 'Kondisi Normal / Terjadwal Baik',
              updated_at: new Date().toISOString(),
            })
            .eq('no_fasilitas', String(u.no_fasilitas))
        }
      }
    }
  }

  // 6. Susun Rekap WhatsApp
  const gmapsLink = `https://maps.google.com/?q=${input.lat.toFixed(5)},${input.lng.toFixed(5)}`
  let waText = `*LAPORAN HASIL KUNJUNGAN MITRA*\n------------------------------------\n`
  waText += `*Mitra:* ${input.dealerName}\n*Lokasi:* ${input.lokasi}\n*Bertemu Siapa:* ${input.bertemu}\n`
  waText += `*Foto Kunjungan:* ${showroomPhotoUrl}\n`

  if (vo) {
    if (vo.visitRumah) {
      const domMaps =
        vo.domisiliLat && vo.domisiliLng
          ? `https://maps.google.com/?q=${vo.domisiliLat.toFixed(5)},${vo.domisiliLng.toFixed(5)}`
          : '-'
      waText += `\n*VALIDASI ONBOARDING (LOKASI RUMAH):*\n• Status Kepemilikan Domisili: ${vo.domisiliStatus}\n• Geotag Domisili: ${domMaps}\n• Foto Domisili: ${onbDomisiliPhotoUrl || '[Tersimpan]'}\n• Note Domisili: ${vo.domisiliNote || '-'}\n`
    }
    if (vo.visitShowroom) {
      const shwMaps =
        vo.showroomLat && vo.showroomLng
          ? `https://maps.google.com/?q=${vo.showroomLat.toFixed(5)},${vo.showroomLng.toFixed(5)}`
          : '-'
      waText += `\n*VALIDASI ONBOARDING (LOKASI SHOWROOM):*\n• Status Kepemilikan Showroom: ${vo.showroomStatus}\n• Geotag Showroom: ${shwMaps}\n• Note Showroom: ${vo.showroomNote || '-'}\n`
    }
  }

  if (!input.isNoShowroomInfo) {
    waText += `*Jumlah Stock:* ${input.stock} Unit\n*Penjualan Bulan Ini:* ${input.sales} Unit\n\n`
  } else {
    waText += `*Kondisi Showroom:* (Tidak Ada Informasi)\n\n`
  }

  if (input.unitCheckList.length > 0) {
    waText += `*PEMERIKSAAN FASILITAS AKTIF:*\n`
    input.unitCheckList.forEach((u, idx) => {
      const stStr = u.is_ovd ? 'OVERDUE' : u.is_h3_jto || isUnitNearJTO(u) ? 'H-3 JTO' : 'LANCAR'
      const photoUrl = unitPhotoUrls[idx]?.url || ''
      const fisikDetail =
        u.terlihat === 'Tidak'
          ? ` (${u.indikasi || '-'})`
          : photoUrl
            ? ` - ${photoUrl}`
            : ' [Foto Kamera OK]'
      waText += `${idx + 1}. *${u.nopol}* - ${u.unit}\n   • Status: ${stStr}\n   • Fisik: ${u.terlihat}${fisikDetail}\n   • GPS Sesuai Real Unit: ${u.gps_match}\n   • Info Status Fasilitas: ${u.info_unit.join(', ') || '-'}\n`
      if (u.is_ovd || u.is_h3_jto) {
        waText += `   • Komitmen Pembayaran: ${u.komitmen}${u.tgl_komitmen ? ` (${u.tgl_komitmen})` : ''}\n`
      }
      if (u.is_ovd) {
        waText += `   • Plan Penyelesaian OVD: ${u.ovd_plan || '-'}\n`
      }
    })
  }

  if (uploadedStockUrls.length > 0) {
    waText += `\n*Media Stock Unit (${uploadedStockUrls.length}):*\n${uploadedStockUrls.map((u, i) => `${i + 1}. ${u}`).join('\n')}\n`
  }

  waText += `\n*Catatan:* ${input.catatanVisit || '-'}\n*Lokasi GPS:* ${gmapsLink}\n*PIC:* ${input.currentUser.nama} (${input.currentUser.nip || '-'})`

  return { visitId, waText }
}
