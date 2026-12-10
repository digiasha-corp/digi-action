import type { AuthUser } from '@/features/auth/types'
import { getTodayWibIso } from '@/features/fac-visit/services/facMasterService'
import type {
  ExistingOnboardingItem,
  MdContractStatusEntry,
  MdCoverAreaInfo,
  MdJenisAktivitas,
  MdJenisCalonMitra,
} from '@/features/md-visit/types'
import { supabase } from '@/lib/supabase'

const MEDIA_BUCKET = 'digiasha-media'

export interface SubmitVisitMdInput {
  user: AuthUser
  mdCoverAreas: MdCoverAreaInfo[]
  jenisAktivitas: MdJenisAktivitas
  bertemuDengan: string
  visitLat: number
  visitLng: number
  selfieDataUrl: string
  // Maintain fields
  dealerId?: string
  dealerName: string
  cabang: string
  segmen4NoInfo?: boolean
  stockKunjungan?: number
  stockIdleBpkb?: number
  penjualanCash?: number
  penjualanCreditPo?: number
  sfKompetitorAktif?: string
  unitBaruBulanIni?: string[]
  potensiSalesList?: string[]
  potensiSalesLainnya?: string | null
  segmen5NoInfo?: boolean
  kontrakAktifStatus?: MdContractStatusEntry[]
  // Onboarding fields
  jenisCalonMitra?: MdJenisCalonMitra
  existingOnbItem?: ExistingOnboardingItem | null
  penanggungJawab?: string
  usahaLat?: number | null
  usahaLng?: number | null
  usahaPhotoDataUrl?: string | null
  tujuanKunjunganList?: string[]
  statusProsesOnboarding?: string
  kendalaOnboarding?: string
  planSelanjutnya?: string
}

async function uploadDataUrl(dataUrl: string, folder: string, prefix: string): Promise<string> {
  const res = await fetch(dataUrl)
  const blob = await res.blob()
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '_')
  const path = `${folder}/${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, {
    contentType: blob.type || 'image/jpeg',
    upsert: true,
  })
  if (error) throw new Error(`Gagal mengunggah foto (${prefix}): ${error.message}`)

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

function buildMdVisitWaSummary(
  input: SubmitVisitMdInput,
  selfieUrl: string,
  usahaPhotoUrl: string,
): string {
  const nowStr = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
  const picName = input.user.nama || input.user.nip || '-'
  const cabang = input.cabang || input.user.cabang || '-'
  const visitMapsLink = `https://www.google.com/maps?q=${input.visitLat},${input.visitLng}`

  if (input.jenisAktivitas === 'Onboarding') {
    let txt = `*LAPORAN VISIT MD - ONBOARDING MITRA*\n`
    txt += `------------------------------------\n`
    txt += `*Waktu:* ${nowStr}\n`
    txt += `*PIC MD:* ${picName} (${cabang})\n`
    txt += `*Jenis Calon Mitra:* ${input.jenisCalonMitra || 'New'}\n`
    txt += `*Nama Calon Mitra:* ${input.dealerName}\n`
    if (input.penanggungJawab) {
      txt += `*Penanggung Jawab:* ${input.penanggungJawab}\n`
    }
    txt += `*Bertemu dengan:* ${input.bertemuDengan}\n`
    txt += `*Tujuan Kunjungan:* ${(input.tujuanKunjunganList || []).join(', ')}\n\n`

    if (input.jenisCalonMitra === 'New') {
      const usahaMaps =
        input.usahaLat && input.usahaLng
          ? `https://www.google.com/maps?q=${input.usahaLat},${input.usahaLng}`
          : '-'
      txt += `*PROFIL LOKASI USAHA BARU:*\n`
      txt += `• Lokasi Usaha (GMaps): ${usahaMaps}\n`
      txt += `• Foto Tempat Usaha: ${usahaPhotoUrl || '-'}\n\n`
    }

    txt += `*HASIL & PROGRES ONBOARDING:*\n`
    txt += `• Status Proses: ${input.statusProsesOnboarding || '-'}\n`
    txt += `• Kendala: ${input.kendalaOnboarding || '-'}\n`
    txt += `• Plan Selanjutnya: ${input.planSelanjutnya || '-'}\n\n`

    txt += `*BUKTI KUNJUNGAN LAPANGAN:*\n`
    txt += `• Lokasi Visit (GMaps): ${visitMapsLink}\n`
    txt += `• Foto Selfie: ${selfieUrl || '-'}\n`
    txt += `------------------------------------\n`
    txt += `_Dikirim via Digi Action_`
    return txt
  }

  let txt = `*LAPORAN VISIT MD - MAINTAIN MITRA*\n`
  txt += `------------------------------------\n`
  txt += `*Waktu:* ${nowStr}\n`
  txt += `*PIC MD:* ${picName} (${cabang})\n`
  txt += `*Nama Mitra:* ${input.dealerName}\n`
  txt += `*Bertemu dengan:* ${input.bertemuDengan}\n\n`

  if (input.segmen4NoInfo) {
    txt += `*KONDISI & POTENSI MITRA:*\n• (Tidak Ada Informasi)\n\n`
  } else {
    const unitBaruStr =
      input.unitBaruBulanIni && input.unitBaruBulanIni.length > 0
        ? input.unitBaruBulanIni.join(', ')
        : '-'
    const potFormatted = (input.potensiSalesList || []).map((item) =>
      item === 'Lainnya' ? `Lainnya (${input.potensiSalesLainnya || '-'})` : item,
    )
    const potStr = potFormatted.length > 0 ? potFormatted.join(', ') : '-'

    txt += `*KONDISI & POTENSI MITRA:*\n`
    txt += `• Stock Saat Kunjungan: ${input.stockKunjungan ?? 0} Unit\n`
    txt += `• Stock Idle (BPKB Ready): ${input.stockIdleBpkb ?? 0} Unit\n`
    txt += `• Penjualan Cash Bulan Ini: ${input.penjualanCash ?? 0} Unit\n`
    txt += `• Penjualan Credit Bln Ini (Min PO): ${input.penjualanCreditPo ?? 0} Unit\n`
    txt += `• SF Kompetitor Aktif: ${input.sfKompetitorAktif || '-'}\n`
    txt += `• Unit Baru Bulan Ini: ${unitBaruStr}\n`
    txt += `• Potensi Sales: ${potStr}\n\n`
  }

  if (input.segmen5NoInfo) {
    txt += `*STATUS KONTRAK AKTIF:*\n• (Tidak Ada Informasi)\n\n`
  } else if (input.kontrakAktifStatus && input.kontrakAktifStatus.length > 0) {
    txt += `*UPDATE STATUS KONTRAK AKTIF:*\n`
    input.kontrakAktifStatus.forEach((k, i) => {
      txt += `${i + 1}. *${k.nopol}* (${k.unit}) -> ${k.statuses.join(', ')}\n`
    })
    txt += `\n`
  }

  txt += `*BUKTI KUNJUNGAN LAPANGAN:*\n`
  txt += `• Lokasi Visit (GMaps): ${visitMapsLink}\n`
  txt += `• Foto Selfie: ${selfieUrl || '-'}\n`
  txt += `------------------------------------\n`
  txt += `_Dikirim via Digi Action_`
  return txt
}

export async function submitVisitMd(
  input: SubmitVisitMdInput,
): Promise<{ visitMdId: string; waSummaryText: string }> {
  const visitMdId = `VMD-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  const nip = input.user.nip || 'PIC-MD'

  const [selfieUrl, uploadedUsahaUrl] = await Promise.all([
    uploadDataUrl(input.selfieDataUrl, 'visits_md', `VMD-SELFIE-${nip}`),
    input.usahaPhotoDataUrl
      ? uploadDataUrl(input.usahaPhotoDataUrl, 'onboarding', `VMD-USAHA-${nip}`)
      : Promise.resolve(''),
  ])

  const finalUsahaUrl = uploadedUsahaUrl || input.existingOnbItem?.fotoShowroom || ''
  const waSummaryText = buildMdVisitWaSummary(input, selfieUrl, finalUsahaUrl)

  let resolvedOnboardingId: string | null = input.existingOnbItem?.id ?? null

  // Sync ke tr_onboarding_log jika Aktivitas = Onboarding
  if (input.jenisAktivitas === 'Onboarding') {
    const stageOrder = ['Penawaran', 'Coll Doc', 'Survey']
    const getHighestStage = (arr: string[]) => {
      if (arr.includes('Survey')) return 'Survey'
      if (arr.includes('Coll Doc')) return 'Coll Doc'
      return 'Penawaran'
    }
    const normalizedTujuan = stageOrder.filter((s) =>
      (input.tujuanKunjunganList || ['Penawaran']).includes(s),
    )
    if (normalizedTujuan.length === 0) normalizedTujuan.push('Penawaran')
    const highestStage = getHighestStage(normalizedTujuan)
    const coverAreaId = input.mdCoverAreas[0]?.id_area || null

    if (input.jenisCalonMitra === 'New') {
      resolvedOnboardingId = `ONB-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      const meta = {
        from_visit_md: true,
        visit_md_id: visitMdId,
        status_db: 'New Calon Mitra',
        status_pipeline: highestStage,
        cabang: input.cabang || input.user.cabang || '',
        cover_area_id: coverAreaId,
        alamat:
          input.usahaLat && input.usahaLng
            ? `Koordinat: ${input.usahaLat}, ${input.usahaLng}`
            : '-',
        jenis_usaha: 'Dealer',
        bertemu_dengan: input.bertemuDengan,
        status_proses: input.statusProsesOnboarding,
        kendala: input.kendalaOnboarding,
        plan_selanjutnya: input.planSelanjutnya,
        catatan: `${input.statusProsesOnboarding} | Kendala: ${input.kendalaOnboarding} | Plan: ${input.planSelanjutnya}`,
        stages: normalizedTujuan,
        documents: uploadedUsahaUrl
          ? [
              {
                key: 'Foto_Tempat_Usaha',
                title: 'Foto Tempat Usaha',
                files: [
                  { name: 'Foto_Tempat_Usaha_1.jpg', url: uploadedUsahaUrl, type: 'image/jpeg' },
                ],
              },
            ]
          : [],
      }

      const baseOnbInsert = {
        onboarding_id: resolvedOnboardingId,
        nip,
        dealer_name: input.dealerName,
        owner_name: input.penanggungJawab || input.dealerName,
        lokasi_lat: input.usahaLat || input.visitLat,
        lokasi_long: input.usahaLng || input.visitLng,
        survei_kelayakan: normalizedTujuan.join(', '),
        catatan_survey: JSON.stringify(meta),
        foto_ktp_url: selfieUrl,
        foto_showroom_url: uploadedUsahaUrl || selfieUrl,
      }

      const { error: extErr } = await supabase.from('tr_onboarding_log').insert([
        {
          ...baseOnbInsert,
          status_pipeline: highestStage,
          cabang: input.cabang || input.user.cabang || null,
          cover_area_id: coverAreaId,
          bertemu_dengan: input.bertemuDengan,
          status_proses: input.statusProsesOnboarding,
          kendala_onboarding: input.kendalaOnboarding,
          plan_selanjutnya: input.planSelanjutnya,
        },
      ])
      if (extErr) {
        await supabase.from('tr_onboarding_log').insert([baseOnbInsert])
      }
    } else if (resolvedOnboardingId && input.existingOnbItem) {
      const ex = input.existingOnbItem
      const mergedSet = new Set([...(ex.stages || []), ...normalizedTujuan])
      const prevStages = stageOrder.filter((s) => mergedSet.has(s))
      if (prevStages.length === 0) prevStages.push('Penawaran')
      const nextStatusPipeline = getHighestStage(prevStages)

      const meta = {
        from_visit_md: ex.fromVisitMd,
        status_db: ex.statusDb || 'Existing Database',
        status_pipeline: nextStatusPipeline,
        cabang: ex.cabang || input.cabang || input.user.cabang || '',
        cover_area_id: ex.cover_area_id || coverAreaId,
        alamat: ex.alamat || '-',
        jenis_usaha: 'Dealer',
        bertemu_dengan: input.bertemuDengan,
        status_proses: input.statusProsesOnboarding,
        kendala: input.kendalaOnboarding,
        plan_selanjutnya: input.planSelanjutnya,
        catatan: `${input.statusProsesOnboarding} | Kendala: ${input.kendalaOnboarding} | Plan: ${input.planSelanjutnya}`,
        stages: prevStages,
        documents: ex.documents || [],
      }

      const baseUpd = {
        survei_kelayakan: prevStages.join(', '),
        catatan_survey: JSON.stringify(meta),
      }

      const { error: updErr } = await supabase
        .from('tr_onboarding_log')
        .update({
          ...baseUpd,
          status_pipeline: nextStatusPipeline,
          bertemu_dengan: input.bertemuDengan,
          status_proses: input.statusProsesOnboarding,
          kendala_onboarding: input.kendalaOnboarding,
          plan_selanjutnya: input.planSelanjutnya,
          updated_at: new Date().toISOString(),
        })
        .eq('onboarding_id', resolvedOnboardingId)

      if (updErr) {
        await supabase
          .from('tr_onboarding_log')
          .update(baseUpd)
          .eq('onboarding_id', resolvedOnboardingId)
      }
    }
  }

  // Simpan ke tr_visit_md
  const { error: insErr } = await supabase.from('tr_visit_md').insert([
    {
      visit_md_id: visitMdId,
      nip,
      cabang: input.cabang || input.user.cabang || null,
      jenis_aktivitas: input.jenisAktivitas,
      dealer_id: input.dealerId || null,
      dealer_name: input.dealerName,
      bertemu_dengan: input.bertemuDengan,
      jenis_calon_mitra: input.jenisAktivitas === 'Onboarding' ? input.jenisCalonMitra : null,
      onboarding_id: resolvedOnboardingId,
      penanggung_jawab: input.penanggungJawab || null,
      usaha_lat: input.usahaLat ?? null,
      usaha_long: input.usahaLng ?? null,
      foto_tempat_usaha_url: finalUsahaUrl || null,
      tujuan_kunjungan:
        input.jenisAktivitas === 'Onboarding'
          ? (input.tujuanKunjunganList || []).join(', ')
          : null,
      status_proses_onboarding:
        input.jenisAktivitas === 'Onboarding' ? input.statusProsesOnboarding : null,
      kendala_onboarding: input.jenisAktivitas === 'Onboarding' ? input.kendalaOnboarding : null,
      plan_selanjutnya: input.jenisAktivitas === 'Onboarding' ? input.planSelanjutnya : null,
      segmen4_no_info: Boolean(input.segmen4NoInfo),
      stock_kunjungan: input.stockKunjungan ?? 0,
      stock_idle_bpkb: input.stockIdleBpkb ?? 0,
      penjualan_cash: input.penjualanCash ?? 0,
      penjualan_credit_po: input.penjualanCreditPo ?? 0,
      sf_kompetitor_aktif: input.sfKompetitorAktif || null,
      unit_baru_bulan_ini: input.unitBaruBulanIni || [],
      potensi_sales:
        input.potensiSalesList && input.potensiSalesList.length > 0
          ? input.potensiSalesList.join(', ')
          : null,
      potensi_sales_lainnya: input.potensiSalesLainnya || null,
      segmen5_no_info: Boolean(input.segmen5NoInfo),
      kontrak_aktif_status: input.kontrakAktifStatus || [],
      selfie_photo_url: selfieUrl,
      visit_lat: input.visitLat,
      visit_long: input.visitLng,
      wa_summary_text: waSummaryText,
    },
  ])
  if (insErr) throw new Error(`Gagal menyimpan laporan Visit MD: ${insErr.message}`)

  // Jika Maintain, reset Aging Visit MD pada m_dealer & resolve tiket MD di t_priority_action
  if (input.jenisAktivitas === 'Maintain') {
    const todayStr = getTodayWibIso()
    const nowIso = new Date().toISOString()

    try {
      const upd = {
        last_visit_md_date: todayStr,
        aging_visit_md: 0,
        priority_md_level: 'Normal',
        priority_md_score: 0,
        priority_md_reason: 'Selesai Visit MD Hari Ini',
        updated_at: nowIso,
      }
      if (input.dealerId) {
        await supabase.from('m_dealer').update(upd).eq('dealer_id', input.dealerId)
      } else {
        await supabase.from('m_dealer').update(upd).eq('dealer_name', input.dealerName)
      }
    } catch {
      // Non-blocking
    }

    try {
      await supabase
        .from('t_priority_action')
        .update({ is_fu: true, fu_at: nowIso, fu_by: nip, fu_visit_id: visitMdId, updated_at: nowIso })
        .eq('is_fu', false)
        .eq('entity_type', 'DEALER')
        .eq('entity_name', input.dealerName)
        .in('target_division', ['MD', 'BOTH'])
    } catch {
      // Non-blocking
    }
  }

  return { visitMdId, waSummaryText }
}
