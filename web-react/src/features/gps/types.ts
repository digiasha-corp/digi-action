export type GpsActivityType = 'Ganti GPS' | 'Cabut GPS' | 'Pasang GPS'

export interface IdleGpsDevice {
  imei: string
  status_device: string
  posisi_stock: string
  tipe: string
}

export interface McEasyLatestAlert {
  alertType: string
  date: string
}

export interface McEasyCheckData {
  imei: string
  license_plate?: string | null
  latitude?: number | null
  longitude?: number | null
  is_offline: boolean
  offline_reason?: string | null
  battery: number | null
  signal_strength?: number | null
  last_receive?: string | null
  last_packet?: string | null
  gmaps_url?: string | null
  latest_status_alert?: McEasyLatestAlert | null
}

export interface McEasyCheckState {
  imei: string
  checked: boolean
  passed: boolean
  warnings: string[]
  data: McEasyCheckData | null
  distanceMeters: number | null
  errorMessage?: string | null
}

export type FacStatusCode = '1' | '2' | '3' | '4' | '5' | '6' | '7'
export type FacFilterKey = 'WAJIB' | '7' | '5' | '4' | '6' | '3' | '2' | 'NORMAL'
export type FacContractFilter = 'ALL' | 'LIVE' | 'EXPIRED'

export interface GpsTelemetryRow {
  imei: string
  vehicle_id?: string | null
  license_plate_mceasy?: string | null
  last_packet?: string | null
  last_receive?: string | null
  last_motion?: string | null
  last_status_chg?: string | null
  latitude?: number | null
  longitude?: number | null
  speed?: number | null
  motion_status?: string | null
  battery?: number | null
  signal_strength?: number | null
  gsm_alarm_set?: boolean | null
  sum_distance?: number | null
  no_fasilitas?: string | null
  nopol?: string | null
  unit_desc?: string | null
  contract_status?: string | null
  dealer_name?: string | null
  cabang?: string | null
  cover_area_id?: string | null
  area_cover?: string | null
  is_offline: boolean
  offline_reason?: string | null
  is_low_battery: boolean
  has_removal_alert: boolean
  removal_alert_at?: string | null
  is_out_of_geofence: boolean
  nearest_geofence_label?: string | null
  distance_from_geofence_m?: number | null
  km_today?: number | null
  km_daily_avg?: number | null
  gmaps_url?: string | null
  auto_status_codes?: string[] | null
  synced_at?: string | null
}

export interface GpsDailyResponseRow {
  id?: string
  response_date: string
  no_fasilitas: string
  nopol: string
  dealer_name: string
  imei: string
  concern_codes: string[]
  concern_labels: string
  action_choice: string | null
  plan_date: string | null
  keterangan: string
  pic_nip: string | null
  pic_name: string | null
  updated_at?: string
}

export interface FacMonitoringItem {
  id: string
  no_fasilitas: string
  dealer: string
  cabang: string
  cover_area_id: string | null
  area_cover: string
  can_respond_as_fac: boolean
  asset_desc: string
  unit_name: string
  nopol: string
  imei: string
  status_kontrak: 'LIVE' | 'EXPIRED'
  gps_installed: boolean
  status_codes: FacStatusCode[]
  catatan: string
  plan_date: string
  action_choice: string
  needs_response_today: boolean
  responded_valid: boolean
  next_due_date: string | null
  required_cooldown_days: number
  latest_response: GpsDailyResponseRow | null
  telemetry: GpsTelemetryRow | null
}

export const STATUS_MAP: Record<
  FacStatusCode,
  { name: string; short: string; activeBg: string; normalBg: string }
> = {
  '1': {
    name: 'Tidak Pasang',
    short: 'Tdk Pasang',
    activeBg: 'bg-rose-600 text-white border-rose-600',
    normalBg: 'hover:border-rose-400 text-rose-700 bg-rose-50 border-rose-200',
  },
  '2': {
    name: 'Belum Lepas',
    short: 'Blm Lepas',
    activeBg: 'bg-purple-600 text-white border-purple-600',
    normalBg: 'hover:border-purple-400 text-purple-700 bg-purple-50 border-purple-200',
  },
  '3': {
    name: 'Belum Pasang',
    short: 'Blm Pasang',
    activeBg: 'bg-amber-500 text-white border-amber-500',
    normalBg: 'hover:border-amber-400 text-amber-700 bg-amber-50 border-amber-200',
  },
  '4': {
    name: 'Baterai Lemah',
    short: 'Batt Lemah',
    activeBg: 'bg-yellow-500 text-white border-yellow-500',
    normalBg: 'hover:border-yellow-400 text-yellow-700 bg-yellow-50 border-yellow-200',
  },
  '5': {
    name: 'Geser',
    short: 'Geser',
    activeBg: 'bg-blue-600 text-white border-blue-600',
    normalBg: 'hover:border-blue-400 text-blue-700 bg-blue-50 border-blue-200',
  },
  '6': {
    name: 'Pelepasan',
    short: 'Pelepasan',
    activeBg: 'bg-orange-600 text-white border-orange-600',
    normalBg: 'hover:border-orange-400 text-orange-700 bg-orange-50 border-orange-200',
  },
  '7': {
    name: 'Offline',
    short: 'Offline',
    activeBg: 'bg-slate-800 text-white border-slate-800',
    normalBg: 'hover:border-slate-400 text-slate-800 bg-slate-100 border-slate-200',
  },
}

export const FAC_COOLDOWN_DAYS: Record<string, number> = {
  '7': 1, // Offline: wajib setiap hari
  '5': 7, // Unit Geser: wajib setiap 7 hari
  '3': 3, // Belum Dipasang: wajib 3 hari berikutnya
  '4': 3, // Baterai Lemah: wajib 3 hari berikutnya
  '6': 3, // Pelepasan: wajib 3 hari berikutnya
  '2': 3, // Belum Dilepas: wajib 3 hari berikutnya
}

export const FAC_FILTER_DEFS: {
  key: FacFilterKey
  label: string
  activeCls: string
  normalCls: string
}[] = [
  {
    key: 'WAJIB',
    label: 'Wajib Ditanggapi',
    activeCls: 'bg-rose-600 text-white border-rose-700',
    normalCls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    key: '7',
    label: 'Offline',
    activeCls: 'bg-rose-700 text-white border-rose-800',
    normalCls: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    key: '5',
    label: 'Unit Geser',
    activeCls: 'bg-amber-600 text-white border-amber-700',
    normalCls: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    key: '4',
    label: 'Baterai Lemah',
    activeCls: 'bg-orange-600 text-white border-orange-700',
    normalCls: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  {
    key: '6',
    label: 'Pelepasan',
    activeCls: 'bg-purple-700 text-white border-purple-800',
    normalCls: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    key: '3',
    label: 'Belum Pasang',
    activeCls: 'bg-sky-700 text-white border-sky-800',
    normalCls: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  {
    key: '2',
    label: 'Belum Dilepas',
    activeCls: 'bg-indigo-700 text-white border-indigo-800',
    normalCls: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  {
    key: 'NORMAL',
    label: 'Normal',
    activeCls: 'bg-emerald-700 text-white border-emerald-800',
    normalCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
]
