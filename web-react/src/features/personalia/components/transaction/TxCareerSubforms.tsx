import { Calculator, Sparkles, UserCheck } from 'lucide-react'
import type {
  JobPosition,
  MasterLevel,
  OrgUnit,
  OrgWorkLocation,
} from '@/features/organization/types'

export interface TxCareerSubformsProps {
  isPenerimaan: boolean
  isTetap: boolean
  isKontrak: boolean
  isRotasi: boolean
  isPromosi: boolean
  isDemosi: boolean
  isMutasi: boolean
  // Master lists
  workLocs: OrgWorkLocation[]
  units: OrgUnit[]
  positions: JobPosition[]
  levels: MasterLevel[]
  // Current employee display values
  prevPositionName: string
  prevLevelId: string
  prevLevelDisplay: string
  prevLocationDisplay: string
  prevUnitDisplay: string
  tetapCalcEndLabel: string
  // Subform A: Penerimaan
  penerimaanWorkLocId: string
  setPenerimaanWorkLocId: (v: string) => void
  penerimaanUnitId: string
  setPenerimaanUnitId: (v: string) => void
  penerimaanPositionId: string
  setPenerimaanPositionId: (v: string) => void
  penerimaanJoinDate: string
  setPenerimaanJoinDate: (v: string) => void
  penerimaanStatus: string
  setPenerimaanStatus: (v: string) => void
  penerimaanContractNo: string
  setPenerimaanContractNo: (v: string) => void
  penerimaanContractStart: string
  setPenerimaanContractStart: (v: string) => void
  penerimaanContractEnd: string
  setPenerimaanContractEnd: (v: string) => void
  // Subform B: Tetap
  tetapContractNo: string
  setTetapContractNo: (v: string) => void
  tetapContractStart: string
  setTetapContractStart: (v: string) => void
  // Subform C/D: Kontrak
  kontrakContractNo: string
  setKontrakContractNo: (v: string) => void
  kontrakContractStart: string
  setKontrakContractStart: (v: string) => void
  kontrakContractEnd: string
  setKontrakContractEnd: (v: string) => void
  // Subform E: Rotasi
  rotasiNewPosId: string
  setRotasiNewPosId: (v: string) => void
  // Subform F: Promosi
  promosiNewLvlId: string
  setPromosiNewLvlId: (v: string) => void
  promosiNewPosId: string
  setPromosiNewPosId: (v: string) => void
  // Subform G: Demosi
  demosiNewLvlId: string
  setDemosiNewLvlId: (v: string) => void
  demosiNewPosId: string
  setDemosiNewPosId: (v: string) => void
  // Subform H: Mutasi
  mutasiNewLocId: string
  setMutasiNewLocId: (v: string) => void
  mutasiNewUnitId: string
  setMutasiNewUnitId: (v: string) => void
}

export function TxCareerSubforms(p: TxCareerSubformsProps) {
  const activePositions = p.positions.filter((pos) => pos.is_active !== false)
  const activeLevels = p.levels
    .filter((l) => l.is_active !== false)
    .slice()
    .sort((a, b) => Number(a.bobot_level ?? 99) - Number(b.bobot_level ?? 99))

  const currentLvlObj = p.prevLevelId
    ? p.levels.find((l) => l.id_level === p.prevLevelId)
    : undefined
  const currentBobot = currentLvlObj ? Number(currentLvlObj.bobot_level) : Number.NaN

  // Promosi = bobot lebih tinggi (> currentBobot), Demosi = bobot lebih rendah (< currentBobot)
  const promosiLevels = !Number.isNaN(currentBobot)
    ? activeLevels.filter((l) => Number(l.bobot_level) > currentBobot)
    : activeLevels
  const demosiLevels = !Number.isNaN(currentBobot)
    ? activeLevels.filter((l) => Number(l.bobot_level) < currentBobot)
    : activeLevels

  const matchUnitToLocation = (unitWorkLoc: string | null | undefined, selectedLocId: string) => {
    if (!selectedLocId) return true
    if (!unitWorkLoc) return false
    if (unitWorkLoc === selectedLocId) return true
    const locObj = p.workLocs.find((l) => l.id_work_location === selectedLocId)
    return Boolean(locObj && unitWorkLoc.toLowerCase() === locObj.nama_lokasi.toLowerCase())
  }

  // Cascade filter Penerimaan
  const penerimaanUnits = p.penerimaanWorkLocId
    ? p.units.filter((u) => matchUnitToLocation(u.work_location_id, p.penerimaanWorkLocId))
    : p.units
  const penerimaanPositionsFiltered = p.penerimaanUnitId
    ? activePositions.filter((pos) => !pos.unit_id || pos.unit_id === p.penerimaanUnitId)
    : activePositions
  const penerimaanPositions =
    penerimaanPositionsFiltered.length > 0 ? penerimaanPositionsFiltered : activePositions

  // Cascade filter Promosi & Demosi jabatan by level
  const promosiPositionsFiltered = p.promosiNewLvlId
    ? activePositions.filter((pos) => pos.level_id === p.promosiNewLvlId)
    : activePositions
  const promosiPositions =
    promosiPositionsFiltered.length > 0 ? promosiPositionsFiltered : activePositions

  const demosiPositionsFiltered = p.demosiNewLvlId
    ? activePositions.filter((pos) => pos.level_id === p.demosiNewLvlId)
    : activePositions
  const demosiPositions =
    demosiPositionsFiltered.length > 0 ? demosiPositionsFiltered : activePositions

  // Cascade filter Mutasi unit by location
  const mutasiUnits = p.mutasiNewLocId
    ? p.units.filter((u) => matchUnitToLocation(u.work_location_id, p.mutasiNewLocId))
    : p.units

  return (
    <>
      {/* SUBFORM A: PENERIMAAN KARYAWAN */}
      {p.isPenerimaan && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-3">
          <span className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
            <UserCheck className="h-4 w-4 text-indigo-600" />
            Detail Penerimaan Karyawan Baru (New Hire)
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Penempatan (Work Location): <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.penerimaanWorkLocId}
                onChange={(e) => {
                  p.setPenerimaanWorkLocId(e.target.value)
                  p.setPenerimaanUnitId('')
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-slate-800"
              >
                <option value="">-- Pilih Lokasi Kerja --</option>
                {p.workLocs.map((l) => (
                  <option key={l.id_work_location} value={l.id_work_location}>
                    {l.nama_lokasi}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Unit Kerja: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.penerimaanUnitId}
                onChange={(e) => {
                  p.setPenerimaanUnitId(e.target.value)
                  p.setPenerimaanPositionId('')
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-slate-800"
              >
                <option value="">-- Pilih Unit Kerja --</option>
                {(penerimaanUnits.length > 0 ? penerimaanUnits : p.units).map((u) => (
                  <option key={u.id_unit} value={u.id_unit}>
                    {u.nama_unit}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jabatan: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.penerimaanPositionId}
                onChange={(e) => p.setPenerimaanPositionId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-semibold text-slate-800"
              >
                <option value="">-- Pilih Jabatan --</option>
                {penerimaanPositions.map((pos) => (
                  <option key={pos.id_position} value={pos.id_position}>
                    {pos.nama_jabatan}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tanggal Bergabung: <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={p.penerimaanJoinDate}
                onChange={(e) => p.setPenerimaanJoinDate(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Status Kepegawaian: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.penerimaanStatus}
                onChange={(e) => p.setPenerimaanStatus(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-slate-800"
              >
                <option value="Mitra Lepas">Mitra Lepas</option>
                <option value="Magang">Magang</option>
                <option value="Probation">Probation</option>
                <option value="PKWT">PKWT (Kontrak)</option>
                <option value="PKWTT">PKWTT (Tetap)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                No. Perjanjian Kerja:
              </label>
              <input
                type="text"
                value={p.penerimaanContractNo}
                onChange={(e) => p.setPenerimaanContractNo(e.target.value)}
                placeholder="PK/DIR/..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tgl Perjanjian Kerja:
              </label>
              <input
                type="date"
                value={p.penerimaanContractStart}
                onChange={(e) => p.setPenerimaanContractStart(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tgl Berakhir Kontrak:
              </label>
              <input
                type="date"
                value={p.penerimaanContractEnd}
                onChange={(e) => p.setPenerimaanContractEnd(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 text-slate-900"
              />
            </div>
          </div>

          <div className="p-2.5 bg-indigo-50 border border-indigo-200 rounded-xl text-[11px] text-indigo-900 flex items-center space-x-2">
            <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>
              NIP format <strong>MMYYXXXX</strong> akan otomatis di-generate dan diberikan kepada
              calon karyawan ini saat pengajuan transaksi disetujui.
            </span>
          </div>
        </div>
      )}

      {/* SUBFORM B: PENGANGKATAN KARYAWAN TETAP (PKWTT) */}
      {p.isTetap && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-2.5">
          <span className="text-xs font-bold text-indigo-900 block border-b border-slate-200 pb-1">
            b. Pengangkatan Karyawan Tetap (PKWTT)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                No. Perjanjian Kerja (SK Tetap): <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={p.tetapContractNo}
                onChange={(e) => p.setTetapContractNo(e.target.value)}
                placeholder="SK/PKWTT/..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tanggal Perjanjian Kerja: <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={p.tetapContractStart}
                onChange={(e) => p.setTetapContractStart(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-slate-900"
              />
            </div>
          </div>
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 space-y-0.5">
            <span className="font-bold flex items-center gap-1">
              <Calculator className="h-3.5 w-3.5" /> Perhitungan Otomatis Sistem:
            </span>
            <p>
              • Status Kepegawaian di-update menjadi: <strong>PKWTT</strong>
            </p>
            <p>
              • Tanggal Berakhir Perjanjian Kerja dihitung otomatis ke{' '}
              <strong>Ulang Tahun ke-50</strong>: <strong>{p.tetapCalcEndLabel}</strong>
            </p>
          </div>
        </div>
      )}

      {/* SUBFORM C & D: PENGANGKATAN KONTRAK & PERPANJANG KONTRAK */}
      {p.isKontrak && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-2.5">
          <span className="text-xs font-bold text-indigo-900 block border-b border-slate-200 pb-1">
            c/d. Pengangkatan / Perpanjangan Kontrak (PKWT)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                No. Perjanjian Kerja: <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={p.kontrakContractNo}
                onChange={(e) => p.setKontrakContractNo(e.target.value)}
                placeholder="PK/PKWT/..."
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-mono font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tgl Perjanjian Kerja: <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={p.kontrakContractStart}
                onChange={(e) => p.setKontrakContractStart(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tgl Berakhir Kontrak: <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={p.kontrakContractEnd}
                onChange={(e) => p.setKontrakContractEnd(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-slate-900"
              />
            </div>
          </div>
          <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900">
            • Status Kepegawaian otomatis di-update menjadi: <strong>PKWT</strong>
          </div>
        </div>
      )}

      {/* SUBFORM E: ROTASI */}
      {p.isRotasi && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-2.5">
          <span className="text-xs font-bold text-indigo-900 block border-b border-slate-200 pb-1">
            e. Rotasi (Pindah Jabatan Setara Level Sama)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">
                Jabatan Sebelumnya (Aktif):
              </label>
              <input
                type="text"
                readOnly
                value={p.prevPositionName || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jabatan Berikutnya (Level Sama): <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.rotasiNewPosId}
                onChange={(e) => p.setRotasiNewPosId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                <option value="">-- Pilih Jabatan --</option>
                {activePositions.map((pos) => (
                  <option key={pos.id_position} value={pos.id_position}>
                    {pos.nama_jabatan}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* SUBFORM F: PROMOSI */}
      {p.isPromosi && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-2.5">
          <span className="text-xs font-bold text-indigo-900 block border-b border-slate-200 pb-1">
            f. Promosi (Kenaikan Level / Golongan)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Level Sebelumnya:</label>
              <input
                type="text"
                readOnly
                value={p.prevLevelDisplay || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Level Berikutnya (Tingkat Lebih Tinggi): <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.promosiNewLvlId}
                onChange={(e) => {
                  p.setPromosiNewLvlId(e.target.value)
                  p.setPromosiNewPosId('')
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                {!Number.isNaN(currentBobot) && promosiLevels.length === 0 ? (
                  <option value="">-- Sudah di Level Tertinggi --</option>
                ) : (
                  <>
                    <option value="">-- Pilih Level Baru --</option>
                    {promosiLevels.map((l) => (
                      <option key={l.id_level} value={l.id_level}>
                        {l.id_level} - {l.nama_level}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Jabatan Sebelumnya:</label>
              <input
                type="text"
                readOnly
                value={p.prevPositionName || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jabatan Baru: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.promosiNewPosId}
                onChange={(e) => p.setPromosiNewPosId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                <option value="">-- Pilih Jabatan Baru --</option>
                {promosiPositions.map((pos) => (
                  <option key={pos.id_position} value={pos.id_position}>
                    {pos.nama_jabatan}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* SUBFORM G: DEMOSI */}
      {p.isDemosi && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-2.5">
          <span className="text-xs font-bold text-indigo-900 block border-b border-slate-200 pb-1">
            g. Demosi (Penurunan Level / Golongan)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Level Sebelumnya:</label>
              <input
                type="text"
                readOnly
                value={p.prevLevelDisplay || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Level Berikutnya (Tingkat Lebih Rendah): <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.demosiNewLvlId}
                onChange={(e) => {
                  p.setDemosiNewLvlId(e.target.value)
                  p.setDemosiNewPosId('')
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                {!Number.isNaN(currentBobot) && demosiLevels.length === 0 ? (
                  <option value="">-- Sudah di Level Terendah --</option>
                ) : (
                  <>
                    <option value="">-- Pilih Level Baru --</option>
                    {demosiLevels.map((l) => (
                      <option key={l.id_level} value={l.id_level}>
                        {l.id_level} - {l.nama_level}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">Jabatan Sebelumnya:</label>
              <input
                type="text"
                readOnly
                value={p.prevPositionName || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Jabatan Baru: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.demosiNewPosId}
                onChange={(e) => p.setDemosiNewPosId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                <option value="">-- Pilih Jabatan Baru --</option>
                {demosiPositions.map((pos) => (
                  <option key={pos.id_position} value={pos.id_position}>
                    {pos.nama_jabatan}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* SUBFORM H: MUTASI */}
      {p.isMutasi && (
        <div className="p-3.5 bg-white border-2 border-indigo-200 rounded-2xl space-y-2.5">
          <span className="text-xs font-bold text-indigo-900 block border-b border-slate-200 pb-1">
            h. Mutasi (Perpindahan Lokasi Kerja / Unit Kerja)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">
                Penempatan Sebelumnya:
              </label>
              <input
                type="text"
                readOnly
                value={p.prevLocationDisplay || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Penempatan Berikutnya: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.mutasiNewLocId}
                onChange={(e) => {
                  p.setMutasiNewLocId(e.target.value)
                  p.setMutasiNewUnitId('')
                }}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                <option value="">-- Pilih Lokasi Kerja --</option>
                {p.workLocs.map((l) => (
                  <option key={l.id_work_location} value={l.id_work_location}>
                    {l.nama_lokasi}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-slate-500 mb-1">
                Unit Kerja Sebelumnya:
              </label>
              <input
                type="text"
                readOnly
                value={p.prevUnitDisplay || 'N/A'}
                className="w-full bg-slate-100 border border-slate-300 rounded-xl p-2 font-bold text-slate-700"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Unit Kerja Berikutnya: <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={p.mutasiNewUnitId}
                onChange={(e) => p.setMutasiNewUnitId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2 font-bold text-indigo-900"
              >
                <option value="">-- Pilih Unit Baru --</option>
                {(mutasiUnits.length > 0 ? mutasiUnits : p.units).map((u) => (
                  <option key={u.id_unit} value={u.id_unit}>
                    {u.nama_unit}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
