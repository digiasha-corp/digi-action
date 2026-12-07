import { ChevronDown } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

export interface MultiSelectOption {
  value: string
  label: string
  sublabel?: string
}

interface MultiSelectDropdownProps {
  label: string
  allLabel: string
  searchPlaceholder?: string
  showSearch?: boolean
  options: MultiSelectOption[]
  selected: string[]
  onChange: (next: string[]) => void
}

export function MultiSelectDropdown({
  label,
  allLabel,
  searchPlaceholder = 'Cari...',
  showSearch = true,
  options,
  selected,
  onChange,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const wrapperRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q)) ||
        o.value.toLowerCase().includes(q),
    )
  }, [options, query])

  const selectedSet = useMemo(() => new Set(selected), [selected])

  const buttonText = useMemo(() => {
    if (selected.length === 0) return allLabel
    if (selected.length === 1) {
      return options.find((o) => o.value === selected[0])?.label ?? selected[0]
    }
    return `${selected.length} dipilih`
  }, [selected, allLabel, options])

  function toggleValue(val: string) {
    if (selectedSet.has(val)) {
      onChange(selected.filter((v) => v !== val))
    } else {
      onChange([...selected, val])
    }
  }

  return (
    <div ref={wrapperRef} className="relative">
      <label className="block text-[10px] font-bold text-slate-500 mb-1">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full border rounded-xl px-2.5 py-2 text-xs font-semibold flex items-center justify-between gap-1.5 transition cursor-pointer ${
          selected.length > 0
            ? 'bg-teal-50/70 border-teal-300 text-teal-900'
            : 'bg-slate-50 hover:bg-white border-slate-200 text-slate-700'
        }`}
      >
        <span className="truncate text-left">{buttonText}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 p-2 space-y-1.5 min-w-[220px]">
          {showSearch && (
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-semibold outline-none focus:border-teal-500"
            />
          )}
          <div className="flex items-center justify-between text-[10px] font-bold px-1">
            <button
              type="button"
              onClick={() => onChange(filtered.map((o) => o.value))}
              className="text-teal-600 hover:underline cursor-pointer"
            >
              Pilih Semua
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Kosongkan
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-50 text-xs">
            {filtered.length === 0 ? (
              <div className="py-3 text-center text-[11px] text-slate-400">Tidak ada opsi</div>
            ) : (
              filtered.map((opt) => (
                <label
                  key={opt.value}
                  className="flex items-center gap-2 py-1.5 px-1.5 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedSet.has(opt.value)}
                    onChange={() => toggleValue(opt.value)}
                    className="w-3.5 h-3.5 rounded accent-teal-600 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-slate-700 truncate">
                      {opt.label}
                    </div>
                    {opt.sublabel && (
                      <div className="text-[9px] text-slate-400 truncate">{opt.sublabel}</div>
                    )}
                  </div>
                </label>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
