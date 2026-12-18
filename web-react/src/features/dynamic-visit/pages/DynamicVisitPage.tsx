import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Ban,
  Camera,
  Car,
  CheckCircle2,
  Coffee,
  Copy,
  Crosshair,
  Handshake,
  Home,
  Loader2,
  MapPin,
  MessageCircle,
  RotateCw,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Store,
  UserCheck,
  UserCog,
  UserX,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/features/auth/hooks/AuthContext'
import { CustomFacilitySegmentRenderer } from '@/features/dynamic-visit/components/CustomFacilitySegmentRenderer'
import { CustomSegmentRenderer } from '@/features/dynamic-visit/components/CustomSegmentRenderer'
import { filterUnitsByContract } from '@/features/dynamic-visit/components/CustomUnitRepeaterField'
import {
  fetchResolvedSegmentsForPosition,
  submitDynamicVisit,
} from '@/features/dynamic-visit/services/dynamicVisitService'
import type { DynamicFormContext } from '@/features/dynamic-visit/types'
import {
  buildFieldEvalContext,
  evaluateFieldRule,
  filterFacilitiesByConfig,
  resolvePlaceholders,
} from '@/features/dynamic-visit/utils/fieldContextEngine'
import { evaluateVisibilityRule } from '@/features/dynamic-visit/utils/ruleEvaluator'
import { OnboardingValidationSection } from '@/features/fac-visit/components/OnboardingValidationSection'
import { UnitCheckModal } from '@/features/fac-visit/components/UnitCheckModal'
import {
  DealerFloatingCombobox,
  PresetFloatingCombobox,
  type PresetOptionItem,
} from '@/features/fac-visit/components/VisitFloatingDropdowns'
import {
  calculateUnitUrgency,
  fetchFacMasterDealers,
  hasValidImei,
  isDealerNewMitra,
  isUnitNearJTO,
} from '@/features/fac-visit/services/facMasterService'
import type { OnboardingValidationState, UnitCheckFormState } from '@/features/fac-visit/types'
import { capturePhoto, getCurrentPosition } from '@/lib/native'

const LOKASI_PRESETS: PresetOptionItem[] = [
  { value: 'Showroom', label: 'Showroom', desc: 'Lokasi dealer fisik / showroom mitra', icon: <Store className="h-4 w-4" /> },
  { value: 'Rumah Owner', label: 'Rumah Owner', desc: 'Kediaman pemilik / owner mitra', icon: <Home className="h-4 w-4" /> },
  { value: 'Janjian Diluar', label: 'Janjian Diluar', desc: 'Kafe, restoran, atau tempat umum', icon: <Coffee className="h-4 w-4" /> },
]

const BERTEMU_PRESETS: PresetOptionItem[] = [
  { value: 'Owner', label: 'Owner', desc: 'Pemilik langsung / owner showroom', icon: <UserCheck className="h-4 w-4" /> },
  { value: 'Pekerja', label: 'Pekerja', desc: 'Karyawan / staf / mekanik dealer', icon: <UserCog className="h-4 w-4" /> },
  { value: 'Penanggung Jawab', label: 'Penanggung Jawab', desc: 'Kepala cabang / PIC / penanggung jawab', icon: <ShieldCheck className="h-4 w-4" /> },
  { value: 'Tidak Bertemu', label: 'Tidak Bertemu', desc: 'Showroom tutup / tidak bertemu siapapun', icon: <UserX className="h-4 w-4" /> },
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

export function DynamicVisitPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data: configRes, isLoading: loadingConfig } = useQuery({
    queryKey: ['dynamic-visit-resolved', user?.role_id],
    queryFn: () => fetchResolvedSegmentsForPosition(user?.role_id ?? null),
    enabled: Boolean(user),
  })

  const { data: masterData = { dealers: [], coverAreas: [] } } = useQuery({
    queryKey: ['fac-priority-dealers', user?.nip],
    queryFn: () => fetchFacMasterDealers(user!),
    enabled: Boolean(user),
  })

  // Core segment states
  const [dealerId, setDealerId] = useState('')
  const [lokasi, setLokasi] = useState('')
  const [bertemu, setBertemu] = useState('')
  const [noShowroomInfo, setNoShowroomInfo] = useState(false)
  const [stock, setStock] = useState('')
  const [sales, setSales] = useState('')
  const [issueDigi, setIssueDigi] = useState('')
  const [issueInternal, setIssueInternal] = useState('')
  const [issueKomp, setIssueKomp] = useState('')
  const [onboarding, setOnboarding] = useState<OnboardingValidationState>(EMPTY_ONB)
  const [unitsState, setUnitsState] = useState<UnitCheckFormState[]>([])
  const [editingUnitIdx, setEditingUnitIdx] = useState<number | null>(null)
  const [geo, setGeo] = useState<{ lat: number | null; lng: number | null; status: string }>({
    lat: null,
    lng: null,
    status: 'Mencari titik koordinat GPS...',
  })
  const [loadingGeo, setLoadingGeo] = useState(false)
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null)
  const [capturingSelfie, setCapturingSelfie] = useState(false)

  // Custom segments state map: segment_code -> { fieldKey: value }
  const [customAnswers, setCustomAnswers] = useState<Record<string, Record<string, unknown>>>({})

  const [submitting, setSubmitting] = useState(false)
  const [resultModal, setResultModal] = useState<{ visitCode: string; waText: string } | null>(null)

  const selectedDealer = useMemo(
    () => masterData.dealers.find((d) => d.dealer_id === dealerId) ?? null,
    [masterData.dealers, dealerId],
  )
  const isNewMitra = useMemo(() => isDealerNewMitra(selectedDealer), [selectedDealer])

  const fetchGps = useCallback(async () => {
    setLoadingGeo(true)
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

  useEffect(() => {
    if (!selectedDealer) {
      setUnitsState([])
      setOnboarding(EMPTY_ONB)
      return
    }
    const activeUnits = selectedDealer.units.filter((u) => {
      const st = String(u.contract_status || '').toUpperCase()
      return st.includes('LIVE') || (st.includes('EXPIRED') && hasValidImei(u.imei_gps))
    })
    setUnitsState(
      activeUnits.map((u) => {
        const isOvd = Number(u.overdue_days || 0) > 0
        return {
          ...u,
          is_ovd: isOvd,
          is_h3_jto: !isOvd && isUnitNearJTO(u),
          is_expired_gps: String(u.contract_status || '').toUpperCase().includes('EXPIRED') && hasValidImei(u.imei_gps),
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
  }, [selectedDealer])

  const concernItems = useMemo(() => {
    if (!selectedDealer) return []
    const list: string[] = []
    if (selectedDealer.dealer_concern) {
      list.push(
        `📌 Instruksi Supervisor (${selectedDealer.dealer_concern.urgency}): "${selectedDealer.dealer_concern.note}"`,
      )
    }
    for (const u of selectedDealer.units) {
      const ev = calculateUnitUrgency(u)
      if (ev.score >= 1) list.push(`⚠️ Unit ${u.nopol} (${ev.level}): ${ev.reason}`)
    }
    if (selectedDealer.mitraScore >= 1 && !selectedDealer.dealer_concern) {
      list.push(`⚠️ Mitra (${selectedDealer.mitraLevel}): ${selectedDealer.mitraReason}`)
    }
    return list
  }, [selectedDealer])

  // Konteks reaktif untuk conditional visibility rules
  const formCtx = useMemo<DynamicFormContext>(
    () => ({
      form: { lokasi, bertemu, dealer_id: dealerId },
      dealer: {
        is_new_mitra: isNewMitra,
        live_units_count: unitsState.length,
        has_concern: concernItems.length > 0,
        urgency_level: selectedDealer?.level || 'Normal',
      },
      answers: customAnswers,
    }),
    [lokasi, bertemu, dealerId, isNewMitra, unitsState.length, concernItems.length, selectedDealer, customAnswers],
  )

  // Evaluasi segmen mana yang tampil saat ini
  const visibleSegments = useMemo(() => {
    const items = configRes?.items ?? []
    return items.filter((item) => evaluateVisibilityRule(item.visibility_rule, formCtx))
  }, [configRes?.items, formCtx])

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
    if (submitting || !user) return

    // Validasi hanya pada segmen yang SEDANG TAMPIL & wajib
    const answersPayload: {
      segment_code: string
      segment_title: string
      payload: Record<string, unknown>
      wa_block?: string
    }[] = []

    for (const item of visibleSegments) {
      const code = item.segment_code
      const title = item.segment.title

      if (code === 'IDENTITAS_KUNJUNGAN') {
        if (item.is_required && (!selectedDealer || !lokasi.trim() || !bertemu.trim())) {
          alert('Mohon lengkapi Pilih Mitra, Lokasi Kunjungan, dan Bertemu Siapa!')
          return
        }
        answersPayload.push({
          segment_code: code,
          segment_title: title,
          payload: {
            dealer_name: selectedDealer?.dealer_name || null,
            lokasi: lokasi.trim(),
            bertemu: bertemu.trim(),
          },
        })
      } else if (code === 'KONDISI_SHOWROOM') {
        if (item.is_required && !noShowroomInfo && (stock.trim() === '' || sales.trim() === '')) {
          alert('Mohon isi Jumlah Stock & Penjualan Bulan Ini (atau centang Tidak Ada Informasi).')
          return
        }
        answersPayload.push({
          segment_code: code,
          segment_title: title,
          payload: noShowroomInfo
            ? { status: 'Tidak Ada Informasi' }
            : { stock, sales, issue_digiasha: issueDigi, issue_internal: issueInternal, issue_kompetitor: issueKomp },
        })
      } else if (code === 'VALIDASI_ONBOARDING') {
        answersPayload.push({
          segment_code: code,
          segment_title: title,
          payload: {
            visit_rumah: onboarding.visitRumah,
            domisili_status: onboarding.domisiliStatus,
            domisili_photo: onboarding.domisiliPhotoDataUrl,
            domisili_note: onboarding.domisiliNote,
            visit_showroom: onboarding.visitShowroom,
            showroom_status: onboarding.showroomStatus,
            showroom_note: onboarding.showroomNote,
          },
        })
      } else if (code === 'FASILITAS_AKTIF') {
        if (item.is_required && unitsState.some((u) => !u.is_checked)) {
          alert('Masih ada unit fasilitas aktif yang belum diperiksa checklist-nya!')
          return
        }
        answersPayload.push({
          segment_code: code,
          segment_title: title,
          payload: {
            total_unit: unitsState.length,
            units: unitsState.map((u) => ({
              nopol: u.nopol,
              terlihat: u.terlihat,
              gps_match: u.gps_match,
              info_unit: u.info_unit,
              komitmen: u.komitmen,
            })),
          },
        })
      } else if (code === 'BUKTI_LAPANGAN') {
        if (item.is_required && (!geo.lat || !geo.lng)) {
          alert('GPS wajib aktif dan terkunci sebelum mengirim laporan!')
          return
        }
        if (item.is_required && !selfieDataUrl) {
          alert('Wajib mengambil Selfie Kunjungan melalui kamera!')
          return
        }
        answersPayload.push({
          segment_code: code,
          segment_title: title,
          payload: { lat: geo.lat, lng: geo.lng },
        })
      } else if (item.segment.segment_type === 'CUSTOM') {
        const vals = customAnswers[code] ?? {}
        const segIsOptional = !item.is_required
        const markedNoInfo = segIsOptional && Boolean(vals._no_info)

        if (markedNoInfo) {
          answersPayload.push({
            segment_code: code,
            segment_title: title,
            payload: { _no_info: true, keterangan: 'Tidak Ada Informasi' },
            wa_block: `*${title.toUpperCase()}:*\n• Tidak Ada Informasi`,
          })
          continue
        }

        if (item.segment.segment_mode === 'facility_list') {
          const requireAll = item.segment.facility_config?.requireAllUnits !== false
          const expectedUnits = selectedDealer
            ? filterFacilitiesByConfig(selectedDealer.units, item.segment.facility_config)
            : []
          const checkedArr = Array.isArray(vals.units)
            ? (vals.units as Record<string, unknown>[])
            : []
          if (requireAll && selectedDealer && expectedUnits.length > 0 && checkedArr.length < expectedUnits.length) {
            alert(
              `Segmen "${title}" wajib memeriksa seluruh ${expectedUnits.length} unit fasilitas (baru terisi ${checkedArr.length})!`,
            )
            return
          }

          let waBlock: string | undefined
          if (item.segment.wa_template && item.segment.wa_template.trim() !== '' && checkedArr.length > 0) {
            const perUnitBlocks = checkedArr.map((uAns) => {
              const matchedUnit =
                selectedDealer?.units.find((u) => u.no_fasilitas === String(uAns.no_fasilitas || '')) ??
                null
              const uCtx = buildFieldEvalContext({
                values: uAns,
                dealer: selectedDealer,
                unit: matchedUnit,
                user,
              })
              return resolvePlaceholders(item.segment.wa_template, uCtx).trim()
            })
            waBlock = `*${title.toUpperCase()}:*\n${perUnitBlocks.join('\n')}`
          }

          answersPayload.push({
            segment_code: code,
            segment_title: title,
            payload: vals,
            wa_block: waBlock,
          })
          continue
        }

        const fieldEvalCtx = buildFieldEvalContext({
          values: vals,
          dealer: selectedDealer,
          user,
        })

        for (const f of item.segment.fields_schema) {
          if (f.type === 'section_header' || f.type === 'info_box' || f.type === 'master_info') {
            continue
          }
          if (!evaluateFieldRule(f.visibilityRule, fieldEvalCtx)) {
            continue
          }
          if (f.type === 'unit_repeater' && f.unitRequireAll && selectedDealer) {
            const expectedUnits = filterUnitsByContract(selectedDealer.units, f.contractFilter)
            const filledArr = Array.isArray(vals[f.key]) ? (vals[f.key] as unknown[]) : []
            if (expectedUnits.length > 0 && filledArr.length < expectedUnits.length) {
              alert(
                `Checklist "${f.label}" pada segmen "${title}" wajib diisi untuk seluruh ${expectedUnits.length} unit (baru terisi ${filledArr.length})!`,
              )
              return
            }
          }
          if (f.required) {
            const v = vals[f.key]
            if (f.type === 'gps_check') {
              const g =
                v && typeof v === 'object'
                  ? (v as { checked?: boolean; passed?: boolean; warning_confirmed?: boolean })
                  : null
              if (!g?.checked) {
                alert(`"${f.label}" pada segmen "${title}" wajib klik "Cek GPS" terlebih dahulu!`)
                return
              }
              if (!g.passed && !g.warning_confirmed) {
                alert(
                  `"${f.label}" pada segmen "${title}" memiliki peringatan GPS — centang konfirmasi terlebih dahulu!`,
                )
                return
              }
              continue
            }
            const empty =
              v === undefined ||
              v === null ||
              (typeof v === 'string' && v.trim() === '') ||
              (Array.isArray(v) && v.length === 0) ||
              (f.type === 'checkbox' && v !== true)
            if (empty) {
              alert(`Field "${f.label}" pada segmen "${title}" wajib diisi!`)
              return
            }
          }
        }

        const customWaBlock =
          item.segment.wa_template && item.segment.wa_template.trim() !== ''
            ? resolvePlaceholders(item.segment.wa_template, fieldEvalCtx).trim()
            : undefined

        answersPayload.push({
          segment_code: code,
          segment_title: title,
          payload: vals,
          wa_block: customWaBlock,
        })
      }
    }

    setSubmitting(true)
    try {
      const res = await submitDynamicVisit({
        user,
        dealerId: selectedDealer?.dealer_id ?? null,
        dealerName: selectedDealer?.dealer_name ?? null,
        lokasi: lokasi.trim() || null,
        bertemu: bertemu.trim() || null,
        lat: geo.lat,
        lng: geo.lng,
        selfieDataUrl,
        segmentAnswers: answersPayload,
      })
      await queryClient.invalidateQueries({ queryKey: ['dynamic-visit-submissions'] })
      setResultModal(res)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengirim laporan kunjungan dinamis')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingConfig) {
    return (
      <div className="p-10 text-center text-xs text-slate-400 bg-white rounded-3xl border border-slate-200">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600 mx-auto mb-2" />
        Memuat konfigurasi Form Kunjungan untuk jabatan {user?.jabatan}...
      </div>
    )
  }

  if (!configRes?.isConfigured) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
          <Settings2 className="h-6 w-6" />
        </div>
        <h4 className="font-bold text-sm text-slate-900">
          Form Kunjungan Dinamis Belum Diatur untuk Jabatan Ini
        </h4>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          Jabatan Anda (<strong>{user?.jabatan || user?.role_id || '-'}</strong>) belum memiliki
          konfigurasi segmen. Silakan atur segmen yang tampil di menu{' '}
          <strong>Builder Form Visit</strong>.
        </p>
        <button
          type="button"
          onClick={() => navigate('/visit_form_builder')}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Buka Builder &amp; Setting Form Visit</span>
        </button>
      </div>
    )
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      {/* Header Dinamis */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 rounded-2xl flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200">
            Form Kunjungan Dinamis • {visibleSegments.length} Segmen Aktif
          </span>
          <h3 className="text-sm font-black mt-1 truncate">
            Jabatan: {user?.jabatan || user?.role}
          </h3>
        </div>
        <Sparkles className="h-5 w-5 text-indigo-300 shrink-0" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {visibleSegments.map((item) => {
          const code = item.segment_code

          if (code === 'IDENTITAS_KUNJUNGAN') {
            return (
              <div
                key={code}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                    <Handshake className="h-3 w-3" />
                  </span>
                  <h3 className="text-xs font-bold text-slate-800 uppercase">
                    {item.segment.title}
                  </h3>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Pilih Mitra {item.is_required && <span className="text-red-500">*</span>}
                  </label>
                  <DealerFloatingCombobox
                    dealers={masterData.dealers}
                    value={dealerId}
                    onChange={setDealerId}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Lokasi Kunjungan {item.is_required && <span className="text-red-500">*</span>}
                  </label>
                  <PresetFloatingCombobox
                    options={LOKASI_PRESETS}
                    value={lokasi}
                    onChange={setLokasi}
                    placeholder="Pilih atau ketik lokasi..."
                    leftIcon={<MapPin className="h-3.5 w-3.5" />}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Bertemu Siapa {item.is_required && <span className="text-red-500">*</span>}
                  </label>
                  <PresetFloatingCombobox
                    options={BERTEMU_PRESETS}
                    value={bertemu}
                    onChange={setBertemu}
                    placeholder="Pilih atau ketik siapa yang ditemui..."
                    leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                  />
                </div>
              </div>
            )
          }

          if (code === 'CONCERN_PRIORITAS') {
            if (concernItems.length === 0) return null
            return (
              <div
                key={code}
                className="bg-amber-50 border border-amber-300 p-4 rounded-2xl shadow-xs space-y-2"
              >
                <div className="flex items-center space-x-2 border-b border-amber-200/60 pb-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <h3 className="text-xs font-bold text-amber-950 uppercase">
                    {item.segment.title}
                  </h3>
                </div>
                <div className="text-xs text-amber-950 bg-white/90 p-3 rounded-xl border border-amber-200 space-y-1">
                  {concernItems.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>
            )
          }

          if (code === 'VALIDASI_ONBOARDING') {
            return (
              <OnboardingValidationSection
                key={code}
                value={onboarding}
                onChange={setOnboarding}
              />
            )
          }

          if (code === 'KONDISI_SHOWROOM') {
            return (
              <div
                key={code}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                      <Store className="h-3 w-3" />
                    </span>
                    <h3 className="text-xs font-bold text-slate-800 uppercase">
                      {item.segment.title}
                    </h3>
                  </div>
                  <label className="flex items-center space-x-1.5 cursor-pointer bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200">
                    <input
                      type="checkbox"
                      checked={noShowroomInfo}
                      onChange={(e) => setNoShowroomInfo(e.target.checked)}
                      className="w-3.5 h-3.5 accent-slate-900"
                    />
                    <span className="text-[10px] font-bold text-slate-700">
                      Tidak Ada Informasi
                    </span>
                  </label>
                </div>
                {noShowroomInfo ? (
                  <div className="p-3 bg-slate-50 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
                    <Ban className="h-3.5 w-3.5" /> Data kondisi showroom dilewati.
                  </div>
                ) : (
                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Jumlah Stock *
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={stock}
                          onChange={(e) => setStock(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Penjualan Bulan Ini *
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={sales}
                          onChange={(e) => setSales(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 font-bold"
                        />
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={issueDigi}
                      onChange={(e) => setIssueDigi(e.target.value)}
                      placeholder="Issue terkait Digiasha (opsional)..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                    />
                    <textarea
                      rows={2}
                      value={issueInternal}
                      onChange={(e) => setIssueInternal(e.target.value)}
                      placeholder="Issue internal mitra (opsional)..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                    />
                    <textarea
                      rows={2}
                      value={issueKomp}
                      onChange={(e) => setIssueKomp(e.target.value)}
                      placeholder="Issue kompetitor (opsional)..."
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2"
                    />
                  </div>
                )}
              </div>
            )
          }

          if (code === 'FASILITAS_AKTIF') {
            return (
              <div
                key={code}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                  <div className="flex items-center space-x-2">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                      <Car className="h-3 w-3" />
                    </span>
                    <h3 className="text-xs font-bold text-slate-800 uppercase">
                      {item.segment.title}
                    </h3>
                  </div>
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
                    {unitsState.length} Unit
                  </span>
                </div>
                {unitsState.length === 0 ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                    {selectedDealer
                      ? 'Mitra ini tidak memiliki unit aktif.'
                      : 'Pilih mitra terlebih dahulu.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {unitsState.map((u, idx) => (
                      <button
                        key={u.no_fasilitas || u.nopol}
                        type="button"
                        onClick={() => setEditingUnitIdx(idx)}
                        className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                          u.is_checked
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : 'bg-slate-50 border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-xs text-slate-900 block">{u.nopol}</span>
                          <span className="text-[11px] text-slate-500 truncate block">
                            {u.unit}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                            u.is_checked ? 'bg-emerald-600 text-white' : 'bg-slate-900 text-white'
                          }`}
                        >
                          {u.is_checked ? '✓ Sudah Cek' : 'Periksa'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          }

          if (code === 'BUKTI_LAPANGAN') {
            return (
              <div
                key={code}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex items-center space-x-2 border-b border-slate-100 pb-2">
                  <span className="w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center">
                    <Camera className="h-3 w-3" />
                  </span>
                  <h3 className="text-xs font-bold text-slate-800 uppercase">
                    {item.segment.title}
                  </h3>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-800 block">Geotagging GPS *</span>
                    <span className="text-[10px] text-slate-500 font-mono block truncate">
                      {geo.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={loadingGeo}
                    onClick={() => void fetchGps()}
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Crosshair className="h-3.5 w-3.5" /> Refresh
                  </button>
                </div>
                {!selfieDataUrl ? (
                  <button
                    type="button"
                    disabled={capturingSelfie}
                    onClick={handleTakeSelfie}
                    className="w-full border-2 border-dashed border-slate-300 rounded-2xl p-4 text-center hover:bg-slate-50 cursor-pointer"
                  >
                    <Camera className="h-6 w-6 text-slate-400 mx-auto mb-1" />
                    <p className="text-xs text-slate-700 font-semibold">
                      {capturingSelfie ? 'Membuka Kamera...' : 'Ambil Selfie Kunjungan *'}
                    </p>
                  </button>
                ) : (
                  <div className="space-y-2">
                    <img
                      src={selfieDataUrl}
                      alt="Selfie"
                      className="w-full h-44 object-cover rounded-2xl border border-slate-300"
                    />
                    <button
                      type="button"
                      onClick={handleTakeSelfie}
                      className="text-xs font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="h-3 w-3" /> Ambil Ulang
                    </button>
                  </div>
                )}
              </div>
            )
          }

          // CUSTOM NO-CODE SEGMENT (Standar atau Mode Daftar Fasilitas Popup)
          const segIsOptional = !item.is_required
          if (item.segment.segment_mode === 'facility_list') {
            return (
              <CustomFacilitySegmentRenderer
                key={code}
                segment={item.segment}
                isOptional={segIsOptional}
                values={customAnswers[code] ?? {}}
                currentUser={user}
                masterData={{
                  dealers: masterData.dealers,
                  selectedDealer,
                  onSelectDealerFromCustom: setDealerId,
                }}
                onChange={(next) =>
                  setCustomAnswers((prev) => ({
                    ...prev,
                    [code]: next,
                  }))
                }
              />
            )
          }
          return (
            <CustomSegmentRenderer
              key={code}
              segment={item.segment}
              isOptional={segIsOptional}
              values={customAnswers[code] ?? {}}
              currentUser={user}
              masterData={{
                dealers: masterData.dealers,
                selectedDealer,
                onSelectDealerFromCustom: setDealerId,
              }}
              onChange={(next) =>
                setCustomAnswers((prev) => ({
                  ...prev,
                  [code]: next,
                }))
              }
            />
          )
        })}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-bold rounded-2xl text-sm shadow-md flex items-center justify-center space-x-2 cursor-pointer"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span>{submitting ? 'Menyimpan Laporan...' : 'Kirim Laporan Kunjungan'}</span>
        </button>
      </form>

      {editingUnitIdx !== null && unitsState[editingUnitIdx] && (
        <UnitCheckModal
          unit={unitsState[editingUnitIdx]}
          onClose={() => setEditingUnitIdx(null)}
          onSave={(updated) => {
            setUnitsState((prev) =>
              prev.map((item, i) => (i === editingUnitIdx ? updated : item)),
            )
            setEditingUnitIdx(null)
          }}
        />
      )}

      {resultModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden text-xs">
            <div className="p-4 bg-emerald-600 text-white flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 shrink-0" />
              <div>
                <h4 className="font-bold text-sm">Kunjungan Dinamis Tersimpan!</h4>
                <p className="text-[10px] text-emerald-100 font-mono">{resultModal.visitCode}</p>
              </div>
            </div>
            <div className="p-4 space-y-3">
              <pre className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] whitespace-pre-wrap max-h-56 overflow-y-auto font-sans">
                {resultModal.waText}
              </pre>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(resultModal.waText)
                    alert('Teks rekap WA disalin!')
                  }}
                  className="py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" /> Salin Teks
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(resultModal.waText)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Buka WA
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResultModal(null)
                  navigate('/')
                }}
                className="w-full py-2.5 bg-slate-900 text-white font-bold rounded-xl cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
