export type ApprovalScope = 'INBOX' | 'MY'
export type ApprovalStatusFilter = 'PENDING' | 'ALL' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export interface ApprovalItem {
  id: string
  isCareerTx: boolean
  txId?: string
  stageId?: string
  currentStageOrder?: number
  totalStages?: number
  employeeId?: string
  nip: string
  nama: string
  cabang: string
  jenis: string
  tglMulai: string
  tglSelesai: string
  catatan: string
  selfieUrl: string
  picApprovalNip: string
  picApprovalNama: string
  statusApproval: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
  rawTxStatus?: string
  approverNotes?: string
  timestamp: string
  /** True jika item ini masuk Inbox persetujuan user sebagai atasan/approver */
  isForMeAsApprover: boolean
  /** True jika item ini milik user sendiri (Pengajuan Saya / Persetujuan Pribadi) */
  isMyOwn: boolean
  /** True jika butuh Persetujuan Elektronik Pribadi dari karyawan ybs */
  needsPersonalAgreement: boolean
  /** Raw payload transaksi karir dari hr_employee_transactions untuk render rincian lengkap */
  rawTx?: Record<string, unknown>
}
