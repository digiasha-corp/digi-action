import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  Scale,
  Store,
  X,
} from 'lucide-react'
import {
  calculateUnitUrgency,
  isDateToday,
  isUnitNearJTO,
} from '@/features/fac-visit/services/facMasterService'
import type { ComputedDealerPriority } from '@/features/fac-visit/types'

const URGENCY_BADGE: Record<string, string> = {
  'Sangat Penting': 'bg-red-100 text-red-700 border-red-200',
  Penting: 'bg-orange-100 text-orange-700 border-orange-200',
  Moderat: 'bg-amber-100 text-amber-700 border-amber-200',
  Normal: 'bg-slate-100 text-slate-600 border-slate-200',
}

export function PriorityCriteriaModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3.5 bg-amber-600 text-white flex justify-between items-center shrink-0">
          <div className="flex items-center space-x-2">
            <Scale className="h-4 w-4" />
            <h4 className="font-bold text-xs">Parameter &amp; Kriteria Urgensi Visit</h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto space-y-3.5 text-xs flex-1">
          <div className="space-y-1.5">
            <h5 className="font-bold text-slate-900 uppercase text-[11px] flex items-center gap-1.5">
              <Car className="h-3.5 w-3.5 text-amber-600" />
              <span>1. Kriteria Fasilitas / Unit</span>
            </h5>
            <div className="space-y-1 text-[11px] text-slate-600">
              <p className="p-1.5 bg-red-50 border border-red-200 rounded-lg">
                <strong className="text-red-700">Sangat Penting:</strong> Concern &apos;Sangat
                Penting&apos; | Aging Visit &gt; 21 hr | GPS Offline/Pelepasan/Pindah/Geser |
                Fasilitas OVD 3, 6, 9 hr | Fasilitas OVD &gt; 11 hr &amp; Aging Visit &gt; 3 hr.
              </p>
              <p className="p-1.5 bg-orange-50 border border-orange-200 rounded-lg">
                <strong className="text-orange-700">Penting:</strong> Concern &apos;Penting&apos; |
                Aging Visit &gt; 14 hr | Baterai GPS Lemah | Kontrak Expired (GPS Belum Dilepas) |
                Kontrak Live (GPS Belum Pasang) | H-3 JTO &amp; Aging Visit &gt; 4 hr.
              </p>
              <p className="p-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                <strong className="text-amber-700">Moderat:</strong> Concern &apos;Moderat&apos; |
                Aging Visit &gt; 7 hr | Aging Maintenance GPS &gt; 30 hr.
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <h5 className="font-bold text-slate-900 uppercase text-[11px] flex items-center gap-1.5">
              <Store className="h-3.5 w-3.5 text-amber-600" />
              <span>2. Kriteria Mitra / Showroom</span>
            </h5>
            <div className="space-y-1 text-[11px] text-slate-600">
              <p className="p-1.5 bg-red-50 border border-red-200 rounded-lg">
                <strong className="text-red-700">Sangat Penting:</strong> Concern Mitra &apos;Sangat
                Penting&apos; | Aging Visit Mitra &ge; 61 hr.
              </p>
              <p className="p-1.5 bg-orange-50 border border-orange-200 rounded-lg">
                <strong className="text-orange-700">Penting:</strong> Concern Mitra
                &apos;Penting&apos; | Aging Visit Mitra &ge; 31 hr.
              </p>
              <p className="p-1.5 bg-amber-50 border border-amber-200 rounded-lg">
                <strong className="text-amber-700">Moderat:</strong> Concern Mitra
                &apos;Moderat&apos; | Aging Visit Mitra &ge; 21 hr | New Mitra (Belum Ada Visit).
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <h5 className="font-bold text-slate-900 uppercase text-[11px] flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>3. Kriteria Done / Clear Parameter</span>
            </h5>
            <div className="space-y-1 text-[11px] text-slate-600">
              <p className="p-1.5 bg-emerald-50 border border-emerald-200 rounded-lg">
                <strong className="text-emerald-800">Concern Mitra / Aging Visit Mitra:</strong>{' '}
                Done ketika <strong>Lokasi Kunjungan = &quot;Showroom&quot;</strong> ATAU{' '}
                <strong>Bertemu Siapa = &quot;Owner&quot;</strong>.
              </p>
              <p className="p-1.5 bg-teal-50 border border-teal-200 rounded-lg">
                <strong className="text-teal-800">New Mitra:</strong> Done ketika segmen{' '}
                <strong>Validasi Onboarding</strong> keduanya (<strong>Visit Lokasi Rumah</strong>{' '}
                &amp; <strong>Visit Lokasi Showroom</strong>) sudah terisi lengkap.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function MitraDetailModal({
  dealer,
  onClose,
}: {
  dealer: ComputedDealerPriority
  onClose: () => void
}) {
  const pillCls =
    dealer.mitraLevel === 'Sangat Penting'
      ? 'bg-red-600 text-white'
      : dealer.mitraLevel === 'Penting'
        ? 'bg-orange-600 text-white'
        : dealer.mitraLevel === 'Moderat'
          ? 'bg-amber-500 text-white'
          : 'bg-slate-200 text-slate-700'

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div>
            <h4 className="font-bold text-sm">{dealer.dealer_name}</h4>
            <p className="text-[11px] text-slate-300">
              {dealer.aging_visit_mitra || 0} Hari Sejak Kunjungan Terakhir
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
            <span className="font-semibold text-slate-600">Level Urgensi Mitra:</span>
            <span className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase ${pillCls}`}>
              {dealer.mitraLevel}
            </span>
          </div>

          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
            <span className="text-[10px] font-bold text-amber-900 uppercase block">
              Pemicu Sistem Mitra
            </span>
            <p className="text-xs font-medium text-amber-950">{dealer.mitraReason}</p>
          </div>

          {dealer.dealer_concern && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
              <span className="text-[10px] font-bold text-rose-800 uppercase block">
                Instruksi Concern Supervisor ({dealer.dealer_concern.urgency})
              </span>
              <p className="text-xs font-semibold text-rose-950">
                &ldquo;{dealer.dealer_concern.note}&rdquo;
              </p>
            </div>
          )}
        </div>

        <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  )
}

export function FacilityDetailModal({
  dealer,
  onClose,
}: {
  dealer: ComputedDealerPriority
  onClose: () => void
}) {
  const eligibleUnits = dealer.units
    .map((u) => ({ unit: u, evalRes: calculateUnitUrgency(u), visited: isDateToday(u.last_visit_date) }))
    .filter((item) => item.evalRes.score > 0)
    .sort((a, b) => {
      if (a.visited !== b.visited) return a.visited ? 1 : -1
      return b.evalRes.score - a.evalRes.score
    })

  const pendingCount = eligibleUnits.filter((x) => !x.visited).length

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <h4 className="font-bold text-sm truncate">Fasilitas: {dealer.dealer_name}</h4>
            <p className="text-[11px] text-slate-300">
              Total {eligibleUnits.length} Unit Prioritas ({pendingCount} Belum FU •{' '}
              {dealer.cabang || '-'})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2.5 flex-1 text-xs">
          {eligibleUnits.length === 0 ? (
            <div className="p-6 text-center text-slate-400">
              Tidak ada unit dengan status prioritas atau concern aktif pada mitra ini.
            </div>
          ) : (
            eligibleUnits.map(({ unit: u, evalRes, visited }) => (
              <div
                key={u.no_fasilitas || u.nopol}
                className={`p-3 rounded-xl border space-y-2 ${
                  visited ? 'border-emerald-200 bg-emerald-50/20' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center space-x-1.5 flex-wrap">
                      <span className="font-bold text-slate-900">{u.nopol}</span>
                      <span className="text-[10px] text-purple-700 font-mono font-semibold px-1 py-0.5 bg-purple-50 rounded border border-purple-200">
                        {u.no_fasilitas || '-'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">{u.unit}</p>
                  </div>
                  <div className="flex flex-col items-end space-y-1 shrink-0">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded border ${
                        URGENCY_BADGE[evalRes.level] || URGENCY_BADGE.Normal
                      }`}
                    >
                      {evalRes.level}
                    </span>
                    <span
                      className={`text-[8px] font-bold px-1.5 py-0.5 rounded-md border inline-flex items-center gap-1 ${
                        visited
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {visited ? (
                        <>
                          <CheckCircle2 className="h-2.5 w-2.5" /> Sudah FU Hari Ini
                        </>
                      ) : (
                        <>
                          <Clock className="h-2.5 w-2.5" /> Belum FU
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-500 pt-1 border-t border-slate-100">
                  <div>
                    GPS: <strong className="text-slate-700">{u.gps_status || 'Normal'}</strong>
                  </div>
                  <div>
                    Aging Visit:{' '}
                    <strong className="text-slate-700">{u.aging_visit_unit || 0} hr</strong>
                  </div>
                  <div>
                    Lifetime: <strong className="text-slate-700">{u.lifetime_days || 0} hr</strong>
                  </div>
                  <div>
                    Status OVD:{' '}
                    <strong className="text-slate-700">
                      {isUnitNearJTO(u)
                        ? 'H-3 JTO'
                        : Number(u.overdue_days || 0) > 0
                          ? `OVD ${u.overdue_days} hr`
                          : 'Lancar'}
                    </strong>
                  </div>
                </div>

                <div className="p-2 bg-amber-50/80 rounded-xl border border-amber-200 space-y-1">
                  <div className="text-[10px] font-bold text-amber-950 flex items-center gap-1 border-b border-amber-200/60 pb-1">
                    <AlertTriangle className="h-3 w-3 text-amber-600" />
                    <span>Pemicu &amp; Concern Unit ({evalRes.triggers.length}):</span>
                  </div>
                  {evalRes.triggers.map((trg, idx) => (
                    <div key={idx} className="text-[10px] flex items-start space-x-1.5 leading-snug">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[8px] font-bold border shrink-0 ${
                          URGENCY_BADGE[trg.level] || URGENCY_BADGE.Normal
                        }`}
                      >
                        {trg.level}
                      </span>
                      <span className="text-slate-800 font-medium">{trg.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
