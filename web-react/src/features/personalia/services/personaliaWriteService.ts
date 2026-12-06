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

  // 1. Insert ke hr_employees dengan status_kerja = 'CALON'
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

  // 2. Simpan detail pribadi sipil ke hr_employee_personal_details (dengan fallback aman)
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
    // Fallback minimal jika ada kolom opsional berbeda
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

export interface SubmitEmployeeTxInput {
  employee: EmployeeDirectoryItem
  createdByNip: string | null
  effectiveDate: string
  selectedTypes: string[]
  // Penerimaan & Kontrak
  workLocationId: string | null
  unitId: string | null
  positionId: string | null
  joinDate: string | null
  employmentStatus: string
  contractNo: string
  contractStartDate: string | null
  contractEndDate: string | null
  // Pergerakan Posisi
  newPositionId: string | null
  newUnitId: string | null
  newLocationId: string | null
  // Benefit
  newBasicSalary: number
  newAllowanceJabatan: number
  newAllowanceTransport: number
  newAllowanceKomunikasi: number
  newAllowanceTempatTinggal: number
  // Exit & Notes
  exitReason: string
  notes: string
  // Staging approvals (array of approver NIP)
  approverNips: string[]
}

export async function submitEmployeeTransaction(
  input: SubmitEmployeeTxInput,
): Promise<{ id: string; status: string }> {
  const { employee, selectedTypes, approverNips } = input
  if (selectedTypes.length === 0) {
    throw new Error('Pilih minimal satu jenis transaksi!')
  }

  const isPenerimaan = selectedTypes.includes('Penerimaan Karyawan')
  const isTetap = selectedTypes.includes('Tetap (PKWTT)')
  const isKontrak = selectedTypes.includes('Pengangkatan Kontrak')
  const isPerpanjang = selectedTypes.includes('Perpanjang Kontrak')
  const isBiodata = selectedTypes.includes('Pembaruan Data Pribadi')

  const validApprovers = approverNips.filter(Boolean)
  if (validApprovers.length === 0 && !isBiodata) {
    throw new Error(
      'Tentukan minimal satu approver pada Staging Approval atau centang Pembaruan Data Pribadi!',
    )
  }

  const hasContractAction = isPenerimaan || isTetap || isKontrak || isPerpanjang
  const initialStatus = !hasContractAction ? 'PENDING_AGREEMENT' : 'IN_REVIEW'
  const now = new Date().toISOString()

  const txPayload = {
    employee_id: employee.id,
    nip: isPenerimaan ? 'AUTO_GENERATE' : employee.nip,
    transaction_types: selectedTypes,
    effective_date: input.effectiveDate,
    status: initialStatus,
    current_stage: 1,
    created_by_nip: input.createdByNip,
    created_at: now,
    updated_at: now,
    work_location_id: input.workLocationId || input.newLocationId || null,
    unit_id: input.unitId || input.newUnitId || employee.location_id || null,
    position_id: input.positionId || input.newPositionId || employee.position_id || null,
    join_date: isPenerimaan ? input.joinDate || input.effectiveDate : employee.tanggal_masuk || null,
    employment_status: isTetap
      ? 'PKWTT'
      : isPenerimaan || isKontrak || isPerpanjang
        ? input.employmentStatus || 'PKWT'
        : employee.status_kerja || 'PKWT',
    contract_no: input.contractNo.trim() || null,
    contract_start_date: input.contractStartDate || null,
    contract_end_date: input.contractEndDate || null,
    prev_position_id: employee.position_id || null,
    new_position_id: input.newPositionId || null,
    prev_unit_id: employee.location_id || null,
    new_unit_id: input.newUnitId || null,
    new_location_id: input.newLocationId || null,
    new_basic_salary: input.newBasicSalary || 0,
    new_allowance_jabatan: input.newAllowanceJabatan || 0,
    new_allowance_transport: input.newAllowanceTransport || 0,
    new_allowance_komunikasi: input.newAllowanceKomunikasi || 0,
    new_allowance_tempat_tinggal: input.newAllowanceTempatTinggal || 0,
  }

  const { data: createdTx, error: txErr } = await supabase
    .from('hr_employee_transactions')
    .insert([txPayload])
    .select('id')
    .single()

  if (txErr || !createdTx?.id) {
    throw new Error(txErr?.message || 'Gagal menyimpan pengajuan transaksi kepegawaian.')
  }

  const txId = String(createdTx.id)

  if (validApprovers.length > 0) {
    const stagingRows = validApprovers.map((nip, idx) => ({
      transaction_id: txId,
      stage_order: idx + 1,
      approver_nip: nip,
      status: 'PENDING',
    }))

    await supabase.from('hr_transaction_staging_approvals').insert(stagingRows)
  }

  return { id: txId, status: initialStatus }
}
