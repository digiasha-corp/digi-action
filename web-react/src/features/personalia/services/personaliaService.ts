import type {
  EmployeeDirectoryItem,
  EmployeePersonalDetail,
  EmployeeTransactionItem,
  MonthlyAttendanceSummary,
} from '@/features/personalia/types'
import { supabase } from '@/lib/supabase'

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

export async function fetchEmployeeDirectory(): Promise<EmployeeDirectoryItem[]> {
  const { data, error } = await supabase
    .from('hr_employees')
    .select(
      `
      id, nip, name, email, position_id, location_id, supervisor_id,
      status_kerja, tanggal_masuk, tanggal_selesai_kontrak, deleted_at,
      hr_job_positions ( nama_jabatan ),
      hr_organization_units ( nama_unit )
    `,
    )
    .is('deleted_at', null)
    .order('name', { ascending: true })

  if (error || !Array.isArray(data)) return []

  return data.map((row) => {
    const pos = unwrapSingle(
      row.hr_job_positions as { nama_jabatan?: string } | { nama_jabatan?: string }[] | null,
    )
    const unit = unwrapSingle(
      row.hr_organization_units as { nama_unit?: string } | { nama_unit?: string }[] | null,
    )
    const statusKerja = String(row.status_kerja || 'PKWTT')
    return {
      id: String(row.id),
      nip: String(row.nip || '-'),
      name: String(row.name || 'Karyawan'),
      email: String(row.email || '-'),
      position_id: (row.position_id as string | null) ?? null,
      jabatan: String(pos?.nama_jabatan || '-'),
      location_id: (row.location_id as string | null) ?? null,
      cabang: String(unit?.nama_unit || '-'),
      supervisor_id: (row.supervisor_id as string | null) ?? null,
      status_kerja: statusKerja,
      tanggal_masuk: (row.tanggal_masuk as string | null) ?? null,
      tanggal_selesai_kontrak: (row.tanggal_selesai_kontrak as string | null) ?? null,
      is_active: statusKerja.toUpperCase() !== 'NONAKTIF',
    }
  })
}

export async function fetchEmployeePersonalDetail(
  employeeId: string,
): Promise<EmployeePersonalDetail> {
  const empty: EmployeePersonalDetail = {
    employee_id: employeeId,
    ktp_number: '',
    pob: '',
    dob: '',
    gender: '',
    religion: '',
    marital_status: '',
    phone: '',
    address_ktp: '',
    address_domicile: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    foto_profile_url: '',
  }

  const { data, error } = await supabase
    .from('hr_employee_personal_details')
    .select('*')
    .eq('employee_id', employeeId)
    .maybeSingle()

  if (error || !data) return empty

  return {
    employee_id: employeeId,
    ktp_number: String(data.ktp_number || ''),
    pob: String(data.pob || ''),
    dob: String(data.dob || ''),
    gender: String(data.gender || ''),
    religion: String(data.religion || ''),
    marital_status: String(data.marital_status || ''),
    phone: String(data.phone || ''),
    address_ktp: String(data.address_ktp || ''),
    address_domicile: String(data.address_domicile || ''),
    emergency_contact_name: String(data.emergency_contact_name || ''),
    emergency_contact_phone: String(data.emergency_contact_phone || ''),
    foto_profile_url: String(data.foto_profile_url || ''),
  }
}

export async function updateEmployeeAndDetails(
  employee: {
    id: string
    name: string
    email: string
    position_id: string | null
    location_id: string | null
    supervisor_id: string | null
    status_kerja: string
    tanggal_masuk: string | null
  },
  personal: EmployeePersonalDetail,
): Promise<void> {
  const { error: empErr } = await supabase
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

  if (empErr) throw new Error(empErr.message)

  const { error: detErr } = await supabase.from('hr_employee_personal_details').upsert(
    {
      employee_id: employee.id,
      name: employee.name.trim(),
      email: employee.email.trim() || null,
      ktp_number: personal.ktp_number.trim() || null,
      pob: personal.pob.trim() || null,
      dob: personal.dob || null,
      gender: personal.gender || null,
      religion: personal.religion || null,
      marital_status: personal.marital_status || null,
      phone: personal.phone.trim() || null,
      address_ktp: personal.address_ktp.trim() || null,
      address_domicile: personal.address_domicile.trim() || null,
      emergency_contact_name: personal.emergency_contact_name.trim() || null,
      emergency_contact_phone: personal.emergency_contact_phone.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'employee_id' },
  )

  if (detErr) throw new Error(detErr.message)
}

export async function fetchEmployeeTransactions(
  employees: EmployeeDirectoryItem[],
): Promise<EmployeeTransactionItem[]> {
  const { data, error } = await supabase
    .from('hr_employee_transactions')
    .select(
      'id, employee_id, nip, transaction_types, effective_date, status, employment_status, created_by_nip, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(150)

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
      transaction_types: Array.isArray(row.transaction_types)
        ? row.transaction_types.map(String)
        : [],
      effective_date: String(row.effective_date || ''),
      status: String(row.status || 'PENDING_APPROVAL'),
      employment_status: String(row.employment_status || '-'),
      created_by_nip: String(row.created_by_nip || '-'),
      created_at: String(row.created_at || ''),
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
