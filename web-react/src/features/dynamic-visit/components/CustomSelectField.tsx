import { Check, ChevronDown, ListFilter, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CustomFieldDef } from '@/features/dynamic-visit/types'

export interface SelectOptionItem {
  value: string
  label: string
}

interface CustomSelectFieldProps {
  field: CustomFieldDef
  options: SelectOptionItem[]
  value: string
  onChange: (val: string) => void
  spanClass: string
}

export function CustomSelectField({
  field,
  options,
  value,
  onChange,
  spanClass,
}: CustomSelectFieldProps) {
  const style = field.displayStyle || 'default'
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapperRef = useRef<HTMLDivElement>(null)

  const selectedOption = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  )

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.toLowerCase().includes(q),
    )
  }, [options, query])

  useEffect(() => {
    if (style !== 'searchable_dropdown' || !open) return
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [style, open])

  const emptyHint =
    field.dataSource === 'm_facility_unit' && options.length === 0
      ? '-- Pilih Mitra terlebih dahulu --'
      : `-- Pilih ${field.label} --`

  const dataSourceBadge =
    field.dataSource && field.dataSource !== 'manual' ? (
      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-mono">
        {field.dataSource}
      </span>
    ) : null

  // 1. Kartu Pilihan (Radio Cards)
  if (style === 'radio_cards') {
    return (
      <div className={spanClass}>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-[11px] font-semibold text-slate-600">
            {field.label} {field.required && <span className="text-red-500">*</span>}
          </label>
          {dataSourceBadge}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {options.map((opt) => {
            const active = value === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`p-2.5 rounded-xl border text-left text-[11px] font-bold flex items-center justify-between gap-1.5 transition cursor-pointer ${
                  active
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800 shadow-2xs'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-white'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
              </button>
            )
          })}
        </div>
        {field.helperText && <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>}
      </div>
    )
  }

  // 2. Segmented Bar (Tab)
  if (style === 'segmented') {
    return (
      <div className={spanClass}>
        <div className="flex items-center justify-between mb-1.5">
          <label className="block text-[11px] font-semibold text-slate-600">
            {field.label} {field.required && <span className="text-red-500">*</span>}
          </label>
          {dataSourceBadge}
        </div>
        <div className="flex flex-wrap p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
          {options.map((opt) => {
            const active = value === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange(opt.value)}
                className={`flex-1 min-w-[70px] py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
        {field.helperText && <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>}
      </div>
    )
  }

  // 3. Searchable Dropdown
  if (style === 'searchable_dropdown') {
    return (
      <div className={`${spanClass} relative`} ref={wrapperRef}>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-[11px] font-semibold text-slate-600">
            {field.label} {field.required && <span className="text-red-500">*</span>}
          </label>
          {dataSourceBadge}
        </div>
        <div className="relative flex items-center">
          <Search className="h-3.5 w-3.5 absolute left-3 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={open ? query : selectedOption?.label || value || ''}
            placeholder={emptyHint}
            autoComplete="off"
            onFocus={() => {
              setQuery('')
              setOpen(true)
            }}
            onChange={(e) => {
              setQuery(e.target.value)
              setOpen(true)
            }}
            className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-indigo-600 focus:ring-1 focus:ring-indigo-600 transition outline-none"
          />
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange('')
                setQuery('')
                setOpen(true)
              }}
              className="absolute right-2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              title="Bersihkan pilihan"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <ChevronDown className="h-3.5 w-3.5 absolute right-3 text-slate-400 pointer-events-none" />
          )}
        </div>

        {open && (
          <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-slate-100">
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                {options.length === 0 ? emptyHint : 'Tidak ada pilihan yang cocok'}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const active = value === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      onChange(opt.value)
                      setQuery('')
                      setOpen(false)
                    }}
                    className={`w-full text-left p-2.5 text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                      active
                        ? 'bg-indigo-50 text-indigo-800 font-bold'
                        : 'hover:bg-slate-50 text-slate-800 font-semibold'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {active && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        )}
        {field.helperText && <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>}
      </div>
    )
  }

  // 4. Popup Pilihan (Modal Picker)
  if (style === 'popup') {
    return (
      <div className={spanClass}>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-[11px] font-semibold text-slate-600">
            {field.label} {field.required && <span className="text-red-500">*</span>}
          </label>
          {dataSourceBadge}
        </div>

        <button
          type="button"
          onClick={() => {
            setQuery('')
            setOpen(true)
          }}
          className="w-full bg-slate-50 hover:bg-white border border-slate-300 hover:border-indigo-500 rounded-xl px-3 py-2.5 text-xs font-semibold text-left flex items-center justify-between gap-2 transition cursor-pointer"
        >
          <span className={`truncate ${selectedOption || value ? 'text-slate-900' : 'text-slate-400'}`}>
            {selectedOption?.label || value || emptyHint}
          </span>
          <ListFilter className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
        </button>

        {field.helperText && <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>}

        {open && (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82dvh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-teal-300">Pilih Opsi</p>
                  <h4 className="font-bold text-sm truncate">{field.label}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 border-b border-slate-200 bg-slate-50 shrink-0">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={`Cari ${field.label}...`}
                    className="w-full bg-white border border-slate-300 rounded-xl pl-8 pr-8 py-2 text-xs font-semibold outline-none focus:border-indigo-600"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {filteredOptions.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    {options.length === 0 ? emptyHint : 'Tidak ada pilihan yang cocok'}
                  </div>
                ) : (
                  filteredOptions.map((opt) => {
                    const active = value === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onChange(opt.value)
                          setOpen(false)
                        }}
                        className={`w-full text-left p-3 rounded-xl border text-xs flex items-center justify-between gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-900 font-bold'
                            : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                      </button>
                    )
                  })
                )}
              </div>

              <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2 pb-safe shrink-0">
                {value ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange('')
                      setOpen(false)
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                  >
                    Hapus Pilihan
                  </button>
                ) : (
                  <span className="text-[10px] text-slate-400">{options.length} pilihan</span>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // 5. Dropdown Normal (Default)
  return (
    <div className={spanClass}>
      <div className="flex items-center justify-between mb-1">
        <label className="block text-[11px] font-semibold text-slate-600">
          {field.label} {field.required && <span className="text-red-500">*</span>}
        </label>
        {dataSourceBadge}
      </div>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-xs font-semibold text-slate-800"
      >
        <option value="">{emptyHint}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {field.helperText && <p className="text-[10px] text-slate-400 mt-1">{field.helperText}</p>}
    </div>
  )
}
