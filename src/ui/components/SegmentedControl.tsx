import { useRef, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'

export interface SegmentedControlOption<T extends string> {
  value: T
  label: string
  tone?: 'profit' | 'loss'
}

interface SegmentedControlBaseProps<T extends string> {
  value: T
  options: readonly SegmentedControlOption<T>[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  variant?: 'pill' | 'separated'
  fullWidth?: boolean
  className?: string
}

type SegmentedControlNameProps =
  { ariaLabel: string; ariaLabelledBy?: never } | { ariaLabel?: never; ariaLabelledBy: string }

export type SegmentedControlProps<T extends string> = SegmentedControlBaseProps<T> &
  SegmentedControlNameProps

const sizeClasses = {
  sm: 'h-control px-3 text-sm',
  md: 'h-control px-4 text-sm',
} as const

const variantClasses = {
  pill: 'h-control rounded-app-sm glass-track outline outline-1 -outline-offset-1 outline-control-outline',
} as const

function activeOptionClass(tone: SegmentedControlOption<string>['tone']): string {
  if (tone === 'profit') return 'border-profit bg-profit text-on-profit'
  if (tone === 'loss') return 'border-loss bg-loss text-on-loss'
  return 'border-primary bg-primary text-on-primary'
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  size = 'md',
  variant = 'pill',
  fullWidth = false,
  ariaLabel,
  ariaLabelledBy,
  className,
}: SegmentedControlProps<T>) {
  if (!ariaLabel && !ariaLabelledBy) {
    throw new Error('SegmentedControl requires ariaLabel or ariaLabelledBy')
  }
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const activeIndex = options.findIndex((option) => option.value === value)

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = options.length
    if (count === 0) return
    const rtl = event.currentTarget.closest('[dir="rtl"]') !== null
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = rtl ? index - 1 : index + 1
        break
      case 'ArrowLeft':
        next = rtl ? index + 1 : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = count - 1
        break
      default:
        return
    }
    event.preventDefault()
    const wrapped = (next + count) % count
    const option = options[wrapped]
    if (!option) return
    onChange(option.value)
    tabRefs.current[wrapped]?.focus()
  }

  if (variant === 'separated') {
    return (
      <div
        role="radiogroup"
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={cn('flex flex-wrap gap-2', className)}
      >
        {options.map((option, index) => {
          const active = option.value === value
          const tabbable = active || (activeIndex === -1 && index === 0)
          return (
            <button
              key={option.value}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              type="button"
              role="radio"
              aria-checked={active}
              tabIndex={tabbable ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                'state-layer inline-flex shrink-0 items-center justify-center rounded-app-xs border font-medium whitespace-nowrap transition-colors',
                sizeClasses[size],
                active
                  ? activeOptionClass(option.tone)
                  : 'border-control-outline glass-tint text-on-surface-variant',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    )
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-orientation="horizontal"
      className={cn(
        'inline-flex items-center gap-0.5',
        fullWidth ? 'w-full flex-wrap' : 'w-fit shrink-0',
        variantClasses[variant],
        className,
      )}
    >
      {options.map((option, index) => {
        const active = option.value === value
        const tabbable = active || (activeIndex === -1 && index === 0)
        const endOption = index === 0 || index === options.length - 1
        return (
          <button
            key={option.value}
            ref={(element) => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={tabbable ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'state-layer border font-medium whitespace-nowrap transition-colors',
              fullWidth && 'min-w-fit flex-1',
              endOption ? 'rounded-app-sm' : 'rounded-app-xs',
              sizeClasses[size],
              active
                ? activeOptionClass(option.tone)
                : 'border-transparent text-on-surface-variant',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
