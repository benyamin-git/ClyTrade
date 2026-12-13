import { useId, useRef, type KeyboardEvent } from 'react'
import { Check } from 'lucide-react'
import type { ImportMode } from '@/data/backup'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'

export interface ImportModeCardsProps {
  value: ImportMode
  onChange: (mode: ImportMode) => void
  disabled?: boolean
}

const MODES: readonly ImportMode[] = ['merge', 'replace']

export function ImportModeCards({ value, onChange, disabled }: ImportModeCardsProps) {
  const { t } = useI18n()
  const id = useId()
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const activeIndex = MODES.indexOf(value)

  function selectAt(index: number) {
    const mode = MODES[index]
    if (!mode) return
    onChange(mode)
    refs.current[index]?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = MODES.length
    const rtl = event.currentTarget.closest('[dir="rtl"]') !== null
    let next: number
    switch (event.key) {
      case 'ArrowRight':
        next = rtl ? index - 1 : index + 1
        break
      case 'ArrowLeft':
        next = rtl ? index + 1 : index - 1
        break
      case 'ArrowDown':
        next = index + 1
        break
      case 'ArrowUp':
        next = index - 1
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
    selectAt((next + count) % count)
  }

  return (
    <div
      role="radiogroup"
      aria-label={t('data.import.modeAria')}
      className="grid grid-cols-1 gap-2 sm:grid-cols-2"
    >
      {MODES.map((mode, index) => {
        const active = mode === value
        const tabbable = active || (activeIndex === -1 && index === 0)
        const label = t(`data.import.${mode}`)
        const descriptionId = `${id}-${mode}-description`
        return (
          <button
            key={mode}
            ref={(element) => {
              refs.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            aria-describedby={descriptionId}
            tabIndex={tabbable ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(mode)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={cn(
              'flex min-h-control items-start gap-3 rounded-app-md border p-3 text-start transition-colors disabled:pointer-events-none disabled:opacity-[0.38]',
              active
                ? 'border-primary-line bg-primary-surface'
                : 'border-outline-variant/60 hover:border-outline',
            )}
          >
            <span
              aria-hidden
              className={cn(
                'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-app-full border',
                active ? 'border-primary' : 'border-outline',
              )}
            >
              {active ? <span className="size-2 rounded-app-full bg-primary" /> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{label}</span>
              <span id={descriptionId} className="block text-xs text-on-surface-variant">
                {t(`data.restore.${mode}Description`)}
              </span>
            </span>
            {active ? <Check className="size-4 shrink-0 text-primary" /> : null}
          </button>
        )
      })}
    </div>
  )
}
