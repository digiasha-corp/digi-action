import type {
  EmployeeDirectoryItem,
  EmployeeDossierDocument,
  EmployeePayrollInfo,
  EmployeePersonalDetail,
  EmployeeTransactionItem,
  MonthlyAttendanceSummary,
} from '@/features/personalia/types'
import { supabase } from '@/lib/supabase'

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

function asRecord(val: unknown): Record<string, unknown> {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    return val as Record<string, unknown>
  }
  return {}
}

const EXIT_STATUSES = ['RESIGN', 'PHK', 'PENSIUN']

export async function fetchEmployeeDirectory(): Promise<EmployeeDirectoryItem[]> {
  const [empRes, exitTxRes] = await Promise.all([
    supabase
      .from('hr_employees')
      .select(
        `
        id, nip, name, email, position_id, location_id, supervisor_id,
        status_kerja, tanggal_masuk, tanggal_selesai_kontrak, deleted_at,
        hr_job_positions ( nama_jabatan ),
        hr_organization_units ( nama_unit )
      `,
      )
      .order('nip', { ascending: true }),
    supabase
      .from('hr_employee_transactions')
      .select('employee_id, nip, transaction_types, effective_date')
      .eq('status', 'APPROVED')
      .eq('is_applied', true),
  ])

  if (empRes.error || !Array.isArray(empRes.data)) return []

  const exitTxMap = new Map<string, { exitStatus: string; effective_date: string | null }>()
  for (const tx of exitTxRes.data || []) {
    const types = Array.isArray(tx.transaction_types)
      ? tx.transaction_types.map(String)
      : tx.transaction_types
        ? [String(tx.transaction_types)]
        : []
    const isResign = types.some((t) => t.toLowerCase().includes('resign'))
    const isPhk = types.some((t) => t.toLowerCase().includes('phk'))
    const isPensiun = types.some((t) => t.toLowerCase().includes('pensiun'))
    if (isResign || isPhk || isPensiun) {
      const exitStatus = isResign ? 'RESIGN' : isPhk ? 'PHK' : 'PENSIUN'
      const info = { exitStatus, effective_date: (tx.effective_date as string | null) ?? null }
      if (tx.employee_id) exitTxMap.set(String(tx.employee_id), info)
      if (tx.nip) exitTxMap.set(String(tx.nip), info)
    }
  }

  return empRes.data.map((row) => {
    const pos = unwrapSingle(
      row.hr_job_positions as { nama_jabatan?: string } | { nama_jabatan?: string }[] | null,
    )
    const unit = unwrapSingle(
      row.hr_organization_units as { nama_unit?: string } | { nama_unit?: string }[] | null,
    )

    const rawStatus = String(row.status_kerja || 'PKWTT')
    const nipStr = String(row.nip || '-')
    const isCalon =
      rawStatus.toUpperCase() === 'CALON' ||
      (nipStr.startsWith('CAND-') && (!row.status_kerja || rawStatus.toUpperCase() === 'CALON'))

    const exitInfo = exitTxMap.get(String(row.id)) || exitTxMap.get(nipStr)
    const curUpper = rawStatus.toUpperCase()
    const hasExitStatus = EXIT_STATUSES.includes(curUpper)

    let finalStatusKerja = rawStatus
    let finalDeletedAt = (row.deleted_at as string | null) ?? null

    if (!isCalon && exitInfo) {
      if (!hasExitStatus) finalStatusKerja = exitInfo.exitStatus
      if (!finalDeletedAt) {
        finalDeletedAt = exitInfo.effective_date
          ? `${exitInfo.effective_date}T00:00:00Z`
          : new Date().toISOString()
      }
    } else if (!isCalon && finalDeletedAt && !hasExitStatus) {
      finalStatusKerja = 'RESIGN'
    }

    const isExited = !isCalon && (Boolean(finalDeletedAt) || EXIT_STATUSES.includes(finalStatusKerja.toUpperCase()))
    const isInactive = isExited || finalStatusKerja.toUpperCase() === 'NONAKTIF'

    // Sinkronisasi otomatis ke hr_employees jika karyawan sudah Resign/PHK/Pensiun
    // namun status/deleted_at/jabatan/unit belum dibersihkan di database
    if (
      isExited &&
      (!hasExitStatus ||
        !row.deleted_at ||
        row.position_id !== null ||
        row.location_id !== null ||
        row.supervisor_id !== null)
    ) {
      void supabase
        .from('hr_employees')
        .update({
          status_kerja: finalStatusKerja,
          deleted_at: finalDeletedAt || new Date().toISOString(),
          position_id: null,
          location_id: null,
          supervisor_id: null,
        })
        .eq('id', row.id)
    }

    return {
      id: String(row.id),
      nip: nipStr,
      name: String(row.name || 'Karyawan'),
      email: String(row.email || '-'),
      position_id: isExited ? null : ((row.position_id as string | null) ?? null),
      jabatan: isExited ? 'N/A' : String(pos?.nama_jabatan || (isCalon ? 'Calon Karyawan' : 'N/A')),
      location_id: isExited ? null : ((row.location_id as string | null) ?? null),
      cabang: isExited ? 'N/A' : String(unit?.nama_unit || 'N/A'),
      supervisor_id: isExited ? null : ((row.supervisor_id as string | null) ?? null),
      status_kerja: finalStatusKerja,
      tanggal_masuk: (row.tanggal_masuk as string | null) ?? null,
      tanggal_selesai_kontrak: (row.tanggal_selesai_kontrak as string | null) ?? null,
      is_active: !isCalon && !isInactive,
    }
  })
}

export async function fetchEmployeePersonalDetail(
  employeeId: string,
): Promise<EmployeePersonalDetail> {
  const empty: EmployeePersonalDetail = {
    employee_id: employeeId,
    ktp_number: '',
    npwp: '',
    pob: '',
    dob: '',
    gender: '',
    religion: '',
    marital_status: '',
    spouse_name: '',
    children_count: 0,
    children_names: [],
    phone: '',
    whatsapp: '',
    address_ktp: '',
    address_domicile: '',
    domicile_lat: '',
    domicile_lng: '',
    emergency_contact_name: '',
    emergency_contact_relation: '',
    emergency_contact_phone: '',
    foto_profile_url: '',
    documents: [],
  }

  const { data, error } = await supabase
    .from('hr_employee_personal_details')
    .select('*')
    .eq('employee_id', employeeId)
    .maybeSingle()

  if (error || !data) return empty

  const extra = asRecord(data.personal_details)
  const rawChildren = Array.isArray(extra.children_names)
    ? extra.children_names.map(String).filter(Boolean)
    : Array.isArray(extra.children)
      ? extra.children.map(String).filter(Boolean)
      : []

  const docs: EmployeeDossierDocument[] = []
  if (data.foto_profile_url) {
    docs.push({ label: 'Pas Foto Profil', url: String(data.foto_profile_url) })
  }
  const extraDocs = asRecord(extra.documents)
  Object.entries(extraDocs).forEach(([key, val]) => {
    if (typeof val === 'string' && val.startsWith('http')) {
      docs.push({ label: key.replace(/_/g, ' ').toUpperCase(), url: val })
    }
  })

  return {
    employee_id: employeeId,
    ktp_number: String(data.ktp_number || extra.ktp_number || ''),
    npwp: String(data.npwp || extra.npwp || ''),
    pob: String(data.pob || extra.pob || ''),
    dob: String(data.dob || extra.dob || ''),
    gender: String(data.gender || extra.gender || ''),
    religion: String(data.religion || extra.religion || ''),
    marital_status: String(data.marital_status || extra.marital_status || ''),
    spouse_name: String(extra.spouse_name || ''),
    children_count: Number(extra.children_count ?? data.number_of_dependents ?? rawChildren.length) || 0,
    children_names: rawChildren,
    phone: String(data.phone || extra.phone || ''),
    whatsapp: String(extra.whatsapp || data.phone || ''),
    address_ktp: String(data.address_ktp || extra.address_ktp || ''),
    address_domicile: String(data.address_domicile || extra.address_domicile || ''),
    domicile_lat: String(extra.domicile_lat || extra.lat || ''),
    domicile_lng: String(extra.domicile_lng || extra.lng || ''),
    emergency_contact_name: String(data.emergency_contact_name || extra.emergency_contact_name || ''),
    emergency_contact_relation: String(
      data.emergency_contact_relation || extra.emergency_contact_relation || '',
    ),
    emergency_contact_phone: String(
      data.emergency_contact_phone || extra.emergency_contact_phone || '',
    ),
    foto_profile_url: String(data.foto_profile_url || ''),
    documents: docs,
  }
}

export async function fetchEmployeePayrollInfo(
  employeeId: string,
): Promise<EmployeePayrollInfo | null> {
  const { data } = await supabase
    .from('hr_employee_career_histories')
    .select('*')
    .eq('employee_id', employeeId)
    .order('effective_date', { ascending: false })
    .limit(1)

  const row = Array.isArray(data) && data.length > 0 ? data[0] : null
  if (!row) return null

  return {
    basic_salary: Number(row.basic_salary || row.gaji_pokok || 0),
    allowance_jabatan: Number(row.allowance_jabatan || row.tunjangan_jabatan || 0),
    allowance_transport: Number(row.allowance_transport || row.tunjangan_transport || 0),
    allowance_komunikasi: Number(row.allowance_komunikasi || row.tunjangan_komunikasi || 0),
    allowance_tempat_tinggal: Number(
      row.allowance_tempat_tinggal || row.tunjangan_tempat_tinggal || 0,
    ),
    bank_name: String(row.bank_name || '-'),
    bank_account_no: String(row.bank_account_no || '-'),
    bank_account_holder: String(row.bank_account_holder || '-'),
    effective_date: String(row.effective_date || ''),
  }
}

export async function updateEmployeeCore(employee: {
  id: string
  name: string
  email: string
  position_id: string | null
  location_id: string | null
  supervisor_id: string | null
  status_kerja: string
  tanggal_masuk: string | null
}): Promise<void> {
  const { error } = await supabase
    .from('hr_employees')
    .update({
      name: employee.name.trim(),
      email: employee.email.trim() || null,
      position_id: employee.position_id || null,
      location_id: employee.location_id || null,
      supervisor_id: employee.supervisor_id || null,
      status_kerja: employee.status_kerja,
      tanggal_masuk: employee.tanggal_masuk || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', employee.id)

  if (error) throw new Error(error.message)
}

export async function fetchEmployeeTransactions(
  employees: EmployeeDirectoryItem[],
  employeeIdFilter?: string,
): Promise<EmployeeTransactionItem[]> {
  let query = supabase
    .from('hr_employee_transactions')
    .select('*, hr_transaction_staging_approvals(*)')
    .order('created_at', { ascending: false })
    .limit(150)

  if (employeeIdFilter) {
    query = query.eq('employee_id', employeeIdFilter)
  }

  const { data, error } = await query
  if (error || !Array.isArray(data)) return []

  const empById = new Map(employees.map((e) => [e.id, e]))
  const empByNip = new Map(employees.map((e) => [e.nip, e]))

  return data.map((row) => {
    const emp = empById.get(String(row.employee_id)) || empByNip.get(String(row.nip))
    return {
      id: String(row.id),
      employee_id: String(row.employee_id || ''),
      nip: String(row.nip || emp?.nip || '-'),
      employee_name: emp?.name || String(row.nip || 'Karyawan'),
      jabatan: emp?.jabatan || '-',
      cabang: emp?.cabang || '-',
      transaction_types: Array.isArray(row.transaction_types)
        ? row.transaction_types.map(String)
        : row.transaction_types
          ? [String(row.transaction_types)]
          : [],
      effective_date: String(row.effective_date || ''),
      status: String(row.status || 'PENDING_APPROVAL'),
      is_applied: Boolean(row.is_applied),
      employment_status: String(row.employment_status || '-'),
      created_by_nip: String(row.created_by_nip || '-'),
      created_at: String(row.created_at || ''),
      rawTx: row as Record<string, unknown>,
    }
  })
}

export async function fetchMonthlyAttendanceSummary(
  monthYYYYMM: string,
): Promise<MonthlyAttendanceSummary[]> {
  const [yearStr, monthStr] = monthYYYYMM.split('-')
  const year = parseInt(yearStr, 10)
  const month = parseInt(monthStr, 10)
  const startDate = `${monthYYYYMM}-01`
  const nextMonthDate = new Date(year, month, 1).toISOString().slice(0, 10)

  const [absenRes, izinRes] = await Promise.all([
    supabase
      .from('hr_absensi_log')
      .select('nip, nama_karyawan, cabang, jenis_absen, status_kehadiran, menit_terlambat, timestamp')
      .gte('timestamp', `${startDate}T00:00:00`)
      .lt('timestamp', `${nextMonthDate}T00:00:00`),
    supabase
      .from('hr_izin_log')
      .select('nip, nama, cabang, jenis_izin, status_approval, tgl_mulai')
      .gte('tgl_mulai', startDate)
      .lt('tgl_mulai', nextMonthDate),
  ])

  const map = new Map<string, MonthlyAttendanceSummary>()
  const ensure = (nip: string, nama: string, cabang: string) => {
    const key = nip || nama
    if (!map.has(key)) {
      map.set(key, {
        nip: nip || '-',
        nama: nama || 'Karyawan',
        cabang: cabang || '-',
        hadir: 0,
        tepatWaktu: 0,
        terlambat: 0,
        totalMenitTerlambat: 0,
        izinCount: 0,
      })
    }
    return map.get(key)!
  }

  for (const row of absenRes.data || []) {
    const jenis = String(row.jenis_absen || '').toLowerCase()
    if (!jenis.includes('datang') && !jenis.includes('masuk')) continue
    const item = ensure(
      String(row.nip || '-'),
      String(row.nama_karyawan || 'Karyawan'),
      String(row.cabang || '-'),
    )
    item.hadir += 1
    const status = String(row.status_kehadiran || '').toUpperCase()
    if (status === 'TERLAMBAT') {
      item.terlambat += 1
      item.totalMenitTerlambat += Number(row.menit_terlambat || 0)
    } else {
      item.tepatWaktu += 1
    }
  }

  for (const row of izinRes.data || []) {
    if (String(row.status_approval || '').toUpperCase() === 'REJECTED') continue
    const item = ensure(
      String(row.nip || '-'),
      String(row.nama || 'Karyawan'),
      String(row.cabang || '-'),
    )
    item.izinCount += 1
  }

  return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama))
}
