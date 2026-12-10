import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Car,
  Check,
  ChevronDown,
  Copy,
  Loader2,
  MapPin,
  Satellite,
  Search,
  Send,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { fetchFacMasterDealers } from '@/features/fac-visit/services/facMasterService'
import { GpsPhotoUploader } from '@/features/gps/components/GpsPhotoUploader'
import { GpsRealtimeCheckBox } from '@/features/gps/components/GpsRealtimeCheckBox'
import {
  checkGpsRealtimeMcEasy,
  fetchGpsSupportMaster,
  formatGpsDistanceLabel,
  getTargetGpsLocationForBranch,
  isUnitContractInProcess,
  isVehicleEligibleForGpsActivity,
  normalizeStockWorkLocationName,
  submitGpsMaintenance,
} from '@/features/gps/services/gpsMaintainService'
import type { GpsActivityType, McEasyCheckState } from '@/features/gps/types'
import { getCurrentPosition } from '@/lib/native'

const INITIAL_CHECK_STATE: McEasyCheckState = {
  imei: '',
  checked: false,
  passed: false,
  warnings: [],
  data: null,
  distanceMeters: null,
}

const URGENCY_BADGE: Record<string, string> = {
  'Sangat Penting': 'bg-red-100 text-red-700 border-red-200',
  Penting: 'bg-orange-100 text-orange-700 border-orange-200',
  Moderat: 'bg-amber-100 text-amber-700 border-amber-200',
  Normal: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function GpsMaintainPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: facBundle, isLoading: loadingMaster } = useQuery({
    queryKey: ['fac-master-bundle', user?.nip, user?.role_id],
    queryFn: () => fetchFacMasterDealers(user!),
    enabled: Boolean(user),
  })

  const { data: gpsSupport } = useQuery({
    queryKey: ['gps-support-master'],
    queryFn: fetchGpsSupportMaster,
    enabled: Boolean(user),
  })

  const [actType, setActType] = useState<GpsActivityType>('Ganti GPS')
  const [dealerId, setDealerId] = useState('')
  const [dealerQuery, setDealerQuery] = useState('')
  const [dealerOpen, setDealerOpen] = useState(false)

  const [selectedNopol, setSelectedNopol] = useState('')
  const [vehicleQuery, setVehicleQuery] = useState('')
  const [vehicleOpen, setVehicleOpen] = useState(false)

  const [imeiBaru, setImeiBaru] = useState('')
  const [imeiQuery, setImeiQuery] = useState('')
  const [imeiOpen, setImeiOpen] = useState(false)

  const [fotoOld, setFotoOld] = useState<string | null>(null)
  const [fotoNewImei, setFotoNewImei] = useState<string | null>(null)
  const [fotoPosition, setFotoPosition] = useState<string | null>(null)
  const [catatanTeknis, setCatatanTeknis] = useState('')

  const [checkingMcEasy, setCheckingMcEasy] = useState(false)
  const [checkState, setCheckState] = useState<McEasyCheckState>(INITIAL_CHECK_STATE)
  const [warningConfirmed, setWarningConfirmed] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [waModalText, setWaModalText] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const dealerRef = useRef<HTMLDivElement>(null)
  const vehicleRef = useRef<HTMLDivElement>(null)
  const imeiRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dealerRef.current && !dealerRef.current.contains(e.target as Node)) setDealerOpen(false)
      if (vehicleRef.current && !vehicleRef.current.contains(e.target as Node)) setVehicleOpen(false)
      if (imeiRef.current && !imeiRef.current.contains(e.target as Node)) setImeiOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Eligible dealers for chosen activity
  const eligibleDealers = useMemo(() => {
    const dealers = facBundle?.dealers ?? []
    return dealers.filter((d) =>
      d.units.some((u) => isVehicleEligibleForGpsActivity(u, actType)),
    )
  }, [facBundle?.dealers, actType])

  const filteredDealers = useMemo(() => {
    const q = dealerQuery.trim().toLowerCase()
    if (!q) return eligibleDealers
    return eligibleDealers.filter(
      (d) =>
        d.dealer_name.toLowerCase().includes(q) ||
        String(d.cabang || '').toLowerCase().includes(q),
    )
  }, [eligibleDealers, dealerQuery])

  const selectedDealer = useMemo(
    () => eligibleDealers.find((d) => d.dealer_id === dealerId) ?? null,
    [eligibleDealers, dealerId],
  )

  // Eligible vehicles for selected dealer + activity
  const eligibleVehicles = useMemo(() => {
    if (!selectedDealer) return []
    return selectedDealer.units.filter((u) => isVehicleEligibleForGpsActivity(u, actType))
  }, [selectedDealer, actType])

  const filteredVehicles = useMemo(() => {
    const q = vehicleQuery.trim().toLowerCase()
    if (!q) return eligibleVehicles
    return eligibleVehicles.filter(
      (v) =>
        v.nopol.toLowerCase().includes(q) ||
        v.unit.toLowerCase().includes(q) ||
        v.no_fasilitas.toLowerCase().includes(q) ||
        v.imei_gps.toLowerCase().includes(q),
    )
  }, [eligibleVehicles, vehicleQuery])

  const selectedVehicle = useMemo(
    () => eligibleVehicles.find((v) => v.nopol === selectedNopol) ?? null,
    [eligibleVehicles, selectedNopol],
  )

  const imeiLama = selectedVehicle?.imei_gps || '-'

  // Target stock work location & idle GPS devices
  const workLocations = gpsSupport?.workLocations ?? []
  const orgUnits = gpsSupport?.orgUnits ?? []
  const targetLocation = useMemo(() => {
    const branch = selectedDealer?.cabang || user?.cabang || ''
    return getTargetGpsLocationForBranch(branch, workLocations, orgUnits)
  }, [selectedDealer?.cabang, user?.cabang, workLocations, orgUnits])

  const branchIdleGps = useMemo(() => {
    const allIdle = gpsSupport?.idleGps ?? []
    if (!targetLocation) return allIdle
    const targetLow = targetLocation.toLowerCase()
    return allIdle.filter((g) => {
      const posNorm = normalizeStockWorkLocationName(
        g.posisi_stock || g.tipe,
        workLocations,
      ).toLowerCase()
      return posNorm === targetLow || posNorm.includes(targetLow)
    })
  }, [gpsSupport?.idleGps, targetLocation, workLocations])

  const filteredIdleGps = useMemo(() => {
    const q = imeiQuery.trim().toLowerCase()
    if (!q) return branchIdleGps
    return branchIdleGps.filter(
      (g) =>
        g.imei.toLowerCase().includes(q) ||
        (g.posisi_stock || g.tipe).toLowerCase().includes(q),
    )
  }, [branchIdleGps, imeiQuery])

  function handleActivityChange(next: GpsActivityType) {
    setActType(next)
    setSelectedNopol('')
    setVehicleQuery('')
    setCheckState(INITIAL_CHECK_STATE)
    setWarningConfirmed(false)
    // Check if current dealer is still eligible
    if (dealerId) {
      const stillOk = (facBundle?.dealers ?? []).some(
        (d) =>
          d.dealer_id === dealerId &&
          d.units.some((u) => isVehicleEligibleForGpsActivity(u, next)),
      )
      if (!stillOk) {
        setDealerId('')
        setDealerQuery('')
      }
    }
  }

  async function runRealtimeCheck(targetImei?: string): Promise<McEasyCheckState | null> {
    const cleanImei = (targetImei ?? imeiBaru).replace(/\s+/g, '').trim()
    if (!cleanImei) {
      alert('Pilih nomor IMEI GPS baru terlebih dahulu sebelum mengecek status!')
      return null
    }
    setCheckingMcEasy(true)
    setWarningConfirmed(false)
    try {
      let userCoords: { lat: number; lng: number } | null = null
      try {
        const pos = await getCurrentPosition()
        userCoords = { lat: pos.latitude, lng: pos.longitude }
      } catch {
        userCoords = null
      }
      const res = await checkGpsRealtimeMcEasy(cleanImei, userCoords)
      setCheckState(res)
      return res
    } finally {
      setCheckingMcEasy(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user || submitting) return

    if (!selectedDealer) {
      alert('Pilih mitra dari daftar terlebih dahulu!')
      return
    }
    if (!selectedVehicle) {
      alert('Pilih kendaraan yang akan dimaintenance terlebih dahulu!')
      return
    }

    const cleanImeiBaru = imeiBaru.trim()
    if ((actType === 'Ganti GPS' || actType === 'Cabut GPS') && !fotoOld) {
      alert('Wajib mengambil foto IMEI GPS lama yang dicabut!')
      return
    }

    let latestCheck = checkState
    if (actType === 'Ganti GPS' || actType === 'Pasang GPS') {
      if (!cleanImeiBaru) {
        alert('Pilih nomor IMEI GPS baru yang terpasang!')
        return
      }
      if (!latestCheck.checked || latestCheck.imei !== cleanImeiBaru) {
        const res = await runRealtimeCheck(cleanImeiBaru)
        if (!res) return
        latestCheck = res
      }
      if (latestCheck.warnings.length > 0 && !warningConfirmed) {
        const warnText = latestCheck.warnings.map((w) => `• ${w}`).join('\n')
        const proceed = window.confirm(
          `⚠️ PERINGATAN STATUS GPS (${cleanImeiBaru}):\n\n${warnText}\n\nApakah Anda yakin tetap akan menggunakan GPS ini?`,
        )
        if (!proceed) return
        setWarningConfirmed(true)
      }
      if (!fotoNewImei) {
        alert('Wajib mengambil foto fisik stiker IMEI GPS baru!')
        return
      }
      if (!fotoPosition) {
        alert('Wajib mengambil foto titik penempatan GPS di kendaraan!')
        return
      }
    }

    let auditNote = ''
    if (
      (actType === 'Ganti GPS' || actType === 'Pasang GPS') &&
      latestCheck.checked &&
      latestCheck.imei === cleanImeiBaru
    ) {
      if (latestCheck.data) {
        const distStr =
          latestCheck.distanceMeters !== null
            ? formatGpsDistanceLabel(latestCheck.distanceMeters)
            : 'N/A'
        const stStr = latestCheck.data.is_offline ? 'OFFLINE' : 'ONLINE'
        const batStr = latestCheck.data.battery !== null ? `${latestCheck.data.battery}%` : 'N/A'
        auditNote = `[Cek McEasy: ${stStr} | Baterai ${batStr} | Jarak ${distStr}${latestCheck.passed ? ' (OK)' : ' (Override Warning)'}]`
      } else {
        auditNote = '[Cek McEasy: IMEI Tidak Ditemukan (Override Warning)]'
      }
    }

    const baseNote = catatanTeknis.trim()
    const finalCatatan = auditNote
      ? baseNote
        ? `${baseNote} | ${auditNote}`
        : auditNote
      : baseNote || '-'

    setSubmitting(true)
    try {
      let coords: { lat: number; lng: number } | null = null
      try {
        const pos = await getCurrentPosition()
        coords = { lat: pos.latitude, lng: pos.longitude }
      } catch {
        coords = null
      }

      const res = await submitGpsMaintenance({
        user,
        actType,
        dealerName: selectedDealer.dealer_name,
        dealerCabang: selectedDealer.cabang || '',
        noFasilitas: selectedVehicle.no_fasilitas,
        nopol: selectedVehicle.nopol,
        unitDesc: selectedVehicle.unit,
        imeiLama,
        imeiBaru: cleanImeiBaru,
        fotoOldDataUrl: actType === 'Pasang GPS' ? null : fotoOld,
        fotoNewImeiDataUrl: actType === 'Cabut GPS' ? null : fotoNewImei,
        fotoPositionDataUrl: actType === 'Cabut GPS' ? null : fotoPosition,
        catatanTeknis: finalCatatan,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        realtimeState: latestCheck,
        workLocations,
        orgUnits,
      })

      // Reset form & refresh cache
      setFotoOld(null)
      setFotoNewImei(null)
      setFotoPosition(null)
      setCatatanTeknis('')
      setSelectedNopol('')
      setVehicleQuery('')
      setImeiBaru('')
      setImeiQuery('')
      setCheckState(INITIAL_CHECK_STATE)
      setWarningConfirmed(false)

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['fac-master-bundle'] }),
        queryClient.invalidateQueries({ queryKey: ['gps-support-master'] }),
      ])

      setWaModalText(res.waText)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal menyimpan Maintenance GPS')
    } finally {
      setSubmitting(false)
    }
  }

  function handleCopyWa() {
    if (!waModalText) return
    navigator.clipboard?.writeText(waModalText).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const showOldSection = actType === 'Ganti GPS' || actType === 'Cabut GPS'
  const showNewSection = actType === 'Ganti GPS' || actType === 'Pasang GPS'

  return (
    <div className="space-y-3.5 max-w-2xl mx-auto">
      <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl flex items-start space-x-2 text-[11px] text-emerald-800">
        <Satellite className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
        <span>Modul teknis: Pergantian, pelepasan, atau pemasangan baru GPS pada unit mitra.</span>
      </div>

      {loadingMaster && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600 mx-auto mb-1.5" />
          Memuat data mitra, unit &amp; stok GPS...
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* Step 1 */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <span className="w-5 h-5 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-xs font-bold text-slate-800 uppercase">Aktivitas &amp; Mitra</h3>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
              Pilih Jenis Aktivitas <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { value: 'Ganti GPS', label: 'Ganti GPS' },
                  { value: 'Cabut GPS', label: 'Cabut GPS' },
                  { value: 'Pasang GPS', label: 'Pasang Baru' },
                ] as { value: GpsActivityType; label: string }[]
              ).map((opt) => {
                const active = actType === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleActivityChange(opt.value)}
                    className={`border rounded-xl p-2 text-center text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Searchable Mitra */}
          <div className="relative" ref={dealerRef}>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Pilih Mitra <span className="text-red-500">*</span>
            </label>
            <div className="relative flex items-center">
              <Search className="h-3.5 w-3.5 absolute left-3 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={dealerQuery}
                placeholder="Ketik untuk cari mitra / cabang..."
                autoComplete="off"
                onFocus={() => setDealerOpen(true)}
                onChange={(e) => {
                  setDealerQuery(e.target.value)
                  if (dealerId) {
                    setDealerId('')
                    setSelectedNopol('')
                    setVehicleQuery('')
                  }
                  setDealerOpen(true)
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition outline-none"
              />
              {dealerQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setDealerId('')
                    setDealerQuery('')
                    setSelectedNopol('')
                    setVehicleQuery('')
                    setDealerOpen(true)
                  }}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <ChevronDown className="h-3.5 w-3.5 absolute right-3 text-slate-400 pointer-events-none" />
              )}
            </div>

            {dealerOpen && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-slate-100">
                {filteredDealers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-400">
                    Tidak ada mitra dengan unit yang sesuai kriteria {actType}
                  </div>
                ) : (
                  filteredDealers.map((d) => {
                    const matchCnt = d.units.filter((u) =>
                      isVehicleEligibleForGpsActivity(u, actType),
                    ).length
                    const badgeCls = URGENCY_BADGE[d.priority_level] || URGENCY_BADGE.Normal
                    return (
                      <div
                        key={d.dealer_id}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          setDealerId(d.dealer_id)
                          setDealerQuery(`${d.dealer_name} (${d.cabang || '-'})`)
                          setSelectedNopol('')
                          setVehicleQuery('')
                          setDealerOpen(false)
                        }}
                        className="p-2.5 hover:bg-emerald-50 cursor-pointer flex items-center justify-between gap-2 text-xs transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-900 truncate">{d.dealer_name}</div>
                          <div className="text-[10px] text-slate-500 flex items-center space-x-1.5 mt-0.5">
                            <span>{d.cabang || '-'}</span>
                            <span>•</span>
                            <span className="font-semibold text-emerald-700">
                              {matchCnt} Unit Sesuai
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 uppercase ${badgeCls}`}
                        >
                          {d.priority_level}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            )}
          </div>

          {/* Searchable Kendaraan */}
          <div className="relative" ref={vehicleRef}>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Pilih Kendaraan Sesuai Aktivitas <span className="text-red-500">*</span>
            </label>
            <div className="relative flex items-center">
              <Car className="h-3.5 w-3.5 absolute left-3 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={vehicleQuery}
                disabled={!selectedDealer || eligibleVehicles.length === 0}
                placeholder={
                  !selectedDealer
                    ? '-- Pilih Mitra Terlebih Dahulu --'
                    : eligibleVehicles.length === 0
                      ? `Tidak ada unit yang memenuhi kriteria ${actType}`
                      : `Ketik nopol, no fasilitas, atau unit (${eligibleVehicles.length} unit)...`
                }
                autoComplete="off"
                onFocus={() => setVehicleOpen(true)}
                onChange={(e) => {
                  setVehicleQuery(e.target.value)
                  if (selectedNopol) setSelectedNopol('')
                  setVehicleOpen(true)
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
              {vehicleQuery && selectedDealer ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedNopol('')
                    setVehicleQuery('')
                    setVehicleOpen(true)
                  }}
                  className="absolute right-2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <ChevronDown className="h-3.5 w-3.5 absolute right-3 text-slate-400 pointer-events-none" />
              )}
            </div>

            {vehicleOpen && selectedDealer && eligibleVehicles.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-slate-100">
                {filteredVehicles.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-400">
                    Tidak ada kendaraan yang cocok
                  </div>
                ) : (
                  filteredVehicles.map((v) => {
                    const cSt = String(v.contract_status || 'LIVE').trim().toUpperCase()
                    const badgeCls = cSt.includes('LIVE')
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      : cSt.includes('EXPIRED')
                        ? 'bg-red-100 text-red-700 border-red-200'
                        : isUnitContractInProcess(v)
                          ? 'bg-blue-100 text-blue-700 border-blue-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                    const rawDigits = String(v.imei_gps || '').replace(/\D/g, '')
                    const displayImei = rawDigits.length >= 6 ? v.imei_gps : '-'
                    return (
                      <div
                        key={`${v.no_fasilitas}-${v.nopol}`}
                        onMouseDown={(e) => {
                          e.preventDefault()
                          setSelectedNopol(v.nopol)
                          setVehicleQuery(
                            `${v.nopol} | ${v.unit}${v.no_fasilitas ? ` (${v.no_fasilitas})` : ''}`,
                          )
                          setVehicleOpen(false)
                        }}
                        className="p-2.5 hover:bg-emerald-50 cursor-pointer flex items-center justify-between gap-2 text-xs transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-900 truncate">
                            <span className="text-emerald-700 font-mono mr-1">{v.nopol}</span>
                            <span>{v.unit}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 flex items-center space-x-1.5 mt-0.5">
                            {v.no_fasilitas && (
                              <>
                                <span>
                                  Fas:{' '}
                                  <strong className="font-mono text-slate-700">
                                    {v.no_fasilitas}
                                  </strong>
                                </span>
                                <span>•</span>
                              </>
                            )}
                            <span>
                              IMEI:{' '}
                              <strong
                                className={`font-mono ${
                                  displayImei !== '-' ? 'text-slate-700' : 'text-slate-400'
                                }`}
                              >
                                {displayImei}
                              </strong>
                            </span>
                          </div>
                        </div>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 uppercase ${badgeCls}`}
                        >
                          {cSt}
                        </span>
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {selectedDealer && (
              <p
                className={`text-[10px] font-semibold mt-1 ${
                  eligibleVehicles.length > 0 ? 'text-emerald-600' : 'text-red-500'
                }`}
              >
                {eligibleVehicles.length > 0
                  ? `Menampilkan ${eligibleVehicles.length} unit kendaraan yang sesuai kriteria ${actType}.`
                  : `Tidak ditemukan kendaraan mitra dengan kriteria ${actType}.`}
              </p>
            )}
          </div>
        </div>

        {/* Step 2: Verifikasi GPS Lama */}
        {showOldSection && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <span className="w-5 h-5 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">Verifikasi GPS Lama</h3>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                IMEI GPS Lama Terpasang
              </label>
              <input
                type="text"
                readOnly
                value={imeiLama}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2.5 text-xs font-bold font-mono text-slate-700"
              />
            </div>

            <GpsPhotoUploader
              label="Foto IMEI GPS yang Dicabut"
              promptText="Ambil Foto Fisik IMEI GPS yang Dicabut"
              readyText="Foto IMEI Dicabut Siap"
              accent="amber"
              value={fotoOld}
              onChange={setFotoOld}
            />
          </div>
        )}

        {/* Step 3: Pemasangan GPS Baru */}
        {showNewSection && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
              <span className="w-5 h-5 rounded-full bg-emerald-700 text-white text-[10px] font-bold flex items-center justify-center">
                3
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">
                Pemasangan GPS Baru (Stok Idle Cabang)
              </h3>
            </div>

            {/* Searchable IMEI Idle */}
            <div className="relative" ref={imeiRef}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Cari / Pilih IMEI GPS Idle <span className="text-red-500">*</span>
              </label>
              <div className="relative flex items-center">
                <Satellite className="h-3.5 w-3.5 absolute left-3 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={imeiQuery}
                  placeholder={
                    targetLocation
                      ? `Ketik nomor IMEI di ${targetLocation} (${branchIdleGps.length} unit)...`
                      : 'Ketik nomor IMEI atau cabang...'
                  }
                  autoComplete="off"
                  onFocus={() => setImeiOpen(true)}
                  onChange={(e) => {
                    setImeiQuery(e.target.value)
                    setImeiBaru(e.target.value.split(' ')[0] || '')
                    setCheckState(INITIAL_CHECK_STATE)
                    setWarningConfirmed(false)
                    setImeiOpen(true)
                  }}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-mono font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-emerald-700 focus:ring-1 focus:ring-emerald-700 transition outline-none"
                />
                {imeiQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setImeiBaru('')
                      setImeiQuery('')
                      setCheckState(INITIAL_CHECK_STATE)
                      setWarningConfirmed(false)
                      setImeiOpen(true)
                    }}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 absolute right-3 text-slate-400 pointer-events-none" />
                )}
              </div>

              {imeiOpen && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-slate-100">
                  {filteredIdleGps.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-400">
                      Tidak ada stok GPS idle yang tersedia di {targetLocation || 'lokasi ini'}
                    </div>
                  ) : (
                    filteredIdleGps.map((item) => {
                      const loc = item.posisi_stock || item.tipe || 'Stok Cabang'
                      return (
                        <div
                          key={item.imei}
                          onMouseDown={(e) => {
                            e.preventDefault()
                            setImeiBaru(item.imei)
                            setImeiQuery(`${item.imei} (${loc})`)
                            setCheckState(INITIAL_CHECK_STATE)
                            setWarningConfirmed(false)
                            setImeiOpen(false)
                          }}
                          className="p-2.5 hover:bg-emerald-50 cursor-pointer flex items-center justify-between gap-2 text-xs transition"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 font-mono text-xs">
                              {item.imei}
                            </div>
                            <div className="text-[10px] text-slate-500 flex items-center space-x-1 mt-0.5">
                              <MapPin className="h-2.5 w-2.5 text-emerald-600" />
                              <span>{loc}</span>
                            </div>
                          </div>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200 shrink-0 uppercase">
                            READY
                          </span>
                        </div>
                      )
                    })
                  )}
                </div>
              )}
            </div>

            {/* Cek Status GPS Real-Time (McEasy) */}
            <GpsRealtimeCheckBox
              imei={imeiBaru}
              checking={checkingMcEasy}
              state={checkState}
              warningConfirmed={warningConfirmed}
              onWarningConfirmedChange={setWarningConfirmed}
              onCheckNow={() => {
                void runRealtimeCheck()
              }}
            />

            <GpsPhotoUploader
              label="1. Foto Fisik IMEI GPS Baru"
              promptText="Foto Stiker IMEI GPS Baru"
              readyText="Foto IMEI Baru Siap"
              accent="emerald"
              value={fotoNewImei}
              onChange={setFotoNewImei}
            />

            <GpsPhotoUploader
              label="2. Foto Posisi Titik Pasang GPS di Mobil"
              promptText="Foto Titik & Jalur Kabel GPS Terpasang"
              readyText="Foto Posisi Pasang Siap"
              accent="emerald"
              value={fotoPosition}
              onChange={setFotoPosition}
            />
          </div>
        )}

        {/* Step 4 */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
              4
            </span>
            <h3 className="text-xs font-bold text-slate-800 uppercase">Catatan &amp; Uji Sinyal</h3>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Catatan Teknis Teknisi / Lapangan
            </label>
            <textarea
              rows={2}
              value={catatanTeknis}
              onChange={(e) => setCatatanTeknis(e.target.value)}
              placeholder="Kondisi jalur kelistrikan, posisi modul antena, kendala sinyal..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs focus:ring-2 focus:ring-emerald-700 outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold rounded-2xl text-sm shadow-md flex items-center justify-center space-x-2 transition cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>{submitting ? 'Menyimpan Maintenance GPS...' : 'Simpan Maintenance GPS'}</span>
        </button>
      </form>

      {/* Modal Rekap WhatsApp */}
      {waModalText && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]">
            <div className="p-4 bg-emerald-600 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Laporan Berhasil Dibuat!</h4>
                <p className="text-[11px] text-emerald-100">
                  Data tersimpan ke database &amp; siap disalin ke clipboard
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWaModalText(null)
                  navigate('/')
                }}
                className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 overflow-y-auto">
              <textarea
                readOnly
                rows={11}
                value={waModalText}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-mono text-slate-800"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleCopyWa}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    copied ? 'bg-emerald-700' : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  <span>{copied ? 'Teks Berhasil Disalin!' : 'Salin Laporan WA'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setWaModalText(null)
                    navigate('/')
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
