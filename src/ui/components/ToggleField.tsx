import { useId, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/cn'

export interface ToggleFieldProps {
  label: string
  hint?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

export function ToggleField({
  label,
  hint,
  checked,
  onChange,
  disabled,
  className,
}: ToggleFieldProps) {
  const id = useId()
  const labelId = `${id}-label`
  const hintId = `${id}-hint`

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={hint ? hintId : undefined}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'group flex min-h-control w-full items-start gap-3 text-start focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'mt-0.5 flex h-7 w-12 shrink-0 items-center rounded-app-full border p-0.5 transition-colors duration-150 motion-reduce:transition-none group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-primary',
          checked
            ? 'border-primary bg-primary'
            : 'border-outline-variant bg-surface-container-highest',
        )}
      >
        <span
          className={cn(
            'flex size-5 items-center justify-center rounded-app-full shadow-sm transition-transform duration-150 motion-reduce:transition-none',
            checked
              ? 'translate-x-5 bg-on-primary text-primary rtl:-translate-x-5'
              : 'translate-x-0 bg-on-surface text-surface',
          )}
        >
          {checked ? (
            <Check aria-hidden="true" className="size-3" strokeWidth={3} />
          ) : (
            <X aria-hidden="true" className="size-3" strokeWidth={3} />
          )}
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span id={labelId} className="text-sm font-medium text-on-surface">
          {label}
        </span>
        {hint ? (
          <span id={hintId} className="text-xs text-on-surface-variant">
            {hint}
          </span>
        ) : null}
      </span>
    </button>
  )
}
