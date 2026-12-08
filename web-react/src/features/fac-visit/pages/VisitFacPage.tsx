import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Ban,
  Camera,
  Car,
  CheckCircle2,
  ClipboardList,
  Copy,
  Crosshair,
  Handshake,
  Loader2,
  MessageCircle,
  RotateCw,
  Send,
  Store,
  Trash2,
  Video,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { SearchableSelect, type SearchableOption } from '@/components/ui/SearchableSelect'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { OnboardingValidationSection } from '@/features/fac-visit/components/OnboardingValidationSection'
import { UnitCheckModal } from '@/features/fac-visit/components/UnitCheckModal'
import {
  calculateUnitUrgency,
  fetchFacMasterDealers,
  hasValidImei,
  isDealerNewMitra,
  isUnitNearJTO,
} from '@/features/fac-visit/services/facMasterService'
import { submitFacVisit } from '@/features/fac-visit/services/facVisitSubmitService'
import type {
  OnboardingValidationState,
  StockMediaItem,
  UnitCheckFormState,
} from '@/features/fac-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'
import { supabase } from '@/lib/supabase'

const LOKASI_PRESETS = ['Showroom', 'Rumah Owner', 'Kantor Mitra', 'Bengkel / Salon', 'Lokasi Lain']
const BERTEMU_PRESETS = [
  'Owner',
  'Istri / Suami Owner',
  'Karyawan / Sales Showroom',
  'Admin / Finance Mitra',
  'Tidak Bertemu (Showroom Tutup)',
  'Tidak Bertemu (Owner Tidak Di Tempat)',
]

const EMPTY_ONB: OnboardingValidationState = {
  visitRumah: false,
  visitShowroom: false,
  prevRumahValidated: false,
  prevShowroomValidated: false,
  domisiliStatus: '',
  domisiliLat: null,
  domisiliLng: null,
  domisiliPhotoDataUrl: null,
  domisiliNote: '',
  showroomStatus: '',
  showroomLat: null,
  showroomLng: null,
  showroomNote: '',
}

export function VisitFacPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const prefillDealerId = searchParams.get('dealer_id') || ''

  const { data = { dealers: [], coverAreas: [] } } = useQuery({
    queryKey: ['fac-priority-dealers', user?.nip],
    queryFn: () => fetchFacMasterDealers(user!),
    enabled: Boolean(user),
  })

  const [dealerId, setDealerId] = useState('')
  const [lokasi, setLokasi] = useState('')
  const [bertemu, setBertemu] = useState('')
  const [noShowroomInfo, setNoShowroomInfo] = useState(false)
  const [stock, setStock] = useState('')
  const [sales, setSales] = useState('')
  const [issueDigi, setIssueDigi] = useState('')
  const [issueInternal, setIssueInternal] = useState('')
  const [issueKomp, setIssueKomp] = useState('')
  const [catatanVisit, setCatatanVisit] = useState('')

  // Unit checklist
  const [unitsState, setUnitsState] = useState<UnitCheckFormState[]>([])
  const [editingUnitIdx, setEditingUnitIdx] = useState<number | null>(null)

  // Validasi Onboarding
  const [onboarding, setOnboarding] = useState<OnboardingValidationState>(EMPTY_ONB)

  // Bukti Lapangan: GPS, Selfie, Stock Media
  const [geo, setGeo] = useState<{ lat: number | null; lng: number | null; status: string }>({
    lat: null,
    lng: null,
    status: 'Mencari titik koordinat GPS...',
  })
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null)
  const [capturingSelfie, setCapturingSelfie] = useState(false)
  const [stockMedia, setStockMedia] = useState<StockMediaItem[]>([])
  const videoInputRef = useRef<HTMLInputElement>(null)

  // Submit & WA modal
  const [submittingMsg, setSubmittingMsg] = useState<string | null>(null)
  const [waResult, setWaResult] = useState<{ visitId: string; waText: string } | null>(null)

  const selectedDealer = useMemo(
    () => data.dealers.find((d) => d.dealer_id === dealerId) ?? null,
    [data.dealers, dealerId],
  )
  const isNewMitra = useMemo(() => isDealerNewMitra(selectedDealer), [selectedDealer])

  const fetchGps = useCallback(async () => {
    setLoadingGeo(true)
    setGeo((prev) => ({ ...prev, status: 'Mencari titik koordinat GPS...' }))
    try {
      const pos = await getCurrentPosition()
      setGeo({
        lat: pos.latitude,
        lng: pos.longitude,
        status: `${pos.latitude.toFixed(6)}, ${pos.longitude.toFixed(6)}`,
      })
    } catch (err) {
      setGeo({
        lat: null,
        lng: null,
        status: err instanceof Error ? err.message : 'Gagal mengakses GPS',
      })
    } finally {
      setLoadingGeo(false)
    }
  }, [])

  useEffect(() => {
    void fetchGps()
  }, [fetchGps])

  // Prefill dealer dari query ?dealer_id=...
  useEffect(() => {
    if (prefillDealerId && data.dealers.length > 0 && !dealerId) {
      const exists = data.dealers.find((d) => d.dealer_id === prefillDealerId)
      if (exists) setDealerId(exists.dealer_id)
    }
  }, [prefillDealerId, data.dealers, dealerId])

  // Bangun ulang checklist unit & cek riwayat onboarding saat mitra berubah
  useEffect(() => {
    if (!selectedDealer) {
      setUnitsState([])
      setOnboarding(EMPTY_ONB)
      return
    }

    const activeUnits = selectedDealer.units.filter((u) => {
      const st = String(u.contract_status || '').trim().toUpperCase()
      const isExpiredGps = st.includes('EXPIRED') && hasValidImei(u.imei_gps)
      return st.includes('LIVE') || isExpiredGps
    })

    setUnitsState(
      activeUnits.map((u) => {
        const st = String(u.contract_status || '').trim().toUpperCase()
        const isExpiredGps = st.includes('EXPIRED') && hasValidImei(u.imei_gps)
        const isOvd = Number(u.overdue_days || 0) > 0
        const isH3 = !isOvd && isUnitNearJTO(u)
        return {
          ...u,
          is_ovd: isOvd,
          is_h3_jto: isH3,
          is_expired_gps: isExpiredGps,
          is_checked: false,
          terlihat: 'Ya',
          foto_unit_data_url: null,
          indikasi: '',
          gps_match: 'Ya',
          info_unit: [],
          komitmen: 'Tidak Ada',
          tgl_komitmen: '',
          ovd_plan: '',
        }
      }),
    )

    setOnboarding(EMPTY_ONB)
    if (isDealerNewMitra(selectedDealer)) {
      void supabase
        .from('tr_laporan_visit')
        .select('onb_visit_rumah, onb_visit_showroom')
        .ilike('dealer_name', selectedDealer.dealer_name)
        .limit(50)
        .then(({ data: prevVisits }) => {
          if (Array.isArray(prevVisits) && prevVisits.length > 0) {
            setOnboarding((prev) => ({
              ...prev,
              prevRumahValidated: prevVisits.some((v) => v.onb_visit_rumah === true),
              prevShowroomValidated: prevVisits.some((v) => v.onb_visit_showroom === true),
            }))
          }
        })
    }
  }, [selectedDealer])

  const dealerOptions = useMemo<SearchableOption[]>(
    () =>
      data.dealers.map((d) => ({
        value: d.dealer_id,
        label: d.dealer_name,
        sublabel: `${d.cabang}${d.area_cover ? ` • Area: ${d.area_cover}` : ''}${d.score > 0 ? ` • ${d.level}` : ''}`,
        searchText: `${d.dealer_name} ${d.cabang} ${d.area_cover} ${d.level}`,
      })),
    [data.dealers],
  )

  // Dynamic Concern Prioritas Box (Segmen B)
  const concernItems = useMemo(() => {
    if (!selectedDealer) return []
    const list: string[] = []
    if (selectedDealer.dealer_concern) {
      list.push(
        `📌 Instruksi Khusus Supervisor (${selectedDealer.dealer_concern.urgency}): "${selectedDealer.dealer_concern.note}"`,
      )
    }
    for (const u of selectedDealer.units) {
      if (u.unit_concern) {
        list.push(
          `🚗 Concern Unit ${u.nopol} (${u.unit_concern.urgency}): "${u.unit_concern.note}"`,
        )
      } else {
        const ev = calculateUnitUrgency(u)
        if (ev.score >= 1) {
          list.push(`⚠️ Pemicu Prioritas Unit ${u.nopol} (${ev.level}): ${ev.reason}`)
        }
      }
    }
    if (selectedDealer.mitraScore >= 1 && !selectedDealer.dealer_concern) {
      list.push(
        `⚠️ Pemicu Sistem Mitra (${selectedDealer.mitraLevel}): ${selectedDealer.mitraReason}`,
      )
    } else if (isNewMitra && !list.some((c) => c.toLowerCase().includes('new mitra'))) {
      list.push('🆕 Pemicu Sistem Mitra (Moderat): New Mitra (Belum Ada Visit)')
    }
    return list
  }, [selectedDealer, isNewMitra])

  async function handleTakeSelfie() {
    setCapturingSelfie(true)
    try {
      const res = await capturePhoto({ facingMode: 'user' })
      if (res?.previewUrl) setSelfieDataUrl(res.previewUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuka kamera selfie')
    } finally {
      setCapturingSelfie(false)
    }
  }

  async function handleAddStockPhoto() {
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) {
        setStockMedia((prev) => [
          ...prev,
          {
            id: `img-${Date.now()}-${Math.random()}`,
            type: 'image',
            file: res.file,
            previewUrl: res.previewUrl,
          },
        ])
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengambil foto stock')
    }
  }

  function handleVideoSelected(files: FileList | null) {
    if (!files || files.length === 0) return
    const items: StockMediaItem[] = []
    for (const f of Array.from(files)) {
      items.push({
        id: `vid-${Date.now()}-${Math.random()}`,
        type: 'video',
        file: f,
        previewUrl: URL.createObjectURL(f),
      })
    }
    setStockMedia((prev) => [...prev, ...items])
    if (videoInputRef.current) videoInputRef.current.value = ''
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submittingMsg) return

    if (!geo.lat || !geo.lng) {
      alert(
        'GPS Wajib Aktif! Koordinat lokasi kunjungan belum didapatkan. Klik tombol Refresh pada bagian Geotagging.',
      )
      void fetchGps()
      return
    }
    if (!selectedDealer) {
      alert('Silakan pilih Mitra Partner terlebih dahulu!')
      return
    }
    if (!lokasi.trim()) {
      alert('Silakan pilih atau ketik Lokasi Kunjungan terlebih dahulu!')
      return
    }
    if (!bertemu.trim()) {
      alert('Silakan pilih atau ketik pihak yang Anda temui saat kunjungan!')
      return
    }

    // Validasi checklist unit
    if (unitsState.length > 0) {
      const unchecked = unitsState.filter((u) => !u.is_checked)
      if (unchecked.length > 0) {
        alert(
          `Peringatan: Terdapat ${unchecked.length} unit fasilitas aktif yang belum diperiksa checklist & fotonya.`,
        )
        return
      }
      const missingPhoto = unitsState.find((u) => u.terlihat === 'Ya' && !u.foto_unit_data_url)
      if (missingPhoto) {
        alert(`Foto fisik untuk unit ${missingPhoto.nopol} belum diambil.`)
        return
      }
    }

    // Validasi Onboarding jika New Mitra
    if (isNewMitra) {
      if (!onboarding.visitRumah && !onboarding.visitShowroom) {
        alert(
          'Pada segmen Validasi Onboarding (New Mitra), centang minimal salah satu: Visit Lokasi Rumah atau Visit Lokasi Showroom!',
        )
        return
      }
      if (onboarding.visitRumah) {
        if (!onboarding.domisiliStatus) {
          alert('Mohon pilih Status Kepemilikan Domisili!')
          return
        }
        if (!onboarding.domisiliLat || !onboarding.domisiliLng) {
          alert('Mohon klik Tag Lokasi pada Tagging Geolokasi Domisili!')
          return
        }
        if (!onboarding.domisiliPhotoDataUrl) {
          alert('Mohon ambil Foto Domisili terlebih dahulu!')
          return
        }
      }
      if (onboarding.visitShowroom) {
        if (!onboarding.showroomStatus) {
          alert('Mohon pilih Status Kepemilikan Showroom!')
          return
        }
        if (!onboarding.showroomLat || !onboarding.showroomLng) {
          alert('Mohon klik Tag Lokasi pada Tagging Geolokasi Showroom!')
          return
        }
      }
    }

    if (!noShowroomInfo && (stock.trim() === '' || sales.trim() === '')) {
      alert(
        'Mohon isi Jumlah Stock & Penjualan Bulan Ini (atau centang "Tidak Ada Informasi").',
      )
      return
    }

    if (!selfieDataUrl) {
      alert('Wajib mengambil Selfie Kunjungan melalui kamera!')
      return
    }

    try {
      setSubmittingMsg('Menyiapkan pengiriman laporan...')
      const res = await submitFacVisit({
        currentUser: user!,
        dealerId: selectedDealer.dealer_id,
        dealerName: selectedDealer.dealer_name,
        lokasi: lokasi.trim(),
        bertemu: bertemu.trim(),
        isNoShowroomInfo: noShowroomInfo,
        stock,
        sales,
        issueDigi,
        issueInternal,
        issueKomp,
        catatanVisit,
        lat: geo.lat,
        lng: geo.lng,
        showroomPhotoDataUrl: selfieDataUrl,
        isNewMitra,
        onboarding: isNewMitra ? onboarding : null,
        stockMediaList: stockMedia,
        unitCheckList: unitsState,
        onProgress: setSubmittingMsg,
      })

      await queryClient.invalidateQueries({ queryKey: ['fac-priority-dealers'] })
      setWaResult(res)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengirim laporan kunjungan')
    } finally {
      setSubmittingMsg(null)
    }
  }

  return (
    <div className="max-w-2xl mx-auto w-full space-y-3.5 pb-6">
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Segmen 1: Identitas Kunjungan & Pertemuan */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex items-center space-x-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                <Handshake className="h-3 w-3" />
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">
                Form Visit FAC - Identitas Kunjungan &amp; Pertemuan
              </h3>
            </div>
            {selectedDealer?.area_cover && (
              <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200 shrink-0">
                Area: {selectedDealer.area_cover}
              </span>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Pilih Mitra <span className="text-red-500">*</span>
            </label>
            <SearchableSelect
              options={dealerOptions}
              value={dealerId}
              onChange={setDealerId}
              placeholder="Ketik untuk cari mitra / cabang..."
              searchPlaceholder="Cari nama mitra atau cabang..."
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Lokasi Kunjungan <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              list="fac-lokasi-list"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              placeholder="Pilih atau ketik lokasi (Showroom, Rumah Owner, dll)..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-slate-800 outline-none"
            />
            <datalist id="fac-lokasi-list">
              {LOKASI_PRESETS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {LOKASI_PRESETS.slice(0, 4).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setLokasi(p)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    lokasi === p
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Bertemu Siapa <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              list="fac-bertemu-list"
              value={bertemu}
              onChange={(e) => setBertemu(e.target.value)}
              placeholder="Pilih atau ketik siapa yang ditemui (Owner, Pekerja, dll)..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-slate-800 outline-none"
            />
            <datalist id="fac-bertemu-list">
              {BERTEMU_PRESETS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
            <div className="flex flex-wrap gap-1 mt-1.5">
              {BERTEMU_PRESETS.slice(0, 4).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setBertemu(p)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                    bertemu === p
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Segmen B: Dynamic Concern Prioritas Box */}
        {concernItems.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 p-4 rounded-2xl shadow-xs space-y-2.5">
            <div className="flex items-center space-x-2 border-b border-amber-200/60 pb-2">
              <span className="w-5 h-5 rounded-full bg-amber-600 text-white flex items-center justify-center">
                <AlertTriangle className="h-3 w-3" />
              </span>
              <h3 className="text-xs font-bold text-amber-950 uppercase">
                Instruksi &amp; Pemicu Prioritas
              </h3>
            </div>
            <div className="text-xs text-amber-950 bg-white/90 p-3 rounded-xl border border-amber-200 font-medium leading-relaxed space-y-1.5">
              {concernItems.map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
          </div>
        )}

        {/* Segmen C: Validasi Onboarding (khusus New Mitra) */}
        {isNewMitra && (
          <OnboardingValidationSection value={onboarding} onChange={setOnboarding} />
        )}

        {/* Segmen D: KONDISI SHOWROOM */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div className="flex items-center space-x-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                <Store className="h-3 w-3" />
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">KONDISI SHOWROOM</h3>
            </div>
            <label className="flex items-center space-x-1.5 cursor-pointer select-none bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={noShowroomInfo}
                onChange={(e) => setNoShowroomInfo(e.target.checked)}
                className="w-3.5 h-3.5 rounded accent-slate-900"
              />
              <span className="text-[10px] font-bold text-slate-700">Tidak Ada Informasi</span>
            </label>
          </div>

          {noShowroomInfo ? (
            <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 font-medium flex items-center justify-center gap-1.5">
              <Ban className="h-3.5 w-3.5 text-slate-400" />
              <span>Data kondisi showroom dilewati (tidak ada informasi).</span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Jumlah Stock <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Penjualan Bulan Ini <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sales}
                    onChange={(e) => setSales(e.target.value)}
                    placeholder="0"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Issue Terkait Digiasha{' '}
                  <span className="text-[10px] font-normal text-slate-400">(Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={issueDigi}
                  onChange={(e) => setIssueDigi(e.target.value)}
                  placeholder="Masukan layanan, admin, GPS, dll."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Issue Internal Mitra{' '}
                  <span className="text-[10px] font-normal text-slate-400">(Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={issueInternal}
                  onChange={(e) => setIssueInternal(e.target.value)}
                  placeholder="Kendala cashflow, sengketa, dll."
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Issue Kompetitor{' '}
                  <span className="text-[10px] font-normal text-slate-400">(Opsional)</span>
                </label>
                <textarea
                  rows={2}
                  value={issueKomp}
                  onChange={(e) => setIssueKomp(e.target.value)}
                  placeholder="Program leasing / fintech lain"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Segmen E: FASILITAS AKTIF */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div className="flex items-center space-x-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                <Car className="h-3 w-3" />
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">FASILITAS AKTIF</h3>
            </div>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {unitsState.length} Unit Aktif
            </span>
          </div>

          {unitsState.length === 0 ? (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
              {selectedDealer
                ? 'Mitra ini tidak memiliki fasilitas unit aktif.'
                : 'Pilih mitra terlebih dahulu untuk memuat data fasilitas aktif.'}
            </div>
          ) : (
            <div className="space-y-2">
              {unitsState.map((u, idx) => (
                <button
                  key={u.no_fasilitas || u.nopol}
                  type="button"
                  onClick={() => setEditingUnitIdx(idx)}
                  className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 transition cursor-pointer ${
                    u.is_checked
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-xs text-slate-900">{u.nopol}</span>
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                          u.is_ovd
                            ? 'bg-red-100 text-red-700'
                            : u.is_h3_jto
                              ? 'bg-amber-100 text-amber-800'
                              : u.is_expired_gps
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {u.is_ovd
                          ? 'OVERDUE'
                          : u.is_h3_jto
                            ? 'H-3 JTO'
                            : u.is_expired_gps
                              ? 'EXPIRED • GPS'
                              : 'LANCAR'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">
                      {u.unit} • {u.no_fasilitas}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                      u.is_checked
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-900 text-white'
                    }`}
                  >
                    {u.is_checked ? '✓ Sudah Cek' : 'Periksa'}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Segmen F: BUKTI LAPANGAN */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3.5">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
              <Camera className="h-3 w-3" />
            </span>
            <h3 className="text-xs font-bold text-slate-800 uppercase">Bukti Lapangan</h3>
          </div>

          {/* Geotagging */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">
                  Geotagging <span className="text-red-500">*</span>
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold border ${
                    geo.lat
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}
                >
                  {loadingGeo ? 'Mencari...' : geo.lat ? 'Terkunci' : 'Belum Dapat'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 block truncate mt-0.5 font-mono">
                {geo.status}
              </span>
            </div>
            <button
              type="button"
              disabled={loadingGeo}
              onClick={() => void fetchGps()}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shrink-0 flex items-center gap-1 cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          {/* Selfie Kunjungan */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Selfie Kunjungan <span className="text-red-500">* (Kamera)</span>
            </label>
            {!selfieDataUrl ? (
              <button
                type="button"
                disabled={capturingSelfie}
                onClick={handleTakeSelfie}
                className="w-full border-2 border-dashed border-slate-300 rounded-2xl p-4 text-center hover:bg-slate-50 transition cursor-pointer"
              >
                <Camera className="h-6 w-6 text-slate-400 mx-auto mb-1" />
                <p className="text-xs text-slate-700 font-semibold">
                  {capturingSelfie
                    ? 'Membuka Kamera...'
                    : 'Buka Kamera & Ambil Selfie Kunjungan'}
                </p>
              </button>
            ) : (
              <div className="space-y-2">
                <img
                  src={selfieDataUrl}
                  alt="Selfie Kunjungan"
                  className="w-full h-48 object-cover rounded-2xl border border-slate-300"
                />
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Selfie Kunjungan Siap
                  </span>
                  <button
                    type="button"
                    onClick={handleTakeSelfie}
                    className="text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg border border-red-200 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="h-3 w-3" /> Ambil Ulang
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Multi-Upload Foto / Video Stock Unit */}
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Foto / Video Stock Unit{' '}
                  <span className="text-teal-700 font-bold">(Multi-Upload)</span>
                </label>
                <p className="text-[10px] text-slate-400">
                  Dapat mengambil dan mengunggah lebih dari 1 foto/video.
                </p>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                {stockMedia.length} File
              </span>
            </div>

            <div className="border-2 border-dashed border-slate-300 rounded-2xl p-3.5 bg-slate-50/60 space-y-2.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleAddStockPhoto}
                  className="flex flex-col items-center justify-center py-3 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white text-slate-800 transition shadow-2xs cursor-pointer"
                >
                  <Camera className="h-5 w-5 text-slate-600 mb-1" />
                  <span className="text-xs font-bold">Kamera Foto</span>
                  <span className="text-[9px] opacity-70">Ambil Foto Stock</span>
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="flex flex-col items-center justify-center py-3 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-900 hover:text-white text-slate-800 transition shadow-2xs cursor-pointer"
                >
                  <Video className="h-5 w-5 text-rose-600 mb-1" />
                  <span className="text-xs font-bold">Kamera Video</span>
                  <span className="text-[9px] opacity-70">Rekam Video Stock</span>
                </button>
              </div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                capture="environment"
                multiple
                className="hidden"
                onChange={(e) => handleVideoSelected(e.target.files)}
              />

              {stockMedia.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                  {stockMedia.map((m) => (
                    <div
                      key={m.id}
                      className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900 aspect-square"
                    >
                      {m.type === 'video' ? (
                        <video
                          src={m.previewUrl}
                          className="w-full h-full object-cover"
                          controls
                        />
                      ) : (
                        <img
                          src={m.previewUrl}
                          alt="Media Stock"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setStockMedia((prev) => prev.filter((item) => item.id !== m.id))
                        }
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Segmen G: CATATAN TAMBAHAN VISIT */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
              <ClipboardList className="h-3 w-3" />
            </span>
            <h3 className="text-xs font-bold text-slate-800 uppercase">Catatan Tambahan Visit</h3>
          </div>
          <textarea
            rows={3}
            value={catatanVisit}
            onChange={(e) => setCatatanVisit(e.target.value)}
            placeholder="Tuliskan poin penting lainnya..."
            className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs"
          />
        </div>

        <button
          type="submit"
          disabled={Boolean(submittingMsg)}
          className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-2xl text-sm shadow-md flex items-center justify-center space-x-2 transition cursor-pointer"
        >
          {submittingMsg ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>{submittingMsg || 'Kirim Laporan Visit'}</span>
        </button>
      </form>

      {/* Modal Pemeriksaan Fisik Unit */}
      {editingUnitIdx !== null && unitsState[editingUnitIdx] && (
        <UnitCheckModal
          unit={unitsState[editingUnitIdx]}
          onClose={() => setEditingUnitIdx(null)}
          onSave={(updated) => {
            setUnitsState((prev) =>
              prev.map((item, idx) => (idx === editingUnitIdx ? updated : item)),
            )
            setEditingUnitIdx(null)
          }}
        />
      )}

      {/* Modal Sukses & Rekap WhatsApp */}
      {waResult && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden text-xs">
            <div className="p-4 bg-emerald-600 text-white flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 shrink-0" />
              <div>
                <h4 className="font-bold text-sm">Laporan Visit Berhasil Disimpan!</h4>
                <p className="text-[10px] text-emerald-100 font-mono">ID: {waResult.visitId}</p>
              </div>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-slate-600">
                Salin atau bagikan rekap laporan kunjungan berikut ke grup WhatsApp:
              </p>
              <pre className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] whitespace-pre-wrap max-h-56 overflow-y-auto font-sans text-slate-800">
                {waResult.waText}
              </pre>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(waResult.waText)
                    alert('Teks rekap WA berhasil disalin!')
                  }}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Salin Teks
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(waResult.waText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Buka WhatsApp
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  setWaResult(null)
                  navigate('/priority')
                }}
                className="w-full py-2.5 bg-slate-900 text-white font-bold rounded-xl cursor-pointer"
              >
                Kembali ke Daftar Priority FAC
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
