import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Ban,
  Bell,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Crosshair,
  Handshake,
  Loader2,
  PieChart,
  Plus,
  RotateCw,
  Search,
  Send,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { MdOnboardingSegments } from '@/features/md-visit/components/MdOnboardingSegments'
import { MdUnitStatusModal } from '@/features/md-visit/components/MdUnitStatusModal'
import {
  fetchExistingOnboardingList,
  fetchMdMasterBundle,
} from '@/features/md-visit/services/mdMasterService'
import { submitVisitMd } from '@/features/md-visit/services/mdVisitSubmitService'
import {
  MD_BERTEMU_OPTIONS,
  MD_POTENSI_SALES_OPTIONS,
  type MdContractStatusEntry,
  type MdJenisAktivitas,
  type MdJenisCalonMitra,
} from '@/features/md-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'

const URGENCY_BADGE: Record<string, string> = {
  'Sangat Penting': 'bg-red-100 text-red-700 border-red-200',
  Penting: 'bg-orange-100 text-orange-700 border-orange-200',
  Moderat: 'bg-amber-100 text-amber-700 border-amber-200',
  Normal: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function VisitMdPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()

  const { data: bundle, isLoading: loadingMaster } = useQuery({
    queryKey: ['md-master-bundle', user?.nip, user?.role_id],
    queryFn: () => fetchMdMasterBundle(user!),
    enabled: Boolean(user),
  })

  const mdCoverAreas = bundle?.mdCoverAreas ?? []
  const dealers = bundle?.dealers ?? []

  const { data: existingOnbList = [] } = useQuery({
    queryKey: ['md-existing-onb-list', user?.nip, mdCoverAreas.map((a) => a.id_area).join(',')],
    queryFn: () => fetchExistingOnboardingList(user!, mdCoverAreas),
    enabled: Boolean(user) && Boolean(bundle),
  })

  // Segmen 1
  const [jenisAktivitas, setJenisAktivitas] = useState<MdJenisAktivitas>('Maintain')
  const [dealerId, setDealerId] = useState('')
  const [dealerQuery, setDealerQuery] = useState('')
  const [dealerOpen, setDealerOpen] = useState(false)

  const [jenisCalonMitra, setJenisCalonMitra] = useState<MdJenisCalonMitra>('New')
  const [existingOnbId, setExistingOnbId] = useState('')
  const [existingOnbQuery, setExistingOnbQuery] = useState('')
  const [existingOnbOpen, setExistingOnbOpen] = useState(false)

  const [bertemuDengan, setBertemuDengan] = useState<string>('Owner')

  // Segmen 2 & 3 (Onboarding)
  const [namaCalon, setNamaCalon] = useState('')
  const [penanggungJawab, setPenanggungJawab] = useState('')
  const [usahaGeo, setUsahaGeo] = useState<{ lat: number | null; lng: number | null }>({
    lat: null,
    lng: null,
  })
  const [usahaPhoto, setUsahaPhoto] = useState<{ dataUrl: string | null; source: string }>({
    dataUrl: null,
    source: '',
  })
  const [tujuanList, setTujuanList] = useState<string[]>(['Penawaran'])
  const [statusProses, setStatusProses] = useState('')
  const [kendala, setKendala] = useState('')
  const [planNext, setPlanNext] = useState('')

  // Segmen 4 (Maintain Kondisi Mitra)
  const [seg4NoInfo, setSeg4NoInfo] = useState(false)
  const [stockKunjungan, setStockKunjungan] = useState('')
  const [stockIdle, setStockIdle] = useState('')
  const [salesCash, setSalesCash] = useState('')
  const [salesCredit, setSalesCredit] = useState('')
  const [sfKompetitor, setSfKompetitor] = useState('')
  const [unitBaruTags, setUnitBaruTags] = useState<string[]>([])
  const [unitBaruInput, setUnitBaruInput] = useState('')
  const [potensiSalesList, setPotensiSalesList] = useState<string[]>([])
  const [potensiLainnya, setPotensiLainnya] = useState('')

  // Segmen 5 (Kontrak Aktif)
  const [seg5NoInfo, setSeg5NoInfo] = useState(false)
  const [contractsState, setContractsState] = useState<MdContractStatusEntry[]>([])
  const [editingContractIdx, setEditingContractIdx] = useState<number | null>(null)

  // Segmen 6 (Bukti Lapangan)
  const [visitGeo, setVisitGeo] = useState<{
    lat: number | null
    lng: number | null
    status: string
  }>({ lat: null, lng: null, status: 'Mencari titik koordinat GPS lokasi visit...' })
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null)
  const [capturingSelfie, setCapturingSelfie] = useState(false)

  // Submit & WA Modal
  const [submitting, setSubmitting] = useState(false)
  const [waModalText, setWaModalText] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const dealerRef = useRef<HTMLDivElement>(null)
  const onbRef = useRef<HTMLDivElement>(null)
  const preselectedRef = useRef(false)

  // Click-outside dropdowns
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dealerRef.current && !dealerRef.current.contains(e.target as Node)) setDealerOpen(false)
      if (onbRef.current && !onbRef.current.contains(e.target as Node)) setExistingOnbOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // Pre-select dealer from ?dealerId=
  useEffect(() => {
    const paramId = searchParams.get('dealerId')
    if (!paramId || preselectedRef.current || dealers.length === 0) return
    const match = dealers.find((d) => d.dealer_id === paramId)
    if (match) {
      preselectedRef.current = true
      setJenisAktivitas('Maintain')
      setDealerId(match.dealer_id)
      setDealerQuery(`${match.dealer_name} (${match.cabang || '-'})`)
    }
  }, [searchParams, dealers])

  const selectedDealer = useMemo(
    () => dealers.find((d) => d.dealer_id === dealerId) ?? null,
    [dealers, dealerId],
  )

  // Populate active contracts when dealer changes
  useEffect(() => {
    if (!selectedDealer) {
      setContractsState([])
      return
    }
    const active = selectedDealer.units.filter((u) => {
      const st = String(u.contract_status || '').toUpperCase()
      return st.includes('LIVE') || st.includes('EXTEND')
    })
    setContractsState(
      active.map((u) => ({
        no_fasilitas: u.no_fasilitas,
        nopol: u.nopol,
        unit: u.unit,
        contract_status: u.contract_status,
        statuses: [],
      })),
    )
  }, [selectedDealer])

  const refreshVisitGeo = useCallback(async () => {
    setLoadingGeo(true)
    setVisitGeo((prev) => ({ ...prev, status: 'Mencari titik koordinat GPS lokasi visit...' }))
    try {
      const pos = await getCurrentPosition()
      setVisitGeo({
        lat: pos.latitude,
        lng: pos.longitude,
        status: `${pos.latitude.toFixed(6)}, ${pos.longitude.toFixed(6)}`,
      })
    } catch (err) {
      setVisitGeo({
        lat: null,
        lng: null,
        status: err instanceof Error ? err.message : 'Gagal mengakses GPS',
      })
    } finally {
      setLoadingGeo(false)
    }
  }, [])

  useEffect(() => {
    void refreshVisitGeo()
  }, [refreshVisitGeo])

  const filteredDealers = useMemo(() => {
    const q = dealerQuery.trim().toLowerCase()
    const exactMatch = dealers.some(
      (d) => `${d.dealer_name} (${d.cabang || '-'})`.toLowerCase() === q,
    )
    if (!q || exactMatch) return dealers
    return dealers.filter(
      (d) =>
        d.dealer_name.toLowerCase().includes(q) ||
        d.cabang.toLowerCase().includes(q) ||
        d.area_cover.toLowerCase().includes(q),
    )
  }, [dealers, dealerQuery])

  const filteredExistingOnb = useMemo(() => {
    const q = existingOnbQuery.trim().toLowerCase()
    if (!q) return existingOnbList
    return existingOnbList.filter(
      (item) =>
        item.namaUsaha.toLowerCase().includes(q) ||
        item.namaPemohon.toLowerCase().includes(q) ||
        item.cabang.toLowerCase().includes(q),
    )
  }, [existingOnbList, existingOnbQuery])

  const selectedExistingOnb = useMemo(
    () => existingOnbList.find((i) => i.id === existingOnbId) ?? null,
    [existingOnbList, existingOnbId],
  )

  function commitUnitBaruTag(raw?: string) {
    const text = (raw ?? unitBaruInput).trim()
    if (!text) return
    const parts = text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (parts.length > 0) {
      setUnitBaruTags((prev) => {
        const next = [...prev]
        parts.forEach((p) => {
          if (!next.includes(p)) next.push(p)
        })
        return next
      })
    }
    setUnitBaruInput('')
  }

  function handleUnitBaruKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      commitUnitBaruTag()
    } else if (e.key === 'Backspace' && !unitBaruInput && unitBaruTags.length > 0) {
      setUnitBaruTags((prev) => prev.slice(0, -1))
    }
  }

  function togglePotensi(val: string) {
    setPotensiSalesList((prev) =>
      prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val],
    )
  }

  function toggleTujuan(val: string) {
    setTujuanList((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]))
  }

  async function handleTakeSelfie() {
    setCapturingSelfie(true)
    try {
      const res = await capturePhoto({ facingMode: 'user' })
      if (res?.previewUrl) setSelfieDataUrl(res.previewUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal membuka kamera')
    } finally {
      setCapturingSelfie(false)
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user || submitting) return

    const finalTags = [...unitBaruTags]
    if (unitBaruInput.trim()) {
      unitBaruInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((p) => {
          if (!finalTags.includes(p)) finalTags.push(p)
        })
    }

    if (!visitGeo.lat || !visitGeo.lng) {
      alert(
        "Geotag Lokasi Visit wajib aktif! Silakan klik tombol 'Refresh' pada Bukti Kunjungan Lapangan.",
      )
      void refreshVisitGeo()
      return
    }
    if (!selfieDataUrl) {
      alert('Wajib mengambil Selfie Bukti Kunjungan melalui kamera langsung!')
      return
    }

    if (jenisAktivitas === 'Maintain') {
      if (!selectedDealer) {
        alert('Silakan pilih Nama Mitra terlebih dahulu!')
        return
      }
      if (!seg4NoInfo) {
        if (
          stockKunjungan.trim() === '' ||
          stockIdle.trim() === '' ||
          salesCash.trim() === '' ||
          salesCredit.trim() === ''
        ) {
          alert(
            "Mohon lengkapi Jumlah Stock & Penjualan di Segmen Kondisi Mitra (atau aktifkan tombol 'Tidak Ada Info' jika informasi tidak didapatkan).",
          )
          return
        }
        if (potensiSalesList.length === 0) {
          alert('Mohon centang minimal 1 pilihan pada Potensi Sales!')
          return
        }
        if (potensiSalesList.includes('Lainnya') && !potensiLainnya.trim()) {
          alert('Mohon tuliskan penjabaran Potensi Sales Lainnya!')
          return
        }
      }
    } else {
      if (jenisCalonMitra === 'New') {
        if (!namaCalon.trim()) {
          alert('Mohon isi Nama Calon Mitra pada Segmen 2!')
          return
        }
        if (!penanggungJawab.trim()) {
          alert('Mohon isi Penanggung Jawab pada Segmen 2!')
          return
        }
        if (!usahaGeo.lat || !usahaGeo.lng) {
          alert("Mohon klik tombol 'Ambil Koordinat' pada Geo Location Tempat Usaha (Segmen 2)!")
          return
        }
        if (!usahaPhoto.dataUrl) {
          alert('Mohon unggah Foto Tempat Usaha (Take Picture atau Select Gallery) pada Segmen 2!')
          return
        }
      } else if (!selectedExistingOnb) {
        alert('Silakan pilih Nama Calon Mitra (Existing Database) terlebih dahulu!')
        return
      }
      if (tujuanList.length === 0) {
        alert('Mohon centang minimal 1 Tujuan Kunjungan (Penawaran, Coll Doc, atau Survey) pada Segmen 3!')
        return
      }
      if (!statusProses.trim() || !kendala.trim() || !planNext.trim()) {
        alert(
          'Mohon lengkapi Status Proses Onboarding, Kendala Onboarding, dan Plan Selanjutnya pada Segmen 3!',
        )
        return
      }
    }

    setSubmitting(true)
    try {
      const res = await submitVisitMd({
        user,
        mdCoverAreas,
        jenisAktivitas,
        bertemuDengan,
        visitLat: visitGeo.lat,
        visitLng: visitGeo.lng,
        selfieDataUrl,
        dealerId: jenisAktivitas === 'Maintain' ? selectedDealer?.dealer_id : undefined,
        dealerName:
          jenisAktivitas === 'Maintain'
            ? selectedDealer!.dealer_name
            : jenisCalonMitra === 'New'
              ? namaCalon.trim()
              : selectedExistingOnb!.namaUsaha,
        cabang:
          jenisAktivitas === 'Maintain'
            ? selectedDealer?.cabang || user.cabang || '-'
            : selectedExistingOnb?.cabang || user.cabang || '-',
        segmen4NoInfo: seg4NoInfo,
        stockKunjungan: parseInt(stockKunjungan, 10) || 0,
        stockIdleBpkb: parseInt(stockIdle, 10) || 0,
        penjualanCash: parseInt(salesCash, 10) || 0,
        penjualanCreditPo: parseInt(salesCredit, 10) || 0,
        sfKompetitorAktif: sfKompetitor.trim() || '-',
        unitBaruBulanIni: finalTags,
        potensiSalesList,
        potensiSalesLainnya: potensiSalesList.includes('Lainnya') ? potensiLainnya.trim() : null,
        segmen5NoInfo: seg5NoInfo,
        kontrakAktifStatus: seg5NoInfo
          ? []
          : contractsState.filter((c) => c.statuses.length > 0),
        jenisCalonMitra,
        existingOnbItem: jenisCalonMitra === 'Existing Database' ? selectedExistingOnb : null,
        penanggungJawab:
          jenisCalonMitra === 'New'
            ? penanggungJawab.trim()
            : selectedExistingOnb?.namaPemohon || '',
        usahaLat: usahaGeo.lat,
        usahaLng: usahaGeo.lng,
        usahaPhotoDataUrl: jenisCalonMitra === 'New' ? usahaPhoto.dataUrl : null,
        tujuanKunjunganList: tujuanList,
        statusProsesOnboarding: statusProses.trim(),
        kendalaOnboarding: kendala.trim(),
        planSelanjutnya: planNext.trim(),
      })

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['md-master-bundle'] }),
        queryClient.invalidateQueries({ queryKey: ['md-existing-onb-list'] }),
      ])

      // Reset form
      setSelfieDataUrl(null)
      setDealerId('')
      setDealerQuery('')
      setExistingOnbId('')
      setExistingOnbQuery('')
      setNamaCalon('')
      setPenanggungJawab('')
      setUsahaGeo({ lat: null, lng: null })
      setUsahaPhoto({ dataUrl: null, source: '' })
      setStatusProses('')
      setKendala('')
      setPlanNext('')
      setStockKunjungan('')
      setStockIdle('')
      setSalesCash('')
      setSalesCredit('')
      setSfKompetitor('')
      setUnitBaruTags([])
      setUnitBaruInput('')
      setPotensiSalesList([])
      setPotensiLainnya('')
      setSeg4NoInfo(false)
      setSeg5NoInfo(false)

      setWaModalText(res.waSummaryText)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Belum berhasil mengirim laporan Visit MD')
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

  const areaBadgeText =
    mdCoverAreas.length > 0
      ? `Area MD: ${mdCoverAreas.map((a) => a.nama_area).join(', ')}`
      : user?.cabang || ''

  return (
    <div className="space-y-3.5 pb-12 max-w-2xl mx-auto">
      {loadingMaster && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mx-auto mb-1.5" />
          Memuat data mitra &amp; cover area MD...
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* SEGMEN 1: IDENTITAS & JENIS AKTIVITAS */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 gap-2">
            <div className="flex items-center space-x-2">
              <span className="w-5 h-5 rounded-full bg-indigo-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                1
              </span>
              <h3 className="text-xs font-bold text-slate-800 uppercase">
                Form Visit MD - Identitas &amp; Aktivitas
              </h3>
            </div>
            {areaBadgeText && (
              <div className="text-[10px] font-bold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200 shrink-0 truncate max-w-[160px]">
                {areaBadgeText}
              </div>
            )}
          </div>

          {/* Jenis Aktivitas */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
              Jenis Aktivitas <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setJenisAktivitas('Maintain')}
                className={`border rounded-xl p-2.5 text-center text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer ${
                  jenisAktivitas === 'Maintain'
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'border-slate-300 text-slate-700 hover:border-indigo-500'
                }`}
              >
                <Handshake className="h-3.5 w-3.5" />
                <span>Maintain</span>
              </button>
              <button
                type="button"
                onClick={() => setJenisAktivitas('Onboarding')}
                className={`border rounded-xl p-2.5 text-center text-xs font-bold flex items-center justify-center gap-1.5 transition shadow-2xs cursor-pointer ${
                  jenisAktivitas === 'Onboarding'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'border-slate-300 text-slate-700 hover:border-teal-600'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Onboarding (Rekruitment)</span>
              </button>
            </div>
          </div>

          {/* MODE MAINTAIN: Searchable Mitra */}
          {jenisAktivitas === 'Maintain' ? (
            <div className="space-y-3">
              <div className="relative" ref={dealerRef}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nama Mitra <span className="text-red-500">*</span>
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
                      if (dealerId) setDealerId('')
                      setDealerOpen(true)
                    }}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition outline-none"
                  />
                  {dealerQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDealerId('')
                        setDealerQuery('')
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
                        Mitra tidak ditemukan
                      </div>
                    ) : (
                      filteredDealers.map((d) => {
                        const badgeCls = URGENCY_BADGE[d.mdLevel] || URGENCY_BADGE.Normal
                        return (
                          <div
                            key={d.dealer_id}
                            onMouseDown={(e) => {
                              e.preventDefault()
                              setDealerId(d.dealer_id)
                              setDealerQuery(`${d.dealer_name} (${d.cabang || '-'})`)
                              setDealerOpen(false)
                            }}
                            className="p-2.5 hover:bg-indigo-50 cursor-pointer flex items-center justify-between gap-2 text-xs transition"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-bold text-slate-900 truncate">
                                {d.dealer_name}
                              </div>
                              <div className="text-[10px] text-slate-500 flex items-center space-x-1.5 mt-0.5">
                                <span>{d.cabang || '-'}</span>
                                {d.area_cover && (
                                  <>
                                    <span>•</span>
                                    <span className="font-semibold text-indigo-700">
                                      Area: {d.area_cover}
                                    </span>
                                  </>
                                )}
                                <span>•</span>
                                <span>Aging MD: {d.agingMd} hr</span>
                              </div>
                            </div>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 uppercase ${badgeCls}`}
                            >
                              {d.mdLevel}
                            </span>
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Pengingat Concern / Pemicu Prioritas MD */}
              {selectedDealer && (selectedDealer.mdScore > 0 || selectedDealer.dealer_md_concern) && (
                <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl space-y-1.5">
                  <div className="flex items-center space-x-1.5 text-[11px] font-bold text-indigo-950">
                    <Bell className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Pemicu Prioritas &amp; Concern MD</span>
                  </div>
                  <div className="text-xs text-indigo-950 bg-white/90 p-2.5 rounded-lg border border-indigo-200 font-medium leading-relaxed whitespace-pre-line">
                    {selectedDealer.mdReason}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* MODE ONBOARDING */
            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                  Jenis Calon Mitra <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: 'New', label: 'New (Calon Mitra Baru)' },
                      { value: 'Existing Database', label: 'Existing Database' },
                    ] as { value: MdJenisCalonMitra; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setJenisCalonMitra(opt.value)}
                      className={`border rounded-xl p-2 text-center text-xs font-semibold transition cursor-pointer ${
                        jenisCalonMitra === opt.value
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'border-slate-300 text-slate-700 hover:border-teal-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {jenisCalonMitra === 'Existing Database' && (
                <div className="space-y-2">
                  <div className="relative" ref={onbRef}>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-600">
                        Nama Calon Mitra (Existing On-Process){' '}
                        <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                        {existingOnbList.length} On-Process
                      </span>
                    </div>
                    <div className="relative flex items-center">
                      <Search className="h-3.5 w-3.5 absolute left-3 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={existingOnbQuery}
                        placeholder="Cari nama calon mitra (Penawaran / Coll Doc / Survey)..."
                        autoComplete="off"
                        onFocus={() => setExistingOnbOpen(true)}
                        onChange={(e) => {
                          setExistingOnbQuery(e.target.value)
                          if (existingOnbId) setExistingOnbId('')
                          setExistingOnbOpen(true)
                        }}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-teal-700 focus:ring-1 focus:ring-teal-700 transition outline-none"
                      />
                      {existingOnbQuery ? (
                        <button
                          type="button"
                          onClick={() => {
                            setExistingOnbId('')
                            setExistingOnbQuery('')
                            setExistingOnbOpen(true)
                          }}
                          className="absolute right-2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 absolute right-3 text-slate-400 pointer-events-none" />
                      )}
                    </div>

                    {existingOnbOpen && (
                      <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-slate-100">
                        {filteredExistingOnb.length === 0 ? (
                          <div className="p-3 text-center text-xs text-slate-400">
                            Belum ada calon mitra On-Process di area Anda
                          </div>
                        ) : (
                          filteredExistingOnb.map((item) => (
                            <div
                              key={item.id}
                              onMouseDown={(e) => {
                                e.preventDefault()
                                setExistingOnbId(item.id)
                                setExistingOnbQuery(`${item.namaUsaha} - ${item.namaPemohon}`)
                                setExistingOnbOpen(false)
                              }}
                              className="p-2.5 hover:bg-teal-50 cursor-pointer flex items-center justify-between gap-2 text-xs transition"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-slate-900 truncate">
                                  {item.namaUsaha}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  PJ: {item.namaPemohon} • {item.cabang || '-'}
                                </div>
                              </div>
                              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 shrink-0 uppercase">
                                {item.statusPipeline}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Menampilkan calon mitra berstatus Penawaran / Coll Doc / Survey sesuai cakupan
                      area Anda.
                    </span>
                  </div>

                  {selectedExistingOnb && (
                    <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-xl text-xs space-y-1 text-slate-700">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-slate-900 text-xs block truncate">
                            {selectedExistingOnb.namaUsaha}
                          </span>
                          <span className="text-[11px] text-teal-800 font-medium block truncate">
                            Penanggung Jawab: {selectedExistingOnb.namaPemohon || '-'}
                          </span>
                        </div>
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-teal-700 text-white uppercase shrink-0">
                          {selectedExistingOnb.statusPipeline}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        PIC Terakhir: {selectedExistingOnb.nip || '-'}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Bertemu Dengan */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Bertemu dengan <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <UserCheck className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <select
                value={bertemuDengan}
                onChange={(e) => setBertemuDengan(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition outline-none"
              >
                {MD_BERTEMU_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* SEGMEN 2 & 3 (ONBOARDING) */}
        {jenisAktivitas === 'Onboarding' && (
          <MdOnboardingSegments
            isNew={jenisCalonMitra === 'New'}
            namaCalon={namaCalon}
            onNamaCalonChange={setNamaCalon}
            penanggungJawab={penanggungJawab}
            onPenanggungJawabChange={setPenanggungJawab}
            usahaGeo={usahaGeo}
            onUsahaGeoChange={setUsahaGeo}
            usahaPhoto={usahaPhoto}
            onUsahaPhotoChange={setUsahaPhoto}
            tujuanList={tujuanList}
            onTujuanToggle={toggleTujuan}
            statusProses={statusProses}
            onStatusProsesChange={setStatusProses}
            kendala={kendala}
            onKendalaChange={setKendala}
            planNext={planNext}
            onPlanNextChange={setPlanNext}
          />
        )}

        {/* SEGMEN 4: KONDISI & POTENSI BISNIS MITRA (MAINTAIN) */}
        {jenisAktivitas === 'Maintain' && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2 gap-2">
              <div className="flex items-center space-x-2">
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <PieChart className="h-3 w-3" />
                </span>
                <h3 className="text-xs font-bold text-slate-800 uppercase">
                  Kondisi &amp; Potensi Bisnis Mitra
                </h3>
              </div>
              <label className="flex items-center space-x-1.5 cursor-pointer select-none bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-xl transition border border-slate-200 shrink-0">
                <input
                  type="checkbox"
                  checked={seg4NoInfo}
                  onChange={(e) => setSeg4NoInfo(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-slate-900 cursor-pointer"
                />
                <span className="text-[10px] font-bold text-slate-700">Tidak Ada Info</span>
              </label>
            </div>

            {seg4NoInfo ? (
              <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 font-medium flex items-center justify-center gap-1.5">
                <Ban className="h-3.5 w-3.5 text-slate-400" />
                <span>Informasi stok, penjualan &amp; potensi dilewati (tidak ada info).</span>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Jumlah Stock Saat Kunjungan <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={stockKunjungan}
                      onChange={(e) => setStockKunjungan(e.target.value)}
                      placeholder="0"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:border-slate-800 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Jumlah Stock Idle (BPKB Ready) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={stockIdle}
                      onChange={(e) => setStockIdle(e.target.value)}
                      placeholder="0"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:border-slate-800 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Penjualan Cash Bulan Ini <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={salesCash}
                      onChange={(e) => setSalesCash(e.target.value)}
                      placeholder="0"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:border-slate-800 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Penjualan Credit Bln Ini (Min PO) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={salesCredit}
                      onChange={(e) => setSalesCredit(e.target.value)}
                      placeholder="0"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold text-slate-800 focus:bg-white focus:border-slate-800 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    SF Kompetitor Aktif
                  </label>
                  <input
                    type="text"
                    value={sfKompetitor}
                    onChange={(e) => setSfKompetitor(e.target.value)}
                    placeholder="Contoh: BFI, Adira, Mandiri Tunas Finance (kosongkan jika tidak ada)"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800 focus:bg-white focus:border-slate-800 outline-none"
                  />
                </div>

                {/* Multi-Chip Unit Baru Bulan Ini */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Unit Baru Bulan Ini{' '}
                      <span className="text-indigo-700 font-bold">(Merk_Type_Tahun)</span>
                    </label>
                    <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                      {unitBaruTags.length} Unit
                    </span>
                  </div>
                  <div className="w-full min-h-[46px] bg-slate-50 focus-within:bg-white border border-slate-300 focus-within:border-indigo-600 focus-within:ring-1 focus-within:ring-indigo-600 rounded-xl p-2 flex flex-wrap items-center gap-1.5 transition">
                    {unitBaruTags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-bold"
                      >
                        <span>{tag}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setUnitBaruTags((prev) => prev.filter((t) => t !== tag))
                          }
                          className="hover:text-rose-600 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <div className="flex items-center flex-1 min-w-[160px] gap-1">
                      <input
                        type="text"
                        value={unitBaruInput}
                        onChange={(e) => setUnitBaruInput(e.target.value)}
                        onKeyDown={handleUnitBaruKeyDown}
                        onBlur={() => commitUnitBaruTag()}
                        placeholder="Ketik misal Toyota_Avanza_2021 lalu Enter..."
                        autoComplete="off"
                        className="flex-1 bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none py-1 px-1"
                      />
                      <button
                        type="button"
                        onClick={() => commitUnitBaruTag()}
                        title="Tambah Unit"
                        className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold shrink-0 transition cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Tekan <strong>Enter</strong>, tanda koma (<strong>,</strong>), atau tombol{' '}
                    <strong>+</strong> untuk memisahkan tiap unit menjadi item tersendiri.
                  </span>
                </div>

                {/* Potensi Sales Checklist */}
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">
                    Potensi Sales <span className="text-red-500">*</span>{' '}
                    <span className="text-[10px] font-normal text-slate-400">
                      (Bisa pilih lebih dari 1)
                    </span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                    {MD_POTENSI_SALES_OPTIONS.map((opt) => {
                      const active = potensiSalesList.includes(opt)
                      return (
                        <label
                          key={opt}
                          className={`flex items-center space-x-2.5 p-2 rounded-xl border cursor-pointer transition select-none text-xs ${
                            active
                              ? 'border-indigo-600 bg-indigo-50/70'
                              : 'border-slate-200 bg-white hover:border-indigo-400'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => togglePotensi(opt)}
                            className="w-4 h-4 rounded accent-indigo-600 shrink-0"
                          />
                          <span className="font-semibold text-slate-800">{opt}</span>
                        </label>
                      )
                    })}
                  </div>
                </div>

                {potensiSalesList.includes('Lainnya') && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Penjabaran Potensi Sales Lainnya <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={2}
                      value={potensiLainnya}
                      onChange={(e) => setPotensiLainnya(e.target.value)}
                      placeholder="Tuliskan detail potensi sales / rencana pencairan lainnya..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs focus:bg-white focus:border-indigo-600 outline-none"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SEGMEN 5: KONTRAK AKTIF (MAINTAIN) */}
        {jenisAktivitas === 'Maintain' && (
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <div className="flex justify-between items-center border-b border-slate-100 pb-2 gap-2">
              <div className="flex items-center space-x-2 min-w-0">
                <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Car className="h-3 w-3" />
                </span>
                <h3 className="text-xs font-bold text-slate-800 uppercase leading-tight truncate">
                  Status Kontrak / Aset Aktif
                </h3>
                <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold shrink-0">
                  {contractsState.length} Kontrak
                </span>
              </div>
              <label className="flex items-center space-x-1.5 cursor-pointer select-none bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-xl transition border border-slate-200 shrink-0">
                <input
                  type="checkbox"
                  checked={seg5NoInfo}
                  onChange={(e) => setSeg5NoInfo(e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-slate-900 cursor-pointer"
                />
                <span className="text-[10px] font-bold text-slate-700">Tidak Ada Info</span>
              </label>
            </div>

            {seg5NoInfo ? (
              <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 font-medium flex items-center justify-center gap-1.5">
                <Ban className="h-3.5 w-3.5 text-slate-400" />
                <span>Informasi kontrak aktif dilewati (tidak ada info).</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Klik pada kontrak aktif di bawah ini untuk mencatat status aset yang didapatkan
                  saja <strong>(tidak wajib diisi semua)</strong>.
                </p>

                {!selectedDealer ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                    Pilih mitra terlebih dahulu untuk memuat daftar kontrak aktif.
                  </div>
                ) : contractsState.length === 0 ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                    Mitra ini tidak memiliki kontrak aktif (LIVE) saat ini.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {contractsState.map((c, idx) => {
                      const hasStatus = c.statuses.length > 0
                      return (
                        <button
                          key={`${c.no_fasilitas}-${c.nopol}`}
                          type="button"
                          onClick={() => setEditingContractIdx(idx)}
                          className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center justify-between gap-2 ${
                            hasStatus
                              ? 'bg-indigo-50/70 border-indigo-400'
                              : 'bg-slate-50 border-slate-200 hover:bg-white hover:border-indigo-300'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-extrabold text-xs font-mono text-slate-900">
                                {c.nopol}
                              </span>
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                                {c.no_fasilitas || '-'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 truncate mt-0.5">{c.unit}</p>
                            {hasStatus && (
                              <div className="flex flex-wrap gap-1 mt-1.5">
                                {c.statuses.map((st) => (
                                  <span
                                    key={st}
                                    className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white"
                                  >
                                    {st}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                              hasStatus
                                ? 'bg-indigo-700 text-white'
                                : 'bg-white border border-slate-300 text-slate-700'
                            }`}
                          >
                            {hasStatus ? 'Ubah' : 'Catat'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* SEGMEN 6: BUKTI KUNJUNGAN LAPANGAN */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3.5">
          <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
            <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Camera className="h-3 w-3" />
            </span>
            <h3 className="text-xs font-bold text-slate-800 uppercase">
              Bukti Kunjungan Lapangan
            </h3>
          </div>

          {/* Geotag Lokasi Visit */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-800">
                  Geotag Lokasi Visit <span className="text-red-500">*</span>
                </span>
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold border ${
                    visitGeo.lat && visitGeo.lng
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                  }`}
                >
                  {loadingGeo
                    ? 'Mencari...'
                    : visitGeo.lat && visitGeo.lng
                      ? 'Terkunci'
                      : 'Belum Aktif'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 block truncate mt-0.5 font-mono">
                {visitGeo.status}
              </span>
            </div>
            <button
              type="button"
              disabled={loadingGeo}
              onClick={() => void refreshVisitGeo()}
              className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white rounded-lg text-xs font-semibold shrink-0 transition shadow-xs flex items-center gap-1 cursor-pointer"
            >
              {loadingGeo ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Crosshair className="h-3.5 w-3.5" />
              )}
              <span>Refresh</span>
            </button>
          </div>

          {/* Selfie Bukti Kunjungan */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Selfie Bukti Kunjungan{' '}
              <span className="text-red-500">* (Wajib Kamera Langsung • Tanpa Galeri)</span>
            </label>
            {!selfieDataUrl ? (
              <button
                type="button"
                disabled={capturingSelfie}
                onClick={handleTakeSelfie}
                className="w-full border-2 border-dashed border-indigo-300 bg-indigo-50/30 rounded-2xl p-4 text-center cursor-pointer hover:bg-indigo-50/70 transition"
              >
                {capturingSelfie ? (
                  <Loader2 className="h-6 w-6 mx-auto mb-1 animate-spin text-indigo-600" />
                ) : (
                  <Camera className="h-6 w-6 mx-auto mb-1 text-indigo-600" />
                )}
                <p className="text-xs text-slate-800 font-bold">
                  {capturingSelfie
                    ? 'Membuka Kamera...'
                    : 'Buka Kamera & Ambil Selfie Kunjungan'}
                </p>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Terkunci khusus pengambilan foto langsung dari kamera perangkat
                </p>
              </button>
            ) : (
              <div className="mt-2 space-y-2">
                <div className="relative rounded-2xl overflow-hidden border border-slate-300 bg-slate-900 shadow-sm flex items-center justify-center">
                  <img
                    src={selfieDataUrl}
                    alt="Selfie Kunjungan MD"
                    className="w-full h-48 object-cover"
                  />
                  <div className="absolute bottom-2 left-2 bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Camera className="h-3 w-3 text-emerald-400" />
                    <span>Selfie Kamera Langsung Tersimpan</span>
                  </div>
                </div>
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Selfie Kunjungan Siap
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelfieDataUrl(null)}
                    className="text-xs font-bold text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2.5 py-1 rounded-lg border border-red-200 transition inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="h-3 w-3" /> Ambil Ulang
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white font-bold rounded-2xl text-sm shadow-md flex items-center justify-center space-x-2 transition active:scale-[0.99] cursor-pointer"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span>
            {submitting
              ? 'Mengunggah Bukti & Menyimpan Laporan...'
              : 'Kirim Laporan Visit MD'}
          </span>
        </button>
      </form>

      {/* Modal Status Kontrak Aktif */}
      <MdUnitStatusModal
        contract={editingContractIdx !== null ? contractsState[editingContractIdx] ?? null : null}
        onClose={() => setEditingContractIdx(null)}
        onSave={(statuses) => {
          if (editingContractIdx === null) return
          setContractsState((prev) =>
            prev.map((item, idx) => (idx === editingContractIdx ? { ...item, statuses } : item)),
          )
          setEditingContractIdx(null)
        }}
      />

      {/* Modal Rekap WA */}
      {waModalText && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]">
            <div className="p-4 bg-indigo-700 text-white flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm">Laporan Visit MD Berhasil Disimpan!</h4>
                <p className="text-[11px] text-indigo-100">
                  Siap disalin &amp; dikirim ke WhatsApp Group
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
                rows={12}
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
