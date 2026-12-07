import type { AuthUser } from '@/features/auth/types'
import type { ApprovalItem } from '@/features/persetujuan/types'
import { supabase } from '@/lib/supabase'

interface StagingRow {
  id: string
  stage_order: number
  approver_nip: string | null
  approver_user_id?: string | null
  status: string | null
}

function normalizeStatus(raw: string | null | undefined): 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' {
  const s = String(raw || 'PENDING').toUpperCase()
  if (s === 'APPROVED' || s === 'APPLIED') return 'APPROVED'
  if (s === 'REJECTED') return 'REJECTED'
  if (s === 'CANCELLED') return 'CANCELLED'
  return 'PENDING'
}

export async function fetchAllApprovals(user: AuthUser): Promise<ApprovalItem[]> {
  const cleanNip = String(user.nip || '').trim()
  const userId = String(user.id || '').trim()

  const [izinRes, txRes, empRes] = await Promise.all([
    supabase
      .from('hr_izin_log')
      .select('*')
      .or(`pic_approval_nip.eq.${cleanNip},nip.eq.${cleanNip}`)
      .order('timestamp', { ascending: false })
      .limit(150),
    supabase
      .from('hr_employee_transactions')
      .select('*, hr_transaction_staging_approvals(*)')
      .order('created_at', { ascending: false })
      .limit(150),
    supabase
      .from('hr_employees')
      .select('id, nip, name, hr_organization_units(nama_unit)')
      .is('deleted_at', null),
  ])

  const empById = new Map<string, { name: string; cabang: string }>()
  const empByNip = new Map<string, { name: string; cabang: string }>()
  for (const row of empRes.data || []) {
    const unitRaw = row.hr_organization_units as
      | { nama_unit?: string }
      | { nama_unit?: string }[]
      | null
    const unit = Array.isArray(unitRaw) ? unitRaw[0] : unitRaw
    const info = {
      name: String(row.name || row.nip || 'Karyawan'),
      cabang: String(unit?.nama_unit || 'Head Office'),
    }
    empById.set(String(row.id), info)
    if (row.nip) empByNip.set(String(row.nip), info)
  }

  const items: ApprovalItem[] = []

  // 1. Pengajuan Izin (hr_izin_log)
  for (const row of izinRes.data || []) {
    const rowNip = String(row.nip || '').trim()
    const picNip = String(row.pic_approval_nip || '').trim()
    const isMyOwn = rowNip === cleanNip
    const isForMeAsApprover = picNip === cleanNip && rowNip !== cleanNip

    if (!isMyOwn && !isForMeAsApprover) continue

    items.push({
      id: String(row.izin_id || row.id),
      isCareerTx: false,
      nip: rowNip || '-',
      nama: String(row.nama || 'Karyawan'),
      cabang: String(row.cabang || '-'),
      jenis: String(row.jenis_izin || 'Izin'),
      tglMulai: String(row.tgl_mulai || ''),
      tglSelesai: String(row.tgl_selesai || row.tgl_mulai || ''),
      catatan: String(row.catatan || '-'),
      selfieUrl: String(row.selfie_url || ''),
      picApprovalNip: picNip || '-',
      picApprovalNama: String(row.pic_approval_nama || 'Atasan Langsung'),
      statusApproval: normalizeStatus(row.status_approval as string | null),
      approverNotes: String(row.catatan_approval || ''),
      timestamp: String(row.timestamp || row.created_at || ''),
      isForMeAsApprover,
      isMyOwn,
      needsPersonalAgreement: false,
    })
  }

  // 2. Transaksi Kepegawaian (hr_employee_transactions)
  for (const tx of txRes.data || []) {
    const rawStagings = Array.isArray(tx.hr_transaction_staging_approvals)
      ? (tx.hr_transaction_staging_approvals as StagingRow[])
      : []
    const stagings = [...rawStagings].sort((a, b) => a.stage_order - b.stage_order)
    const currentStageOrder = Number(tx.current_stage || 1)
    const currentStage = stagings.find((s) => s.stage_order === currentStageOrder)

    const txNip = String(tx.nip || '').trim()
    const txEmpId = String(tx.employee_id || '').trim()
    const rawStatus = String(tx.status || 'PENDING_APPROVAL').toUpperCase()

    const isMyOwn = (Boolean(cleanNip) && txNip === cleanNip) || (Boolean(userId) && txEmpId === userId)
    const isApproverForCurrentStage =
      Boolean(currentStage) &&
      (String(currentStage?.approver_nip || '').trim() === cleanNip ||
        String(currentStage?.approver_user_id || '').trim() === userId)

    if (!isMyOwn && !isApproverForCurrentStage) continue

    const typesArr = Array.isArray(tx.transaction_types)
      ? tx.transaction_types.map(String)
      : [String(tx.transaction_types || 'Transaksi')]
    const empInfo = empById.get(txEmpId) || empByNip.get(txNip)
    const needsPersonalAgreement = isMyOwn && rawStatus === 'PENDING_AGREEMENT'

    items.push({
      id: `TX-${tx.id}`,
      isCareerTx: true,
      txId: String(tx.id),
      stageId: currentStage?.id,
      currentStageOrder,
      totalStages: stagings.length,
      employeeId: txEmpId,
      nip: txNip || '-',
      nama: empInfo?.name || txNip || 'Karyawan',
      cabang: empInfo?.cabang || 'Head Office',
      jenis: `Karir: ${typesArr.join(', ')}`,
      tglMulai: String(tx.effective_date || ''),
      tglSelesai: String(tx.effective_date || ''),
      catatan: `Pengajuan transaksi kepegawaian (${typesArr.join(', ')}) berlaku efektif: ${tx.effective_date || '-'}`,
      selfieUrl: '',
      picApprovalNip: String(currentStage?.approver_nip || (needsPersonalAgreement ? cleanNip : '-')),
      picApprovalNama: needsPersonalAgreement
        ? 'Persetujuan Elektronik Pribadi (Menunggu TTD Anda)'
        : `Approver Staging ${currentStageOrder}`,
      statusApproval: normalizeStatus(rawStatus),
      rawTxStatus: rawStatus,
      timestamp: String(tx.created_at || ''),
      isForMeAsApprover: isApproverForCurrentStage && rawStatus !== 'PENDING_AGREEMENT',
      isMyOwn,
      needsPersonalAgreement,
      rawTx: tx as Record<string, unknown>,
    })
  }

  return items.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  )
}

export async function processIzinApproval(
  izinId: string,
  decision: 'APPROVED' | 'REJECTED',
  notes: string,
): Promise<void> {
  const { error } = await supabase
    .from('hr_izin_log')
    .update({
      status_approval: decision,
      catatan_approval: notes.trim() || null,
    })
    .eq('izin_id', izinId)

  if (error) throw new Error(error.message)
}

export async function cancelOwnIzin(izinId: string): Promise<void> {
  const { error } = await supabase
    .from('hr_izin_log')
    .update({ status_approval: 'CANCELLED' })
    .eq('izin_id', izinId)

  if (error) throw new Error(error.message)
}

export async function processCareerTxStageApproval(
  txId: string,
  stageId: string | undefined,
  currentStageOrder: number,
  decision: 'APPROVED' | 'REJECTED',
  notes: string,
): Promise<void> {
  const now = new Date().toISOString()

  if (stageId) {
    await supabase
      .from('hr_transaction_staging_approvals')
      .update({
        status: decision,
        notes: notes.trim() || null,
        approved_at: now,
        updated_at: now,
      })
      .eq('id', stageId)
  }

  if (decision === 'REJECTED') {
    const { error } = await supabase
      .from('hr_employee_transactions')
      .update({ status: 'REJECTED', updated_at: now })
      .eq('id', txId)
    if (error) throw new Error(error.message)
    return
  }

  // Cek apakah masih ada stage berikutnya
  const { data: nextStages } = await supabase
    .from('hr_transaction_staging_approvals')
    .select('id, stage_order')
    .eq('transaction_id', txId)
    .gt('stage_order', currentStageOrder)
    .order('stage_order', { ascending: true })
    .limit(1)

  if (nextStages && nextStages.length > 0) {
    const nextOrder = Number(nextStages[0].stage_order)
    const { error } = await supabase
      .from('hr_employee_transactions')
      .update({ status: 'IN_REVIEW', current_stage: nextOrder, updated_at: now })
      .eq('id', txId)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase
      .from('hr_employee_transactions')
      .update({ status: 'APPROVED', updated_at: now })
      .eq('id', txId)
    if (error) throw new Error(error.message)
    await applyApprovedTransactionToEmployee(txId)
  }
}

/**
 * Terapkan perubahan transaksi yang sudah FINAL APPROVED ke tabel master `hr_employees`
 * dan `hr_employee_personal_details` (identik dengan applyApprovedTransactionToEmployee di v1).
 * Khusus Resign / PHK / Pensiun: mengosongkan Jabatan (position_id), Unit Kerja (location_id),
 * dan Atasan Langsung (supervisor_id) menjadi NULL serta mengisi deleted_at & status_kerja.
 */
async function applyApprovedTransactionToEmployee(txId: string): Promise<void> {
  const { data: tx } = await supabase
    .from('hr_employee_transactions')
    .select('*')
    .eq('id', txId)
    .maybeSingle()

  if (!tx || !tx.employee_id) return

  const types = Array.isArray(tx.transaction_types)
    ? (tx.transaction_types as unknown[]).map(String)
    : tx.transaction_types
      ? [String(tx.transaction_types)]
      : []

  const isPenerimaan = types.includes('Penerimaan Karyawan') || Boolean(tx.is_new_hire)
  const todayStr = new Date().toISOString().slice(0, 10)
  const effDate = tx.effective_date ? String(tx.effective_date) : ''

  // Jika effective_date masih di masa depan (selain Penerimaan), tunda hingga tanggal berlaku
  if (!isPenerimaan && effDate && effDate > todayStr) {
    return
  }

  const now = new Date().toISOString()
  const updatePayload: Record<string, unknown> = { updated_at: now }

  if (isPenerimaan) {
    if (tx.nip && tx.nip !== 'N/A' && tx.nip !== 'AUTO_GENERATE' && !String(tx.nip).startsWith('CAND-')) {
      updatePayload.nip = tx.nip
    }
    if (tx.unit_id || tx.work_location_id) {
      updatePayload.location_id = tx.unit_id || tx.work_location_id
    }
    if (tx.position_id) updatePayload.position_id = tx.position_id
    updatePayload.status_kerja = tx.employment_status || 'PKWT'
    if (tx.join_date) updatePayload.tanggal_masuk = tx.join_date
    if (tx.contract_end_date) updatePayload.tanggal_selesai_kontrak = tx.contract_end_date
  }

  if (types.includes('Tetap (PKWTT)')) {
    updatePayload.status_kerja = 'PKWTT'
    updatePayload.tanggal_selesai_kontrak = null
  }

  if (types.includes('Pengangkatan Kontrak') || types.includes('Perpanjang Kontrak')) {
    updatePayload.status_kerja = 'PKWT'
    if (tx.contract_end_date) updatePayload.tanggal_selesai_kontrak = tx.contract_end_date
  }

  if (tx.new_position_id) {
    updatePayload.position_id = tx.new_position_id
  } else if (tx.position_id && !updatePayload.position_id) {
    updatePayload.position_id = tx.position_id
  }

  if (tx.new_unit_id) {
    updatePayload.location_id = tx.new_unit_id
  } else if (tx.new_location_id) {
    updatePayload.location_id = tx.new_location_id
  }

  // J/K/L: Pengakhiran Hubungan Kerja (Resign / PHK / Pensiun)
  // Kosongkan jabatan, unit kerja, penempatan, dan atasan langsung menjadi NULL
  const isResignTx = types.some((t) => t.toLowerCase().includes('resign'))
  const isPhkTx = types.some((t) => t.toLowerCase().includes('phk'))
  const isPensiunTx = types.some((t) => t.toLowerCase().includes('pensiun'))
  if (isResignTx || isPhkTx || isPensiunTx) {
    updatePayload.deleted_at = effDate ? `${effDate}T00:00:00Z` : now
    updatePayload.status_kerja = isResignTx ? 'RESIGN' : isPhkTx ? 'PHK' : 'PENSIUN'
    updatePayload.position_id = null
    updatePayload.location_id = null
    updatePayload.supervisor_id = null
  }

  // M: Pembaruan Data Pribadi
  let pu: Record<string, unknown> = {}
  if (tx.personal_data_updates) {
    if (typeof tx.personal_data_updates === 'string') {
      try {
        pu = JSON.parse(tx.personal_data_updates) as Record<string, unknown>
      } catch {
        pu = {}
      }
    } else if (typeof tx.personal_data_updates === 'object') {
      pu = tx.personal_data_updates as Record<string, unknown>
    }
  }

  if (types.includes('Pembaruan Data Pribadi') || Object.keys(pu).length > 0) {
    if (pu.nama_lengkap || pu.name) updatePayload.name = pu.nama_lengkap || pu.name
    if (pu.email) updatePayload.email = pu.email

    await supabase.from('hr_employee_personal_details').upsert(
      [
        {
          employee_id: tx.employee_id,
          ktp_number: pu.ktp_number || pu.nik_ktp || null,
          pob: pu.pob || null,
          dob: pu.dob || null,
          gender: pu.gender || null,
          religion: pu.religion || null,
          marital_status: pu.marital_status || null,
          spouse_name: pu.spouse_name || null,
          number_of_dependents: Number(pu.number_of_dependents) || 0,
          address_ktp: pu.address_ktp || null,
          address_domicile: pu.address_domicile || null,
          phone: pu.phone || null,
          emergency_contact_name: pu.emergency_contact_name || null,
          emergency_contact_relation: pu.emergency_contact_relation || null,
          emergency_contact_phone: pu.emergency_contact_phone || null,
          personal_details: pu,
          updated_at: now,
        },
      ],
      { onConflict: 'employee_id' },
    )
  }

  await supabase.from('hr_employees').update(updatePayload).eq('id', tx.employee_id)
  await supabase
    .from('hr_employee_transactions')
    .update({ status: 'APPROVED', is_applied: true, updated_at: now })
    .eq('id', txId)
}

/**
 * Persetujuan Elektronik Pribadi oleh Karyawan ybs (PENDING_AGREEMENT).
 * Menyimpan bukti tanda tangan ke hr_transaction_agreements lalu memajukan transaksi.
 */
export async function submitElectronicAgreement(
  item: ApprovalItem,
  user: AuthUser,
  statementText: string,
): Promise<string> {
  if (!item.txId) throw new Error('ID transaksi tidak ditemukan.')
  const now = new Date().toISOString()

  // 1. Simpan bukti tanda tangan elektronik ke hr_transaction_agreements
  const { error: agreeErr } = await supabase.from('hr_transaction_agreements').insert({
    transaction_id: item.txId,
    employee_id: item.employeeId || user.id,
    employee_nip: item.nip || user.nip || '',
    is_agreed: true,
    agreed_at: now,
    ip_address: 'Client Web/Mobile',
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
    agreement_statement: statementText,
    created_at: now,
  })
  if (agreeErr) throw new Error(agreeErr.message)

  // 2. Cek apakah ada staging approvals
  const { data: stagings } = await supabase
    .from('hr_transaction_staging_approvals')
    .select('id, stage_order')
    .eq('transaction_id', item.txId)

  if (stagings && stagings.length > 0) {
    await supabase
      .from('hr_employee_transactions')
      .update({ status: 'IN_REVIEW', current_stage: 1, updated_at: now })
      .eq('id', item.txId)

    await supabase
      .from('hr_transaction_staging_approvals')
      .update({ status: 'PENDING', updated_at: now })
      .eq('transaction_id', item.txId)
      .eq('stage_order', 1)

    return 'Persetujuan elektronik berhasil ditandatangani! Berkas diteruskan ke Approver Staging 1.'
  }

  // Tanpa Staging -> Langsung APPROVED
  await supabase
    .from('hr_employee_transactions')
    .update({ status: 'APPROVED', updated_at: now })
    .eq('id', item.txId)

  await applyApprovedTransactionToEmployee(item.txId)

  return 'Persetujuan elektronik berhasil dikonfirmasi (APPROVED)!'
}

/**
 * Penolakan (Tidak Setuju) pada Persetujuan Elektronik Pribadi oleh Karyawan ybs.
 * Menyimpan alasan penolakan & mengubah status transaksi menjadi REJECTED.
 */
export async function rejectElectronicAgreement(
  item: ApprovalItem,
  user: AuthUser,
  rejectionReason: string,
): Promise<string> {
  if (!item.txId) throw new Error('ID transaksi tidak ditemukan.')
  const reason = rejectionReason.trim()
  if (!reason) {
    throw new Error('Alasan ketidaksetujuan wajib diisi!')
  }
  const now = new Date().toISOString()

  // 1. Catat ketidaksetujuan ke hr_transaction_agreements (best effort agar audit trail tersimpan)
  await supabase.from('hr_transaction_agreements').insert({
    transaction_id: item.txId,
    employee_id: item.employeeId || user.id,
    employee_nip: item.nip || user.nip || '',
    is_agreed: false,
    agreed_at: now,
    ip_address: 'Client Web/Mobile',
    user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
    agreement_statement: `TIDAK SETUJU: ${reason}`,
    created_at: now,
  })

  // 2. Tandai transaksi sebagai REJECTED
  const { error: txErr } = await supabase
    .from('hr_employee_transactions')
    .update({ status: 'REJECTED', updated_at: now })
    .eq('id', item.txId)

  if (txErr) throw new Error(txErr.message)

  // 3. Batalkan/tandai staging approvals yang menunggu
  await supabase
    .from('hr_transaction_staging_approvals')
    .update({
      status: 'REJECTED',
      notes: `Ditolak oleh karyawan ybs: ${reason}`,
      updated_at: now,
    })
    .eq('transaction_id', item.txId)
    .in('status', ['WAITING_AGREEMENT', 'PENDING', 'WAITING'])

  return 'Penolakan persetujuan elektronik berhasil dikirim. Transaksi berstatus REJECTED.'
}
