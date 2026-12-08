import { Camera, CheckCircle2, RotateCw, X } from 'lucide-react'
import { useState } from 'react'
import type { UnitCheckFormState } from '@/features/fac-visit/types'
import { capturePhoto } from '@/lib/native'

interface UnitCheckModalProps {
  unit: UnitCheckFormState
  onSave: (updated: UnitCheckFormState) => void
  onClose: () => void
}

const INFO_UNIT_OPTIONS = [
  'Unit Ready di Showroom',
  'Unit Sedang Test Drive',
  'Unit di Bengkel / Salon',
  'Unit Dipinjam / Dipakai Owner',
  'Unit Sudah Terjual (Menunggu Pelunasan)',
  'Unit Pindah Lokasi / Titip Showroom Lain',
  'Indikasi Penggelapan / Tidak Kooperatif',
]

const KOMITMEN_OPTIONS = [
  'Tidak Ada',
  'Janji Bayar Penuh (Lunas)',
  'Janji Bayar Cicilan / Sebagian',
  'Proses Take Over / Jual Unit',
  'Serahkan Unit (Voluntary Surrender)',
  'Minta Restrukturisasi / Perpanjangan',
]

export function UnitCheckModal({ unit, onSave, onClose }: UnitCheckModalProps) {
  const [terlihat, setTerlihat] = useState<'Ya' | 'Tidak'>(unit.terlihat)
  const [fotoUrl, setFotoUrl] = useState<string | null>(unit.foto_unit_data_url)
  const [indikasi, setIndikasi] = useState(unit.indikasi)
  const [gpsMatch, setGpsMatch] = useState<'Ya' | 'Tidak'>(unit.gps_match)
  const [infoUnit, setInfoUnit] = useState<string[]>(unit.info_unit)
  const [komitmen, setKomitmen] = useState(unit.komitmen || 'Tidak Ada')
  const [tglKomitmen, setTglKomitmen] = useState(unit.tgl_komitmen)
  const [ovdPlan, setOvdPlan] = useState(unit.ovd_plan)
  const [capturing, setCapturing] = useState(false)

  const needsKomitmen = unit.is_ovd || unit.is_h3_jto

  async function handleTakePhoto() {
    setCapturing(true)
    try {
      const res = await capturePhoto({ facingMode: 'environment' })
      if (res?.previewUrl) setFotoUrl(res.previewUrl)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengambil foto unit')
    } finally {
      setCapturing(false)
    }
  }

  function toggleInfoTag(tag: string) {
    setInfoUnit((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    )
  }

  function handleSave() {
    if (terlihat === 'Ya' && !fotoUrl) {
      alert('Wajib mengambil Foto Fisik Unit melalui kamera jika unit terlihat!')
      return
    }
    if (terlihat === 'Tidak' && !indikasi.trim()) {
      alert('Mohon isi indikasi / alasan mengapa unit tidak terlihat!')
      return
    }
    onSave({
      ...unit,
      is_checked: true,
      terlihat,
      foto_unit_data_url: terlihat === 'Ya' ? fotoUrl : null,
      indikasi: terlihat === 'Tidak' ? indikasi.trim() : '',
      gps_match: gpsMatch,
      info_unit: infoUnit,
      komitmen,
      tgl_komitmen: komitmen !== 'Tidak Ada' ? tglKomitmen : '',
      ovd_plan: unit.is_ovd ? ovdPlan.trim() : '',
    })
  }

  const badgeCls = unit.is_ovd
    ? 'bg-red-500 text-white'
    : unit.is_h3_jto
      ? 'bg-amber-500 text-white'
      : unit.is_expired_gps
        ? 'bg-purple-500 text-white'
        : 'bg-emerald-500 text-white'
  const badgeText = unit.is_ovd
    ? `OVERDUE ${unit.overdue_days} HR`
    : unit.is_h3_jto
      ? 'H-3 JTO'
      : unit.is_expired_gps
        ? 'EXPIRED • GPS'
        : 'LANCAR'

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm leading-tight">{unit.nopol}</h4>
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${badgeCls}`}>
                {badgeText}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {unit.unit} • {unit.no_fasilitas}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/75 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 flex-1 overflow-y-auto space-y-3.5 text-xs">
          {/* Apakah Unit Terlihat */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Apakah Unit Terlihat ? <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Ya', 'Tidak'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setTerlihat(opt)}
                  className={`py-2.5 rounded-xl border font-bold text-xs transition cursor-pointer ${
                    terlihat === opt
                      ? opt === 'Ya'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {opt === 'Ya' ? 'Ya, Terlihat' : 'Tidak Terlihat'}
                </button>
              ))}
            </div>
          </div>

          {/* Foto Fisik Unit (jika Terlihat = Ya) */}
          {terlihat === 'Ya' ? (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Foto Fisik Unit <span className="text-red-500">* (Kamera)</span>
              </label>
              {!fotoUrl ? (
                <button
                  type="button"
                  disabled={capturing}
                  onClick={handleTakePhoto}
                  className="w-full border-2 border-dashed border-slate-300 rounded-xl p-4 text-center hover:bg-slate-50 transition cursor-pointer"
                >
                  <Camera className="h-6 w-6 text-slate-400 mx-auto mb-1" />
                  <span className="text-xs font-semibold text-slate-700 block">
                    {capturing ? 'Membuka Kamera...' : 'Buka Kamera & Ambil Foto Fisik Unit'}
                  </span>
                </button>
              ) : (
                <div className="space-y-2">
                  <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-900">
                    <img
                      src={fotoUrl}
                      alt="Foto Fisik Unit"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Foto Fisik Siap
                    </span>
                    <button
                      type="button"
                      onClick={handleTakePhoto}
                      className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="h-3 w-3" /> Ambil Ulang
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Indikasi / Keterangan Unit Tidak Terlihat <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={2}
                value={indikasi}
                onChange={(e) => setIndikasi(e.target.value)}
                placeholder="Misal: Unit sedang test drive / dipinjam / sudah terjual..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs outline-none focus:bg-white focus:border-slate-800"
              />
            </div>
          )}

          {/* GPS Sesuai Real Unit */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Apakah Lokasi GPS Sesuai Real Unit ?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Ya', 'Tidak'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setGpsMatch(opt)}
                  className={`py-2 rounded-xl border font-bold text-xs transition cursor-pointer ${
                    gpsMatch === opt
                      ? opt === 'Ya'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-amber-600 text-white border-amber-600'
                      : 'bg-slate-50 text-slate-700 border-slate-300'
                  }`}
                >
                  {opt === 'Ya' ? 'Ya, Sesuai' : 'Tidak Sesuai'}
                </button>
              ))}
            </div>
          </div>

          {/* Info Status Fasilitas (Multi-tag) */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1.5">
              Info Status Fasilitas (Bisa Pilih Lebih Dari 1):
            </label>
            <div className="flex flex-wrap gap-1.5">
              {INFO_UNIT_OPTIONS.map((tag) => {
                const active = infoUnit.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleInfoTag(tag)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Komitmen Pembayaran & OVD Plan (khusus OVD atau H-3 JTO) */}
          {needsKomitmen && (
            <div className="space-y-3 pt-2 border-t border-amber-200">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Komitmen Pembayaran:
                </label>
                <select
                  value={komitmen}
                  onChange={(e) => setKomitmen(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800"
                >
                  {KOMITMEN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {komitmen !== 'Tidak Ada' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal Komitmen:
                  </label>
                  <input
                    type="date"
                    value={tglKomitmen}
                    onChange={(e) => setTglKomitmen(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-bold text-slate-800"
                  />
                </div>
              )}

              {unit.is_ovd && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Plan Penyelesaian OVD:
                  </label>
                  <textarea
                    rows={2}
                    value={ovdPlan}
                    onChange={(e) => setOvdPlan(e.target.value)}
                    placeholder="Jelaskan rencana penyelesaian keterlambatan..."
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs outline-none focus:bg-white focus:border-slate-800"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-slate-200 bg-slate-50 flex gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-1/3 py-2.5 bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-2/3 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs shadow cursor-pointer"
          >
            Simpan Checklist Unit
          </button>
        </div>
      </div>
    </div>
  )
}
