import {
  EMPTY_BENEFIT_SNAPSHOT,
  EMPTY_BIODATA_STATE,
  type EmployeeTxContext,
  type TxBenefitSnapshot,
  type TxBiodataState,
  type TxDocKey,
  type TxDocsMap,
} from '@/features/personalia/components/transaction/types'
import type { EmployeeDirectoryItem } from '@/features/personalia/types'
import { supabase } from '@/lib/supabase'

export interface CreateCandidateInput {
  nama: string
  nik: string
  npwp: string
  pob: string
  dob: string
  gender: string
  marital: string
  spouse: string
  childrenCount: number
  children: string[]
  alamatKtp: string
  alamatDom: string
  lat: string
  lng: string
  phone: string
  wa: string
  emergName: string
  emergRel: string
  emergPhone: string
  education: string
  major: string
  email: string
}

export async function createCandidateEmployee(
  input: CreateCandidateInput,
): Promise<{ id: string; tempNip: string }> {
  const nama = input.nama.trim().toUpperCase()
  const nik = input.nik.trim()
  const email = input.email.trim()

  if (!nama || /[^A-Z\s.,']/.test(nama)) {
    throw new Error('Nama lengkap wajib huruf besar dan tidak boleh mengandung angka!')
  }
  if (!/^\d{16}$/.test(nik)) {
    throw new Error('NIK KTP harus tepat 16 digit angka!')
  }
  if (!input.dob) {
    throw new Error('Tanggal lahir wajib diisi!')
  }
  if (!email) {
    throw new Error('Email akun login wajib diisi!')
  }

  const tempNip = `CAND-${Date.now().toString().slice(-6)}`
  const now = new Date().toISOString()

  const { data: createdEmp, error: empErr } = await supabase
    .from('hr_employees')
    .insert([
      {
        nip: tempNip,
        name: nama,
        email,
        status_kerja: 'CALON',
        created_at: now,
        updated_at: now,
      },
    ])
    .select('id')
    .single()

  if (empErr || !createdEmp?.id) {
    throw new Error(empErr?.message || 'Gagal menyimpan data calon karyawan ke hr_employees.')
  }

  const employeeId = String(createdEmp.id)
  const personalDetailsJsonb = {
    nik_ktp: nik,
    npwp_number: input.npwp.trim() || null,
    tempat_lahir: input.pob.trim() || null,
    alamat_ktp: input.alamatKtp.trim() || null,
    alamat_domisili: input.alamatDom.trim() || null,
    geo_domisili: {
      latitude: input.lat.trim() || null,
      longitude: input.lng.trim() || null,
    },
    spouse_name: input.spouse.trim() || null,
    children_count: input.childrenCount,
    children: input.children,
    no_hp: input.phone.trim() || null,
    no_wa: input.wa.trim() || null,
    kontak_darurat: {
      nama: input.emergName.trim() || null,
      hubungan: input.emergRel.trim() || null,
      no_hp: input.emergPhone.trim() || null,
    },
    pendidikan_terakhir: input.education,
    jurusan: input.major.trim() || null,
  }

  const basePayload = {
    employee_id: employeeId,
    name: nama,
    email,
    ktp_number: nik,
    pob: input.pob.trim() || null,
    dob: input.dob || null,
    gender: input.gender,
    marital_status: input.marital,
    number_of_dependents: input.childrenCount,
    address_ktp: input.alamatKtp.trim() || null,
    address_domicile: input.alamatDom.trim() || null,
    phone: input.phone.trim() || null,
    emergency_contact_name: input.emergName.trim() || null,
    emergency_contact_relation: input.emergRel.trim() || null,
    emergency_contact_phone: input.emergPhone.trim() || null,
    personal_details: personalDetailsJsonb,
    updated_at: now,
  }

  const { error: detErr } = await supabase
    .from('hr_employee_personal_details')
    .upsert(basePayload, { onConflict: 'employee_id' })

  if (detErr) {
    await supabase.from('hr_employee_personal_details').upsert(
      {
        employee_id: employeeId,
        ktp_number: nik,
        pob: input.pob.trim() || null,
        dob: input.dob || null,
        gender: input.gender,
        marital_status: input.marital,
        phone: input.phone.trim() || null,
        address_ktp: input.alamatKtp.trim() || null,
        address_domicile: input.alamatDom.trim() || null,
        personal_details: personalDetailsJsonb,
        updated_at: now,
      },
      { onConflict: 'employee_id' },
    )
  }

  return { id: employeeId, tempNip }
}

function toNum(v: unknown): number {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

function toStr(v: unknown): string {
  return v == null ? '' : String(v)
}

export async function fetchEmployeeTxContext(
  employee: EmployeeDirectoryItem,
): Promise<EmployeeTxContext> {
  const isCalon = employee.status_kerja === 'CALON' || employee.nip.startsWith('CAND-')

  const [empRes, detailRes, txApprovedRes, latestDocTxRes] = await Promise.all([
    supabase.from('hr_employees').select('*').eq('id', employee.id).maybeSingle(),
    supabase
      .from('hr_employee_personal_details')
      .select('*')
      .eq('employee_id', employee.id)
      .maybeSingle(),
    isCalon
      ? Promise.resolve({ data: null })
      : supabase
          .from('hr_employee_transactions')
          .select('*')
          .eq('employee_id', employee.id)
          .eq('status', 'APPROVED')
          .order('effective_date', { ascending: false })
          .limit(10),
    supabase
      .from('hr_employee_transactions')
      .select('doc_cv_url, doc_ktp_url, doc_kk_url, doc_npwp_url, doc_kontrak_url')
      .eq('employee_id', employee.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  const empRow = (empRes.data ?? {}) as Record<string, unknown>
  const detailRow = (detailRes.data ?? {}) as Record<string, unknown>
  const jsonb = (detailRow.personal_details ?? {}) as Record<string, unknown>
  const geo = (jsonb.geo_domisili ?? {}) as Record<string, unknown>
  const darurat = (jsonb.kontak_darurat ?? {}) as Record<string, unknown>

  const dob = toStr(detailRow.dob || detailRow.tanggal_lahir || empRow.dob || empRow.tanggal_lahir)

  const childrenRaw = Array.isArray(jsonb.children)
    ? (jsonb.children as unknown[]).map((c) => toStr(c)).filter(Boolean)
    : []

  const biodata: TxBiodataState = {
    ...EMPTY_BIODATA_STATE,
    nama: toStr(empRow.name || employee.name),
    nik: toStr(detailRow.ktp_number || detailRow.nik || jsonb.nik_ktp || empRow.nik_ktp),
    npwp: toStr(empRow.npwp_number || jsonb.npwp_number || detailRow.npwp_number),
    pob: toStr(detailRow.pob || detailRow.tempat_lahir || jsonb.tempat_lahir),
    dob,
    gender: toStr(detailRow.gender || detailRow.jenis_kelamin || 'Laki-laki') || 'Laki-laki',
    religion: toStr(detailRow.religion || jsonb.religion || 'Islam') || 'Islam',
    marital:
      toStr(detailRow.marital_status || detailRow.status_pernikahan || 'Belum Kawin') ||
      'Belum Kawin',
    spouse: toStr(jsonb.spouse_name || detailRow.spouse_name),
    childrenCount:
      typeof jsonb.children_count === 'number'
        ? jsonb.children_count
        : childrenRaw.length || toNum(detailRow.number_of_dependents),
    children: childrenRaw,
    alamatKtp: toStr(detailRow.address_ktp || jsonb.alamat_ktp || jsonb.address_ktp),
    alamatDom: toStr(
      detailRow.address_domicile || jsonb.alamat_domisili || jsonb.address_domicile,
    ),
    lat: toStr(jsonb.lat || jsonb.latitude || geo.latitude),
    lng: toStr(jsonb.lng || jsonb.longitude || geo.longitude),
    phone: toStr(detailRow.phone || jsonb.no_hp || empRow.phone),
    wa: toStr(jsonb.wa || jsonb.whatsapp || jsonb.no_wa || detailRow.phone || empRow.phone),
    emergName: toStr(
      detailRow.emergency_contact_name || jsonb.emergency_contact_name || darurat.nama,
    ),
    emergRel: toStr(
      detailRow.emergency_contact_relation || jsonb.emergency_contact_relation || darurat.hubungan,
    ),
    emergPhone: toStr(
      detailRow.emergency_contact_phone || jsonb.emergency_contact_phone || darurat.no_hp,
    ),
    education:
      toStr(jsonb.education_level || jsonb.pendidikan_terakhir || detailRow.education || 'S1') ||
      'S1',
    major: toStr(jsonb.education_major || jsonb.jurusan || detailRow.major),
  }

  let benefit: TxBenefitSnapshot = { ...EMPTY_BENEFIT_SNAPSHOT }
  if (!isCalon) {
    const approvedList = (txApprovedRes.data ?? []) as Record<string, unknown>[]
    const latestBenefit =
      approvedList.find((t) => toNum(t.new_basic_salary) > 0) ?? approvedList[0] ?? null

    const deductions = ((latestBenefit?.payroll_deductions_json ??
      empRow.payroll_deductions_json ??
      {}) as Record<string, unknown>)

    const rawPeriod = toStr(latestBenefit?.payroll_period_type || empRow.payroll_period_type)
    const normalizedPeriod =
      rawPeriod === 'BULANAN' ? '1-30' : rawPeriod === 'CUT_OFF' ? '16-15' : rawPeriod

    const rawPph = toStr(
      latestBenefit?.pph_scheme ||
        deductions.pph_scheme ||
        empRow.pph_scheme,
    )

    const hasBpjsKesBool = typeof deductions.apply_bpjs_kes === 'boolean'
    const hasBpjsTkBool = typeof deductions.apply_bpjs_tk === 'boolean'
    const applyBpjsKes = hasBpjsKesBool
      ? Boolean(deductions.apply_bpjs_kes)
      : Boolean(
          latestBenefit?.bpjs_kesehatan_number ||
            empRow.bpjs_kesehatan_number ||
            empRow.bpjs_kes_number,
        )
    const applyBpjsTk = hasBpjsTkBool
      ? Boolean(deductions.apply_bpjs_tk)
      : Boolean(
          latestBenefit?.bpjs_ketenagakerjaan_number ||
            empRow.bpjs_ketenagakerjaan_number ||
            empRow.bpjs_tk_number,
        )

    benefit = {
      basicSalary: toNum(latestBenefit?.new_basic_salary ?? empRow.basic_salary ?? empRow.gaji_pokok),
      allowJabatan: toNum(latestBenefit?.new_allowance_jabatan ?? empRow.allowance_jabatan),
      allowTransport: toNum(latestBenefit?.new_allowance_transport ?? empRow.allowance_transport),
      allowKomunikasi: toNum(
        latestBenefit?.new_allowance_komunikasi ?? empRow.allowance_komunikasi,
      ),
      allowTempatTinggal: toNum(
        latestBenefit?.new_allowance_tempat_tinggal ?? empRow.allowance_tempat_tinggal,
      ),
      allowPenempatan: toNum(
        latestBenefit?.new_allowance_penempatan ?? empRow.allowance_penempatan,
      ),
      allowKemahalan: toNum(latestBenefit?.new_allowance_kemahalan ?? empRow.allowance_kemahalan),
      allowMakan: toNum(latestBenefit?.new_allowance_makan ?? empRow.allowance_makan),
      allowKhusus: toNum(latestBenefit?.new_allowance_khusus ?? empRow.allowance_khusus),
      allowInsentif: toNum(latestBenefit?.new_allowance_insentif ?? empRow.allowance_insentif),
      periodType: normalizedPeriod,
      pphScheme: rawPph,
      applyBpjsKes,
      applyBpjsTk,
      hasBpjsInfo: true,
      bankName: toStr(latestBenefit?.bank_name || deductions.bank_name || empRow.bank_name),
      bankHolder: toStr(
        latestBenefit?.bank_account_holder ||
          deductions.bank_account_holder ||
          empRow.bank_account_holder,
      ),
      bankAccount: toStr(
        latestBenefit?.bank_account_no || deductions.bank_account_no || empRow.bank_account_no,
      ),
    }
  }

  const docs: TxDocsMap = {}
  const docRow = (latestDocTxRes.data ?? {}) as Record<string, unknown>
  const docKeys: { key: TxDocKey; empCol: string; txCol: string; defaultLabel: string }[] = [
    { key: 'cv', empCol: 'doc_cv_url', txCol: 'doc_cv_url', defaultLabel: 'CV Karyawan' },
    { key: 'ktp', empCol: 'doc_ktp_url', txCol: 'doc_ktp_url', defaultLabel: 'KTP Karyawan' },
    { key: 'kk', empCol: 'doc_kk_url', txCol: 'doc_kk_url', defaultLabel: 'KK Karyawan' },
    { key: 'npwp', empCol: 'doc_npwp_url', txCol: 'doc_npwp_url', defaultLabel: 'NPWP Karyawan' },
    {
      key: 'kontrak',
      empCol: 'doc_kontrak_url',
      txCol: 'doc_kontrak_url',
      defaultLabel: 'Kontrak Kerja / SK',
    },
  ]

  for (const item of docKeys) {
    const url = toStr(empRow[item.empCol] || docRow[item.txCol]).trim()
    if (url) {
      const name = url.startsWith('data:')
        ? `${item.defaultLabel}.pdf`
        : url.split('/').pop() || item.defaultLabel
      docs[item.key] = { url, name }
    }
  }

  const latestApprovedTx = !isCalon
    ? (((txApprovedRes.data ?? []) as Record<string, unknown>[])[0] ?? null)
    : null

  return {
    dob,
    workLocationId: toStr(
      empRow.work_location_id ||
        latestApprovedTx?.new_location_id ||
        latestApprovedTx?.work_location_id ||
        empRow.area_cover,
    ),
    unitId: toStr(empRow.unit_id || empRow.location_id || employee.location_id),
    positionId: toStr(empRow.position_id || employee.position_id),
    levelId: toStr(empRow.level_id),
    benefit,
    biodata,
    docs,
  }
}

export async function uploadTxDocumentFile(
  employeeIdentifier: string,
  docKey: TxDocKey,
  file: File,
): Promise<{ url: string; name: string }> {
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran berkas melebihi batas maksimal 10 MB!')
  }

  const bucketName = import.meta.env.VITE_SUPABASE_MEDIA_BUCKET || 'digiasha-media'
  const ext = file.name.split('.').pop() || (file.type.includes('pdf') ? 'pdf' : 'jpg')
  const timestamp = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 14)
  const random = Math.floor(Math.random() * 10000)
  const safeEmp = employeeIdentifier.replace(/[^a-zA-Z0-9_-]/g, '') || 'EMP'
  const filePath = `employee_docs/${safeEmp}/${docKey.toUpperCase()}-${timestamp}-${random}.${ext}`

  const { error: upErr } = await supabase.storage.from(bucketName).upload(filePath, file, {
    contentType: file.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg'),
    upsert: true,
  })

  if (upErr) {
    throw new Error(`Gagal mengunggah berkas ke storage: ${upErr.message}`)
  }

  const { data: pubData } = supabase.storage.from(bucketName).getPublicUrl(filePath)
  if (!pubData?.publicUrl) {
    throw new Error('Gagal mendapatkan URL publik berkas.')
  }

  return { url: pubData.publicUrl, name: file.name }
}

export interface SubmitEmployeeTxInput {
  employee: EmployeeDirectoryItem
  createdByNip: string | null
  effectiveDate: string
  selectedTypes: string[]
  // Prev context
  prevWorkLocationId: string | null
  prevUnitId: string | null
  prevPositionId: string | null
  prevLevelId: string | null
  prevBenefit: TxBenefitSnapshot
  // Subform A: Penerimaan
  penerimaanWorkLocId: string
  penerimaanUnitId: string
  penerimaanPositionId: string
  penerimaanJoinDate: string
  penerimaanStatus: string
  penerimaanContractNo: string
  penerimaanContractStart: string
  penerimaanContractEnd: string
  // Subform B: Tetap PKWTT
  tetapContractNo: string
  tetapContractStart: string
  tetapEnd50Date: string | null
  // Subform C/D: Kontrak PKWT
  kontrakContractNo: string
  kontrakContractStart: string
  kontrakContractEnd: string
  // Subform E/F/G/H: Pergerakan
  rotasiNewPosId: string
  promosiNewLvlId: string
  promosiNewPosId: string
  demosiNewLvlId: string
  demosiNewPosId: string
  mutasiNewLocId: string
  mutasiNewUnitId: string
  // Subform I: Benefit Baru
  newBenefit: TxBenefitSnapshot
  // Subform J/K/L: Exit
  exitUangPisah: number
  exitFormNo: string
  exitNotes: string
  invReturned: string[]
  invNotReturned: string[]
  // Subform M: Biodata
  biodata: TxBiodataState
  // Docs
  docs: TxDocsMap
  // Staging Approvals
  approverNips: string[]
}

export async function submitEmployeeTransaction(
  input: SubmitEmployeeTxInput,
): Promise<{ id: string; status: string; needsAgreement: boolean }> {
  const { employee, selectedTypes, approverNips } = input
  if (selectedTypes.length === 0) {
    throw new Error('Pilih minimal satu jenis transaksi!')
  }
  if (!input.effectiveDate) {
    throw new Error('Tanggal berlaku (Effective Date) wajib diisi!')
  }

  const isPenerimaan = selectedTypes.includes('Penerimaan Karyawan')
  const isTetap = selectedTypes.includes('Tetap (PKWTT)')
  const isKontrak = selectedTypes.includes('Pengangkatan Kontrak')
  const isPerpanjang = selectedTypes.includes('Perpanjang Kontrak')
  const isRotasi = selectedTypes.includes('Rotasi')
  const isPromosi = selectedTypes.includes('Promosi')
  const isDemosi = selectedTypes.includes('Demosi')
  const isMutasi = selectedTypes.includes('Mutasi')
  const isBenefit = selectedTypes.includes('Penyesuaian Benefit')
  const isBiodata = selectedTypes.includes('Pembaruan Data Pribadi')
  const isExit =
    selectedTypes.includes('Resign') ||
    selectedTypes.includes('PHK') ||
    selectedTypes.includes('Pensiun')

  const validApprovers = approverNips.filter(Boolean)
  if (validApprovers.length === 0 && !isBiodata) {
    throw new Error(
      'Tentukan minimal satu approver pada Staging Approval atau centang Pembaruan Data Pribadi untuk konfirmasi mandiri!',
    )
  }

  // Aturan bisnis v1:
  // A-D (Penerimaan, Tetap, Kontrak, Perpanjang) -> IN_REVIEW (terikat kontrak fisik)
  // Perubahan internal tanpa A-D -> PENDING_AGREEMENT (butuh ttd elektronik karyawan)
  const hasContractAction = isPenerimaan || isTetap || isKontrak || isPerpanjang
  const hasInternalAdjustment =
    isRotasi || isPromosi || isDemosi || isMutasi || isBenefit || isBiodata
  const needsAgreement =
    !hasContractAction && (hasInternalAdjustment || validApprovers.length === 0)
  const initialStatus = needsAgreement ? 'PENDING_AGREEMENT' : 'IN_REVIEW'
  const now = new Date().toISOString()

  const newPosId = isRotasi
    ? input.rotasiNewPosId || null
    : isPromosi
      ? input.promosiNewPosId || null
      : isDemosi
        ? input.demosiNewPosId || null
        : null

  const newLvlId = isPromosi
    ? input.promosiNewLvlId || null
    : isDemosi
      ? input.demosiNewLvlId || null
      : null

  const contractNo = isTetap
    ? input.tetapContractNo.trim() || null
    : isKontrak || isPerpanjang
      ? input.kontrakContractNo.trim() || null
      : input.penerimaanContractNo.trim() || null

  const contractStart = isTetap
    ? input.tetapContractStart || input.effectiveDate
    : isKontrak || isPerpanjang
      ? input.kontrakContractStart || input.effectiveDate
      : input.penerimaanContractStart || null

  const contractEnd = isTetap
    ? input.tetapEnd50Date
    : isKontrak || isPerpanjang
      ? input.kontrakContractEnd || null
      : input.penerimaanContractEnd || null

  const periodMapped =
    input.newBenefit.periodType === '1-30'
      ? 'BULANAN'
      : input.newBenefit.periodType === '16-15'
        ? 'CUT_OFF'
        : input.prevBenefit.periodType === '1-30'
          ? 'BULANAN'
          : 'CUT_OFF'

  const pphSchemeFinal =
    (isBenefit ? input.newBenefit.pphScheme : input.prevBenefit.pphScheme) || 'Not Set'

  const personalDataUpdates = isBiodata
    ? {
        nama_lengkap: input.biodata.nama.trim() || null,
        ktp_number: input.biodata.nik.trim() || null,
        nik_ktp: input.biodata.nik.trim() || null,
        npwp_number: input.biodata.npwp.trim() || null,
        pob: input.biodata.pob.trim() || null,
        dob: input.biodata.dob || null,
        gender: input.biodata.gender || 'Laki-laki',
        religion: input.biodata.religion || 'Islam',
        marital_status: input.biodata.marital || 'Belum Kawin',
        spouse_name: input.biodata.spouse.trim() || null,
        number_of_dependents:
          input.biodata.childrenCount || input.biodata.children.filter(Boolean).length,
        children: input.biodata.children.map((c) => c.trim()).filter(Boolean),
        address_ktp: input.biodata.alamatKtp.trim() || null,
        address_domicile: input.biodata.alamatDom.trim() || null,
        lat: input.biodata.lat.trim() || null,
        lng: input.biodata.lng.trim() || null,
        phone: input.biodata.phone.trim() || null,
        wa: input.biodata.wa.trim() || null,
        emergency_contact_name: input.biodata.emergName.trim() || null,
        emergency_contact_relation: input.biodata.emergRel.trim() || null,
        emergency_contact_phone: input.biodata.emergPhone.trim() || null,
        education_level: input.biodata.education || 'S1',
        education_major: input.biodata.major.trim() || null,
      }
    : null

  const txPayload: Record<string, unknown> = {
    employee_id: employee.id,
    nip: isPenerimaan ? 'AUTO_GENERATE' : employee.nip,
    transaction_types: selectedTypes,
    effective_date: input.effectiveDate,
    status: initialStatus,
    current_stage: 1,
    created_by_nip: input.createdByNip,
    created_at: now,
    updated_at: now,

    // Penempatan & Kontrak
    work_location_id: isPenerimaan
      ? input.penerimaanWorkLocId || null
      : isMutasi
        ? input.mutasiNewLocId || null
        : input.prevWorkLocationId || null,
    unit_id: isPenerimaan
      ? input.penerimaanUnitId || null
      : isMutasi
        ? input.mutasiNewUnitId || null
        : input.prevUnitId || null,
    position_id: isPenerimaan
      ? input.penerimaanPositionId || null
      : newPosId || input.prevPositionId || null,
    join_date: isPenerimaan
      ? input.penerimaanJoinDate || input.effectiveDate
      : employee.tanggal_masuk || null,
    employment_status: isTetap
      ? 'PKWTT'
      : isPenerimaan
        ? input.penerimaanStatus || 'PKWT'
        : isKontrak || isPerpanjang
          ? 'PKWT'
          : employee.status_kerja || 'PKWT',
    contract_no: contractNo,
    contract_start_date: contractStart,
    contract_end_date: contractEnd,

    // Pergerakan posisi
    prev_position_id: input.prevPositionId || employee.jabatan || null,
    new_position_id: newPosId,
    prev_level_id: input.prevLevelId || null,
    new_level_id: newLvlId,
    prev_location_id: input.prevWorkLocationId || null,
    new_location_id: isMutasi ? input.mutasiNewLocId || null : null,
    prev_unit_id: input.prevUnitId || employee.cabang || null,
    new_unit_id: isMutasi ? input.mutasiNewUnitId || null : null,

    // Benefit (9 tunjangan + payroll info)
    prev_basic_salary: input.prevBenefit.basicSalary,
    new_basic_salary: isBenefit ? input.newBenefit.basicSalary : input.prevBenefit.basicSalary,
    prev_allowance_jabatan: input.prevBenefit.allowJabatan,
    new_allowance_jabatan: isBenefit
      ? input.newBenefit.allowJabatan
      : input.prevBenefit.allowJabatan,
    prev_allowance_transport: input.prevBenefit.allowTransport,
    new_allowance_transport: isBenefit
      ? input.newBenefit.allowTransport
      : input.prevBenefit.allowTransport,
    prev_allowance_komunikasi: input.prevBenefit.allowKomunikasi,
    new_allowance_komunikasi: isBenefit
      ? input.newBenefit.allowKomunikasi
      : input.prevBenefit.allowKomunikasi,
    prev_allowance_tempat_tinggal: input.prevBenefit.allowTempatTinggal,
    new_allowance_tempat_tinggal: isBenefit
      ? input.newBenefit.allowTempatTinggal
      : input.prevBenefit.allowTempatTinggal,
    prev_allowance_penempatan: input.prevBenefit.allowPenempatan,
    new_allowance_penempatan: isBenefit
      ? input.newBenefit.allowPenempatan
      : input.prevBenefit.allowPenempatan,
    prev_allowance_kemahalan: input.prevBenefit.allowKemahalan,
    new_allowance_kemahalan: isBenefit
      ? input.newBenefit.allowKemahalan
      : input.prevBenefit.allowKemahalan,
    prev_allowance_makan: input.prevBenefit.allowMakan,
    new_allowance_makan: isBenefit ? input.newBenefit.allowMakan : input.prevBenefit.allowMakan,
    prev_allowance_khusus: input.prevBenefit.allowKhusus,
    new_allowance_khusus: isBenefit ? input.newBenefit.allowKhusus : input.prevBenefit.allowKhusus,
    prev_allowance_insentif: input.prevBenefit.allowInsentif,
    new_allowance_insentif: isBenefit
      ? input.newBenefit.allowInsentif
      : input.prevBenefit.allowInsentif,
    payroll_period_type: periodMapped,
    pph_scheme: pphSchemeFinal,
    bank_name: isBenefit
      ? input.newBenefit.bankName.trim() || input.prevBenefit.bankName || null
      : input.prevBenefit.bankName || null,
    bank_account_holder: isBenefit
      ? input.newBenefit.bankHolder.trim() || input.prevBenefit.bankHolder || null
      : input.prevBenefit.bankHolder || null,
    bank_account_no: isBenefit
      ? input.newBenefit.bankAccount.trim() || input.prevBenefit.bankAccount || null
      : input.prevBenefit.bankAccount || null,
    payroll_deductions_json: isBenefit
      ? {
          pph_scheme: pphSchemeFinal,
          apply_bpjs_kes: input.newBenefit.applyBpjsKes,
          apply_bpjs_tk: input.newBenefit.applyBpjsTk,
          bank_name: input.newBenefit.bankName.trim() || input.prevBenefit.bankName || null,
          bank_account_holder:
            input.newBenefit.bankHolder.trim() || input.prevBenefit.bankHolder || null,
          bank_account_no:
            input.newBenefit.bankAccount.trim() || input.prevBenefit.bankAccount || null,
        }
      : {
          pph_scheme: pphSchemeFinal,
          apply_bpjs_kes: input.prevBenefit.applyBpjsKes,
          apply_bpjs_tk: input.prevBenefit.applyBpjsTk,
          bank_name: input.prevBenefit.bankName || null,
          bank_account_holder: input.prevBenefit.bankHolder || null,
          bank_account_no: input.prevBenefit.bankAccount || null,
        },

    // Exit
    uang_pisah: isExit ? input.exitUangPisah : 0,
    uang_pisah_notes: isExit ? input.exitNotes.trim() || null : null,
    exit_interview_no: isExit ? input.exitFormNo.trim() || null : null,
    inventory_returned: isExit
      ? input.invReturned.map((i) => i.trim()).filter(Boolean).join(', ') || null
      : null,
    inventory_not_returned: isExit
      ? input.invNotReturned.map((i) => i.trim()).filter(Boolean).join(', ') || null
      : null,

    // Dokumen
    doc_cv_url: input.docs.cv?.url || null,
    doc_ktp_url: input.docs.ktp?.url || null,
    doc_kk_url: input.docs.kk?.url || null,
    doc_npwp_url: input.docs.npwp?.url || null,
    doc_kontrak_url: input.docs.kontrak?.url || null,

    // Biodata
    personal_data_updates: personalDataUpdates,
  }

  let { data: createdTx, error: txErr } = await supabase
    .from('hr_employee_transactions')
    .insert([txPayload])
    .select('id')
    .single()

  // Auto-retry tanpa kolom opsional jika belum ada di schema cache
  if (
    txErr &&
    (txErr.message?.includes('column') || txErr.code === 'PGRST204' || txErr.code === '42703')
  ) {
    const retryPayload = { ...txPayload }
    delete retryPayload.pph_scheme
    delete retryPayload.bank_name
    delete retryPayload.bank_account_holder
    delete retryPayload.bank_account_no
    const retryRes = await supabase
      .from('hr_employee_transactions')
      .insert([retryPayload])
      .select('id')
      .single()
    createdTx = retryRes.data
    txErr = retryRes.error
  }

  if (txErr || !createdTx?.id) {
    throw new Error(txErr?.message || 'Gagal menyimpan pengajuan transaksi kepegawaian.')
  }

  const txId = String(createdTx.id)

  if (validApprovers.length > 0) {
    const stagingRows = validApprovers.map((nip, idx) => ({
      transaction_id: txId,
      stage_order: idx + 1,
      approver_role: `Approver Staging ${idx + 1}`,
      approver_nip: nip,
      status: needsAgreement ? 'WAITING_AGREEMENT' : idx === 0 ? 'PENDING' : 'WAITING',
      created_at: now,
      updated_at: now,
    }))

    await supabase.from('hr_transaction_staging_approvals').insert(stagingRows)
  }

  return { id: txId, status: initialStatus, needsAgreement }
}

/**
 * Admin Reset Password Karyawan via RPC Supabase `admin_reset_employee_password`.
 * Identik dengan window.adminResetEmployeePassword di Digi-Action v1.
 */
export async function adminResetEmployeePassword(targetNip: string): Promise<void> {
  const cleanNip = targetNip.trim()
  if (!cleanNip) throw new Error('NIP karyawan tidak valid.')
  const { error } = await supabase.rpc('admin_reset_employee_password', {
    target_nip: cleanNip,
  })
  if (error) {
    throw new Error(error.message || 'Gagal mereset kata sandi karyawan.')
  }
}
