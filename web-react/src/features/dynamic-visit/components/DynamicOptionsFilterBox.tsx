import { Filter, Sparkles } from 'lucide-react'
import { useState } from 'react'
import type { CustomFieldDef, FieldDataSource } from '@/features/dynamic-visit/types'

const DEALER_ROW_CHIPS = [
  { token: 'row.is_new_mitra', label: 'New Mitra (true/false)' },
  { token: 'row.live_units_count', label: 'Jml Unit Aktif' },
  { token: 'row.cabang', label: 'Cabang' },
  { token: 'row.area_cover', label: 'Cover Area' },
  { token: 'row.productivity', label: 'Produktivitas' },
  { token: 'row.priority_level', label: 'Level Prioritas' },
  { token: 'row.aging_visit', label: 'Aging Visit' },
  { token: 'row.has_concern', label: 'Ada Concern' },
]

const UNIT_ROW_CHIPS = [
  { token: 'row.overdue_days', label: 'Hari OVD' },
  { token: 'row.is_overdue', label: 'Sedang OVD' },
  { token: 'row.contract_status', label: 'Status Kontrak' },
  { token: 'row.has_gps', label: 'Ada GPS' },
  { token: 'row.gps_status', label: 'Status GPS' },
  { token: 'row.nopol', label: 'Nopol' },
]

interface DynamicOptionsFilterBoxProps {
  dataSource: FieldDataSource
  currentField: CustomFieldDef
  allFields: CustomFieldDef[]
  value: string
  onChange: (next: string) => void
}

export function DynamicOptionsFilterBox({
  dataSource,
  currentField,
  allFields,
  value,
  onChange,
}: DynamicOptionsFilterBoxProps) {
  const [open, setOpen] = useState(Boolean(value.trim()))

  const siblingFields = allFields.filter(
    (f) =>
      f.key !== currentField.key &&
      f.label.trim() !== '' &&
      f.type !== 'section_header' &&
      f.type !== 'info_box' &&
      f.type !== 'master_info' &&
      f.type !== 'unit_repeater',
  )

  const rowChips =
    dataSource === 'm_dealer'
      ? DEALER_ROW_CHIPS
      : dataSource === 'm_facility_unit'
        ? UNIT_ROW_CHIPS
        : []

  function insertToken(token: string) {
    onChange(`${value}${value && !value.endsWith(' ') && !value.endsWith('\n') ? ' ' : ''}${token}`)
  }

  function insertIfTemplate() {
    const firstSib = siblingFields[0]
    const firstOpt = firstSib?.options?.map((o) => o.trim()).filter(Boolean)[0] || 'Nilai A'
    const cond = firstSib ? `field.${firstSib.key} == "${firstOpt}"` : 'field.jenis_aktivitas == "New Mitra"'

    let snippet = ''
    if (dataSource === 'manual') {
      snippet = `{{#if ${cond}}}\nOpsi A1, Opsi A2\n{{else}}\nOpsi B1, Opsi B2\n{{/if}}`
    } else if (dataSource === 'm_dealer') {
      snippet = `{{#if ${cond}}}\nrow.is_new_mitra == true\n{{else}}\nrow.live_units_count > 0\n{{/if}}`
    } else {
      snippet = `{{#if ${cond}}}\nrow.overdue_days > 0\n{{else}}\nrow.contract_status == "LIVE"\n{{/if}}`
    }
    onChange(`${value}${value && !value.endsWith('\n') ? '\n' : ''}${snippet}`)
  }

  if (!open && !value.trim()) {
    return (
      <div className="pt-1.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
        <span className="text-[10px] text-slate-500">
          {dataSource === 'm_dealer'
            ? 'Default otomatis sesuai Cover Area → Cabang → HO.'
            : dataSource === 'm_facility_unit'
              ? 'Default mengikuti filter kontrak di atas.'
              : 'Ingin opsi berubah otomatis berdasarkan field lain?'}
        </span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition"
        >
          <Filter className="h-3 w-3" />
          <span>+ Filter / Logika IF</span>
        </button>
      </div>
    )
  }

  return (
    <div className="pt-2 border-t border-slate-200/80 space-y-2">
      <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-amber-950">
            <Filter className="h-3 w-3 text-amber-600" />
            <span>
              {dataSource === 'manual'
                ? 'Opsi Pilihan Dinamis (Logika IF — menggantikan daftar manual)'
                : `Filter Data Dinamis ${dataSource} (Logika IF)`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={insertIfTemplate}
              className="px-2 py-0.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
            >
              + Contoh IF
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
              className="px-2 py-0.5 rounded-lg bg-white border border-rose-200 text-rose-600 text-[10px] font-bold cursor-pointer"
            >
              Hapus
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            dataSource === 'manual'
              ? 'Contoh:\n{{#if field.bertemu == "Owner"}}Negosiasi, Komitmen{{else}}Titip Pesan, Jadwal Ulang{{/if}}'
              : dataSource === 'm_dealer'
                ? 'Contoh:\n{{#if field.jenis_aktivitas == "New Mitra"}}row.is_new_mitra == true{{else}}row.live_units_count > 0{{/if}}\nAtau: row.cabang == field.pilih_cabang'
                : 'Contoh:\n{{#if field.jenis_cek == "OVD"}}row.overdue_days > 0{{else}}row.contract_status == "LIVE"{{/if}}'
          }
          className="w-full bg-white border border-amber-300 rounded-xl p-2 font-mono text-[11px] text-slate-800 outline-none focus:border-amber-600"
        />

        <div className="space-y-1">
          {siblingFields.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-bold text-amber-900 flex items-center gap-0.5 mr-0.5">
                <Sparkles className="h-2.5 w-2.5" /> Field Segmen:
              </span>
              {siblingFields.map((sf) => (
                <button
                  key={sf.key}
                  type="button"
                  onClick={() => insertToken(`field.${sf.key}`)}
                  className="px-1.5 py-0.5 rounded-md bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-mono cursor-pointer"
                  title={`Sisipkan field.${sf.key}`}
                >
                  +{sf.label.trim()}
                </button>
              ))}
            </div>
          )}

          {rowChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-bold text-indigo-800 mr-0.5">Kolom Data (row.*):</span>
              {rowChips.map((rc) => (
                <button
                  key={rc.token}
                  type="button"
                  onClick={() => insertToken(rc.token)}
                  className="px-1.5 py-0.5 rounded-md bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-mono cursor-pointer"
                  title={`Sisipkan ${rc.token}`}
                >
                  +{rc.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {dataSource === 'm_dealer' && (
          <p className="text-[10px] text-amber-800/80">
            Catatan: Filter ini berjalan di atas hak akses wilayah otomatis (<strong>Cover Area → Cabang → HO</strong>).
            Mendukung <code className="bg-white px-1 rounded">==</code>,{' '}
            <code className="bg-white px-1 rounded">!=</code>,{' '}
            <code className="bg-white px-1 rounded">&gt;</code>,{' '}
            <code className="bg-white px-1 rounded">contains</code>,{' '}
            <code className="bg-white px-1 rounded">&amp;&amp;</code>,{' '}
            <code className="bg-white px-1 rounded">||</code>.
          </p>
        )}
      </div>
    </div>
  )
}
