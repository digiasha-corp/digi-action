import { Banknote, Landmark } from 'lucide-react'
import {
  formatRupiahDisplay,
  formatRupiahInputVal,
  parseRupiahInput,
  type TxBenefitSnapshot,
} from '@/features/personalia/components/transaction/types'

interface TxBenefitSubformProps {
  prev: TxBenefitSnapshot
  value: TxBenefitSnapshot
  onChange: (next: TxBenefitSnapshot) => void
}

const ALLOWANCE_FIELDS: { key: keyof TxBenefitSnapshot; label: string }[] = [
  { key: 'allowJabatan', label: 'Tunj. Jabatan' },
  { key: 'allowTransport', label: 'Tunj. Transport' },
  { key: 'allowKomunikasi', label: 'Tunj. Komunikasi' },
  { key: 'allowTempatTinggal', label: 'Tunj. Tempat Tinggal' },
  { key: 'allowPenempatan', label: 'Tunj. Penempatan' },
  { key: 'allowKemahalan', label: 'Tunj. Kemahalan' },
  { key: 'allowMakan', label: 'Tunj. Makan' },
  { key: 'allowKhusus', label: 'Tunj. Khusus' },
  { key: 'allowInsentif', label: 'Tunj. Insentif' },
]

export function TxBenefitSubform({ prev, value, onChange }: TxBenefitSubformProps) {
  function setNumericField(key: keyof TxBenefitSnapshot, raw: string) {
    onChange({ ...value, [key]: parseRupiahInput(raw) })
  }

  return (
    <div className="p-3.5 bg-white border-2 border-emerald-200 rounded-2xl space-y-3">
      <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
        <Banknote className="h-4 w-4 text-emerald-600" />
        i. Penyesuaian Remunerasi &amp; Benefit (Format #,##0)
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {/* Kolom Kiri: Benefit Sebelumnya (Aktif) */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
          <span className="text-[10px] font-bold text-slate-500 uppercase block">
            Benefit Sebelumnya (Aktif)
          </span>

          <div className="pb-2 border-b border-slate-200">
            <span className="text-slate-500 text-[10px] block mb-0.5">Periode Penggajian:</span>
            <span className="font-semibold text-indigo-700 text-xs">
              {prev.periodType || 'NA'}
            </span>
          </div>

          <div className="pb-2 border-b border-slate-200">
            <span className="text-slate-500 text-[10px] block mb-0.5">Skema PPh:</span>
            <span className="font-semibold text-indigo-700 text-xs">
              {prev.pphScheme || 'NA'}
            </span>
          </div>

          <div>
            <span className="text-slate-500 text-[10px]">Gaji Pokok:</span>
            <span className="font-bold font-mono text-slate-800 block text-xs">
              {formatRupiahDisplay(prev.basicSalary)}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {ALLOWANCE_FIELDS.map((f) => (
              <div key={f.key}>
                <span className="text-slate-500 text-[10px] block">{f.label}:</span>
                <span className="font-mono block">{formatRupiahDisplay(Number(prev[f.key]))}</span>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200">
            <span className="text-slate-500 text-[10px] block mb-0.5">
              Rekening Payroll Sebelumnya:
            </span>
            <span className="font-bold text-slate-800 text-xs block">{prev.bankName || 'NA'}</span>
            <span className="font-mono text-[10px] text-slate-500 block">
              {prev.bankAccount
                ? `${prev.bankAccount}${prev.bankHolder ? ` (a/n ${prev.bankHolder})` : ''}`
                : 'NA'}
            </span>
          </div>

          <div className="pt-2 border-t border-slate-200">
            <span className="text-slate-500 text-[10px] block mb-1">
              Kepesertaan BPJS Sebelumnya:
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`px-2 py-0.5 rounded-md font-semibold text-[10px] border ${
                  !prev.hasBpjsInfo
                    ? 'bg-slate-200 text-slate-600 border-slate-300'
                    : prev.applyBpjsKes
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-slate-200 text-slate-600 border-slate-300'
                }`}
              >
                {!prev.hasBpjsInfo
                  ? 'Kes: NA'
                  : prev.applyBpjsKes
                    ? 'Kes: Aktif'
                    : 'Kes: Tidak Aktif'}
              </span>
              <span
                className={`px-2 py-0.5 rounded-md font-semibold text-[10px] border ${
                  !prev.hasBpjsInfo
                    ? 'bg-slate-200 text-slate-600 border-slate-300'
                    : prev.applyBpjsTk
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-slate-200 text-slate-600 border-slate-300'
                }`}
              >
                {!prev.hasBpjsInfo
                  ? 'TK: NA'
                  : prev.applyBpjsTk
                    ? 'TK: Aktif'
                    : 'TK: Tidak Aktif'}
              </span>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Benefit Perubahan Baru (Rp) */}
        <div className="p-3 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-2">
          <span className="text-[10px] font-bold text-emerald-800 uppercase block">
            Benefit Perubahan Baru (Rp)
          </span>

          <div>
            <label className="block text-[10px] font-semibold text-emerald-900 mb-0.5">
              Gaji Pokok Baru: <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="0"
              value={
                value.basicSalary > 0 ? formatRupiahInputVal(String(value.basicSalary)) : ''
              }
              onChange={(e) => setNumericField('basicSalary', e.target.value)}
              className="w-full bg-white border border-emerald-300 rounded-lg p-1.5 font-mono font-bold text-emerald-900 outline-none text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            {ALLOWANCE_FIELDS.map((f) => {
              const numVal = Number(value[f.key])
              return (
                <div key={f.key}>
                  <label className="block text-[9px] font-semibold text-slate-700">
                    {f.label}:
                  </label>
                  <input
                    type="text"
                    placeholder="0"
                    value={numVal > 0 ? formatRupiahInputVal(String(numVal)) : ''}
                    onChange={(e) => setNumericField(f.key, e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-1 font-mono text-xs"
                  />
                </div>
              )
            })}
          </div>

          <div className="flex items-center gap-3 pt-2 border-t border-emerald-200/80">
            <div className="flex-1">
              <label className="block text-[10px] font-semibold text-emerald-900 mb-1">
                Periode Penggajian: <span className="text-rose-500">*</span>
              </label>
              <select
                value={value.periodType}
                onChange={(e) => onChange({ ...value, periodType: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
              >
                <option value="">-- Pilih Periode --</option>
                <option value="1-30">1-30</option>
                <option value="16-15">16-15</option>
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-[10px] font-semibold text-emerald-900 mb-1">
                Skema PPh:
              </label>
              <select
                value={value.pphScheme}
                onChange={(e) => onChange({ ...value, pphScheme: e.target.value })}
                className="w-full bg-white border border-slate-300 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-500"
              >
                <option value="">-- Pilih Skema PPh --</option>
                <option value="Not Set">Not Set</option>
                <option value="Net">Net</option>
                <option value="Gross">Gross</option>
                <option value="Gross Up">Gross Up</option>
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-emerald-200/80 space-y-1.5">
            <span className="text-[9px] font-bold text-slate-600 uppercase flex items-center gap-1">
              <Landmark className="h-3 w-3 text-emerald-600" />
              Rekening Bank Payroll:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
              <div>
                <label className="block text-[9px] font-semibold text-slate-700 mb-0.5">
                  Nama Bank:
                </label>
                <input
                  type="text"
                  value={value.bankName}
                  onChange={(e) =>
                    onChange({ ...value, bankName: e.target.value.toUpperCase() })
                  }
                  placeholder="BCA / Mandiri / BNI"
                  className="w-full bg-white border border-slate-300 rounded-lg p-1 text-xs font-semibold text-slate-800 outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-[9px] font-semibold text-slate-700 mb-0.5">
                  Atas Nama (A.n):
                </label>
                <input
                  type="text"
                  value={value.bankHolder}
                  onChange={(e) =>
                    onChange({ ...value, bankHolder: e.target.value.toUpperCase() })
                  }
                  placeholder="Nama Pemilik Rekening"
                  className="w-full bg-white border border-slate-300 rounded-lg p-1 text-xs font-semibold text-slate-800 outline-none uppercase"
                />
              </div>
              <div>
                <label className="block text-[9px] font-semibold text-slate-700 mb-0.5">
                  Nomor Rekening:
                </label>
                <input
                  type="text"
                  value={value.bankAccount}
                  onChange={(e) =>
                    onChange({ ...value, bankAccount: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="1234567890"
                  className="w-full bg-white border border-slate-300 rounded-lg p-1 text-xs font-mono font-bold text-slate-800 outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-emerald-200/80">
            <span className="block text-[9px] font-bold text-slate-600 uppercase mb-1">
              Kepesertaan BPJS:
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer p-1.5 bg-white border border-slate-200 rounded-lg hover:border-emerald-400">
                <input
                  type="checkbox"
                  checked={value.applyBpjsKes}
                  onChange={(e) => onChange({ ...value, applyBpjsKes: e.target.checked })}
                  className="rounded accent-emerald-600"
                />
                <span className="font-semibold text-[10px]">BPJS Kesehatan</span>
              </label>
              <label className="flex items-center space-x-1.5 text-xs text-slate-700 cursor-pointer p-1.5 bg-white border border-slate-200 rounded-lg hover:border-emerald-400">
                <input
                  type="checkbox"
                  checked={value.applyBpjsTk}
                  onChange={(e) => onChange({ ...value, applyBpjsTk: e.target.checked })}
                  className="rounded accent-emerald-600"
                />
                <span className="font-semibold text-[10px]">BPJS Ketenagakerjaan</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
