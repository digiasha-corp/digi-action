import { Check, ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

export interface SearchableOption {
  value: string
  label: string
  sublabel?: string
  searchText?: string
}

interface SearchableSelectProps {
  options: SearchableOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  searchPlaceholder?: string
  emptyOptionLabel?: string
  className?: string
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Pilih...',
  searchPlaceholder = 'Ketik untuk mencari...',
  emptyOptionLabel = '-- Belum Ditugaskan --',
  className,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.sublabel || ''} ${opt.searchText || ''}`.toLowerCase()
      return hay.includes(q)
    })
  }, [options, query])

  useEffect(() => {
    if (!open) return
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30)

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  function handleSelect(nextVal: string) {
    onChange(nextVal)
    setOpen(false)
    setQuery('')
  }

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'w-full bg-slate-50 border rounded-xl px-3 py-2 text-left flex items-center justify-between gap-2 transition cursor-pointer',
          open
            ? 'border-indigo-500 bg-white ring-2 ring-indigo-500/20'
            : 'border-slate-300 hover:border-slate-400',
        )}
      >
        <div className="min-w-0 flex-1">
          {selectedOption ? (
            <div className="truncate">
              <span className="text-xs font-bold text-slate-800">{selectedOption.label}</span>
              {selectedOption.sublabel && (
                <span className="text-[10px] text-slate-500 ml-1.5">
                  — {selectedOption.sublabel}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-400 font-medium">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation()
                handleSelect('')
              }}
              title="Kosongkan pilihan"
              className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-slate-400 transition-transform',
              open && 'rotate-180 text-indigo-600',
            )}
          />
        </div>
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 bg-slate-50">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            <button
              type="button"
              onClick={() => handleSelect('')}
              className={cn(
                'w-full px-3 py-2 text-left text-xs flex items-center justify-between hover:bg-slate-50 transition cursor-pointer',
                !value ? 'bg-indigo-50/70 text-indigo-700 font-bold' : 'text-slate-500',
              )}
            >
              <span>{emptyOptionLabel}</span>
              {!value && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
            </button>

            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-slate-400">
                Tidak ada hasil untuk &quot;{query}&quot;
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.value === value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelect(opt.value)}
                    className={cn(
                      'w-full px-3 py-2 text-left flex items-center justify-between gap-2 hover:bg-slate-50 transition cursor-pointer',
                      isSelected && 'bg-indigo-50/70',
                    )}
                  >
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'text-xs truncate',
                          isSelected ? 'font-bold text-indigo-800' : 'font-semibold text-slate-800',
                        )}
                      >
                        {opt.label}
                      </p>
                      {opt.sublabel && (
                        <p className="text-[10px] text-slate-500 truncate">{opt.sublabel}</p>
                      )}
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
