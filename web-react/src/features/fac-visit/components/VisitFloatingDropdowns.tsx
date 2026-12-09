import { ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ComputedDealerPriority } from '@/features/fac-visit/types'

const URGENCY_SOFT_BADGE: Record<string, string> = {
  'Sangat Penting': 'bg-red-100 text-red-700 border-red-200',
  Penting: 'bg-orange-100 text-orange-700 border-orange-200',
  Moderat: 'bg-amber-100 text-amber-800 border-amber-200',
  Normal: 'bg-slate-100 text-slate-600 border-slate-200',
}

interface DealerFloatingComboboxProps {
  dealers: ComputedDealerPriority[]
  value: string
  onChange: (dealerId: string) => void
}

export function DealerFloatingCombobox({
  dealers,
  value,
  onChange,
}: DealerFloatingComboboxProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const selectedDealer = useMemo(
    () => dealers.find((d) => d.dealer_id === value) ?? null,
    [dealers, value],
  )
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!open) {
      setQuery(selectedDealer ? `${selectedDealer.dealer_name} (${selectedDealer.cabang})` : '')
    }
  }, [selectedDealer, open])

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
    if (!q || (selectedDealer && q === `${selectedDealer.dealer_name} (${selectedDealer.cabang})`.toLowerCase())) {
      return dealers
    }
    return dealers.filter(
      (d) =>
        d.dealer_name.toLowerCase().includes(q) ||
        d.cabang.toLowerCase().includes(q) ||
        d.area_cover.toLowerCase().includes(q),
    )
  }, [dealers, query, selectedDealer])

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative flex items-center">
        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 pointer-events-none" />
        <input
          type="text"
          value={query}
          onFocus={() => {
            setOpen(true)
            if (selectedDealer) setQuery('')
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            if (!open) setOpen(true)
          }}
          placeholder="Ketik untuk cari mitra / cabang..."
          autoComplete="off"
          className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:border-slate-800 focus:ring-1 focus:ring-slate-800 transition outline-none"
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange('')
              setQuery('')
              setOpen(true)
            }}
            className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
            title="Hapus pilihan"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-3 pointer-events-none" />
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-64 overflow-y-auto z-50 divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">
              Mitra tidak ditemukan.
            </div>
          ) : (
            filtered.map((d) => {
              const badgeCls = URGENCY_SOFT_BADGE[d.level] || URGENCY_SOFT_BADGE.Normal
              const isSelected = d.dealer_id === value
              return (
                <button
                  key={d.dealer_id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(d.dealer_id)
                    setQuery(`${d.dealer_name} (${d.cabang})`)
                    setOpen(false)
                  }}
                  className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 transition cursor-pointer ${
                    isSelected ? 'bg-indigo-50/50' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">{d.dealer_name}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 flex items-center flex-wrap gap-x-1">
                      <span>{d.cabang || '-'}</span>
                      {d.area_cover && (
                        <>
                          <span>•</span>
                          <span>
                            Area: <strong className="text-amber-800">{d.area_cover}</strong>
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <span>Aging Visit: {d.aging_visit_mitra || 0} hr</span>
                    </div>
                  </div>
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-md border uppercase shrink-0 ${badgeCls}`}
                  >
                    {d.level}
                  </span>
                </button>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

export interface PresetOptionItem {
  value: string
  label: string
  desc: string
  icon: ReactNode
}

interface PresetFloatingComboboxProps {
  options: PresetOptionItem[]
  value: string
  onChange: (val: string) => void
  placeholder: string
  leftIcon: ReactNode
  accentFocusClass?: string
}

export function PresetFloatingCombobox({
  options,
  value,
  onChange,
  placeholder,
  leftIcon,
  accentFocusClass = 'focus:border-slate-800 focus:ring-slate-800',
}: PresetFloatingComboboxProps) {
  const wrapperRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)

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
    const q = value.trim().toLowerCase()
    if (!q || options.some((o) => o.value.toLowerCase() === q)) return options
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) || o.desc.toLowerCase().includes(q),
    )
  }, [options, value])

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative flex items-center">
        <span className="absolute left-3 text-slate-400 pointer-events-none flex items-center">
          {leftIcon}
        </span>
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value)
            if (!open) setOpen(true)
          }}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2.5 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:bg-white focus:ring-1 transition outline-none cursor-pointer ${accentFocusClass}`}
        />
        {value ? (
          <button
            type="button"
            onClick={() => {
              onChange('')
              setOpen(true)
            }}
            className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-3 pointer-events-none" />
        )}
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl max-h-60 overflow-y-auto z-50 divide-y divide-slate-100">
          {filtered.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={`w-full text-left px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-50 transition cursor-pointer ${
                  active ? 'bg-indigo-50/60' : ''
                }`}
              >
                <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                  {opt.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                  <div className="text-[10px] text-slate-400 truncate">{opt.desc}</div>
                </div>
              </button>
            )
          })}
          {value.trim() && !options.some((o) => o.value.toLowerCase() === value.trim().toLowerCase()) && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpen(false)}
              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 cursor-pointer"
            >
              Gunakan input kustom: &ldquo;{value.trim()}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  )
}
