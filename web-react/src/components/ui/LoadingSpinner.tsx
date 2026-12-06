import { cn } from '@/lib/utils'

export interface LoadingSpinnerProps {
  label?: string
  className?: string
}

export function LoadingSpinner({ label = 'Memuat...', className }: LoadingSpinnerProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-2 py-8 text-slate-500', className)}>
      <span className="h-7 w-7 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
      {label && <p className="text-xs font-medium">{label}</p>}
    </div>
  )
}
