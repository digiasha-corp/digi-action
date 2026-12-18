import {
  AlertTriangle,
  Building2,
  Camera,
  Car,
  CheckCircle2,
  Eye,
  FileCheck2,
  MapPin,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { CustomFacilitySegmentRenderer } from '@/features/dynamic-visit/components/CustomFacilitySegmentRenderer'
import { CustomSegmentRenderer } from '@/features/dynamic-visit/components/CustomSegmentRenderer'
import type { VisitSegment } from '@/features/dynamic-visit/types'

interface SegmentPreviewModalProps {
  segment: VisitSegment | null
  onClose: () => void
}

function CoreSegmentPreviewBody({ code }: { code: string }) {
  switch (code) {
    case 'IDENTITAS_KUNJUNGAN':
      return (
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Pilih Mitra / Dealer <span className="text-rose-500">*</span>
            </label>
            <div className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900">AB Mobilindo (Contoh)</p>
                <p className="text-[10px] text-slate-500">Tangerang 1 • Area: TGR B • Aging: 5 hr</p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[9px] font-extrabold">
                SANGAT PENTING
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Lokasi Kunjungan <span className="text-rose-500">*</span>
              </label>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-700 font-semibold">
                Showroom / Tempat Usaha
              </div>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Bertemu Dengan <span className="text-rose-500">*</span>
              </label>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-slate-700 font-semibold">
                Owner / Pemilik Langsung
              </div>
            </div>
          </div>
        </div>
      )

    case 'CONCERN_PRIORITAS':
      return (
        <div className="space-y-2.5 text-xs">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-extrabold text-amber-900">
                Pemicu Urgensi Mitra / Unit (Otomatis dari Sistem)
              </p>
              <div className="flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-bold">
                  Unit Expired &gt; 7 Hari
                </span>
                <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                  GPS Offline 3 Hari
                </span>
              </div>
            </div>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1">
            <p className="text-[10px] font-extrabold text-indigo-700 uppercase">
              Instruksi Khusus Supervisor (Assignment)
            </p>
            <p className="text-slate-700">
              “Cek fisik unit B 1234 ABC dan pastikan komitmen pelunasan OVD minggu ini.”
            </p>
          </div>
        </div>
      )

    case 'VALIDASI_ONBOARDING':
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div className="flex items-center gap-2 font-extrabold text-indigo-900">
              <FileCheck2 className="h-4 w-4 text-indigo-600" />
              <span>1. Validasi Lokasi Rumah / Domisili Owner</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-600">
                Status Kepemilikan: <strong>Milik Sendiri</strong>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-emerald-700 font-bold flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Tag GPS Rumah
              </div>
            </div>
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-2.5 text-center text-slate-500 flex items-center justify-center gap-1.5">
              <Camera className="h-3.5 w-3.5" /> Foto Tampak Depan Rumah
            </div>
          </div>
          <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-2">
            <div className="flex items-center gap-2 font-extrabold text-teal-900">
              <Building2 className="h-4 w-4 text-teal-600" />
              <span>2. Validasi Lokasi Showroom / Tempat Usaha</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-600">
                Status Showroom: <strong>Sewa Tahunan</strong>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-emerald-700 font-bold flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> Tag GPS Showroom
              </div>
            </div>
          </div>
        </div>
      )

    case 'KONDISI_SHOWROOM':
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Jumlah Stock *</label>
              <input
                disabled
                value="18"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Penjualan Bulan Ini *</label>
              <input
                disabled
                value="7"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold text-slate-700"
              />
            </div>
          </div>
          {[
            'Issue Terkait Digiasha',
            'Issue Internal Mitra / Keuangan',
            'Info Kompetitor / Financing Lain',
          ].map((label) => (
            <div key={label} className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700">{label}</label>
                <span className="text-[10px] text-slate-500 flex items-center gap-1">
                  <input type="checkbox" disabled /> Tidak Ada Informasi
                </span>
              </div>
              <div className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-400">
                Catat temuan / kondisi di lapangan...
              </div>
            </div>
          ))}
        </div>
      )

    case 'FASILITAS_AKTIF':
      return (
        <div className="space-y-2.5 text-xs">
          <p className="text-[11px] text-slate-500">
            Menampilkan seluruh unit <strong>LIVE / EXPIRED</strong> milik mitra terpilih untuk
            pemeriksaan fisik &amp; GPS:
          </p>
          {[
            { nopol: 'B 1234 ABC', unit: 'Toyota Avanza 1.5 G AT 2022', status: 'LIVE', checked: true },
            { nopol: 'B 9876 XYZ', unit: 'Honda Brio RS CVT 2021', status: 'EXPIRED', checked: false },
          ].map((u) => (
            <div
              key={u.nopol}
              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Car className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900 truncate">
                    {u.nopol} •{' '}
                    <span
                      className={
                        u.status === 'EXPIRED' ? 'text-rose-600' : 'text-emerald-600'
                      }
                    >
                      {u.status}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{u.unit}</p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 flex items-center gap-1 ${
                  u.checked
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-indigo-600 text-white'
                }`}
              >
                {u.checked ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> Sudah Dicek
                  </>
                ) : (
                  'Cek Unit'
                )}
              </span>
            </div>
          ))}
        </div>
      )

    case 'BUKTI_LAPANGAN':
      return (
        <div className="space-y-3 text-xs">
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-800 font-bold">
              <MapPin className="h-4 w-4" />
              <span>Kunci Titik Koordinat GPS (Wajib)</span>
            </div>
            <span className="font-mono text-[10px] text-emerald-700">-6.175392, 106.827153</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-xl border-2 border-dashed border-teal-300 bg-teal-50/40 text-center space-y-1">
              <Camera className="h-5 w-5 mx-auto text-teal-600" />
              <p className="font-bold text-teal-900">Selfie Kunjungan (Kamera) *</p>
              <p className="text-[10px] text-slate-500">Live camera via Native Adapter</p>
            </div>
            <div className="p-3.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 text-center space-y-1">
              <Upload className="h-5 w-5 mx-auto text-slate-500" />
              <p className="font-bold text-slate-700">Foto/Video Tambahan</p>
              <p className="text-[10px] text-slate-500">Multi-upload bukti pendukung</p>
            </div>
          </div>
        </div>
      )

    default:
      return (
        <p className="text-xs text-slate-500">
          Segmen sistem terintegrasi langsung dengan modul inti Digi-Action.
        </p>
      )
  }
}

export function SegmentPreviewModal({ segment, onClose }: SegmentPreviewModalProps) {
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, unknown>>({})

  if (!segment) return null

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-xl max-h-[88dvh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`text-[9px] font-extrabold px-2 py-0.5 rounded uppercase ${
                  segment.segment_type === 'CORE'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/40'
                }`}
              >
                {segment.segment_type === 'CORE' ? 'CORE SEGMENT' : 'CUSTOM NO-CODE'}
              </span>
              <span className="font-mono text-[10px] text-slate-400 truncate">
                {segment.segment_code}
              </span>
            </div>
            <h4 className="font-bold text-sm mt-1 flex items-center gap-1.5 truncate">
              <Eye className="h-4 w-4 text-teal-400 shrink-0" />
              <span className="truncate">Preview Form: {segment.title}</span>
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer shrink-0"
            aria-label="Tutup preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Info Banner */}
        <div className="px-4 py-2.5 bg-teal-50 border-b border-teal-100 flex items-center gap-2 text-[11px] text-teal-800 shrink-0">
          <Sparkles className="h-3.5 w-3.5 text-teal-600 shrink-0" />
          <span>
            Mode Preview — tampilan ini menggambarkan bentuk blok form saat diisi petugas di{' '}
            <strong>/visit_dynamic</strong>. Data tidak akan disimpan.
          </span>
        </div>

        {/* Preview Body */}
        <div className="flex-1 overflow-y-auto p-4 bg-slate-100/80">
          {segment.segment_type === 'CUSTOM' ? (
            segment.segment_mode === 'facility_list' ? (
              <CustomFacilitySegmentRenderer
                key={segment.segment_code}
                segment={segment}
                values={previewAnswers}
                onChange={(next) => setPreviewAnswers(next)}
              />
            ) : (
              <CustomSegmentRenderer
                key={segment.segment_code}
                segment={segment}
                values={previewAnswers}
                onChange={(next) => setPreviewAnswers(next)}
              />
            )
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 space-y-3">
              <div className="border-b border-slate-100 pb-2">
                <h5 className="font-extrabold text-xs sm:text-sm text-slate-900">
                  {segment.title}
                </h5>
                {segment.description && (
                  <p className="text-[11px] text-slate-500 mt-0.5">{segment.description}</p>
                )}
              </div>
              <CoreSegmentPreviewBody code={segment.segment_code} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-white pb-safe flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            Tutup Preview
          </button>
        </div>
      </div>
    </div>
  )
}
