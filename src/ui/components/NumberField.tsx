import { useId, useState } from 'react'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import { clamp } from '@/lib/money'
import { parseNumberInput } from '@/lib/format'
import { Field } from './Field'
import { SegmentedControl } from './SegmentedControl'

export interface NumberUnitOption {
  value: string
  label: string
}

export interface NumberFieldProps {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  onCommit?: (value: number | null) => void
  onParseStateChange?: (state: 'valid' | 'empty' | 'invalid') => void
  onInvalidBlurRestore?: () => void
  allowEmpty?: boolean
  unit?: string
  unitOptions?: readonly NumberUnitOption[]
  unitValue?: string
  onUnitChange?: (value: string) => void
  placeholder?: string
  hint?: string
  error?: string | null
  min?: number
  max?: number
  rejectOutOfRange?: boolean
  disabled?: boolean
  className?: string
}

function toRaw(value: number | null): string {
  return value === null || !Number.isFinite(value) ? '' : String(value)
}

function parseState(raw: string): 'valid' | 'empty' | 'invalid' {
  if (raw.trim() === '') return 'empty'
  return parseNumberInput(raw) === null ? 'invalid' : 'valid'
}

export function NumberField({
  label,
  value,
  onChange,
  onCommit,
  onParseStateChange,
  onInvalidBlurRestore,
  allowEmpty = true,
  unit,
  unitOptions,
  unitValue,
  onUnitChange,
  placeholder,
  hint,
  error,
  min,
  max,
  rejectOutOfRange = false,
  disabled,
  className,
}: NumberFieldProps) {
  const { t } = useI18n()
  const id = useId()
  const [raw, setRaw] = useState(() => toRaw(value))
  const [lastValue, setLastValue] = useState(value)
  const [lastUnit, setLastUnit] = useState(unitValue)

  if (value !== lastValue) {
    setLastValue(value)
    if (parseNumberInput(raw) !== value) setRaw(toRaw(value))
  }

  if (unitValue !== lastUnit) {
    setLastUnit(unitValue)
    setRaw(toRaw(value))
  }

  const currentUnit = unitOptions?.find((option) => option.value === unitValue)
  const nextUnit = unitOptions?.find((option) => option.value !== unitValue)
  const unitToggle =
    unitOptions?.length === 2 && unitValue && onUnitChange && currentUnit && nextUnit
      ? { current: currentUnit, next: nextUnit, onChange: onUnitChange }
      : null
  const unitToggleLabel = currentUnit
    ? t('common.unitToggle', { label, unit: currentUnit.label })
    : undefined

  function handleBlur() {
    const parsed = parseNumberInput(raw)
    if (parsed === null) {
      if (raw.trim() === '') {
        if (!allowEmpty && value !== null) {
          setRaw(toRaw(value))
          onCommit?.(value)
          return
        }
        setRaw('')
        if (value !== null) onChange(null)
        onCommit?.(null)
        return
      }
      setRaw(toRaw(value))
      onInvalidBlurRestore?.()
      onParseStateChange?.(value === null ? 'empty' : 'valid')
      return
    }
    if (
      rejectOutOfRange &&
      ((min !== undefined && parsed < min) || (max !== undefined && parsed > max))
    ) {
      if (parsed !== value) onChange(parsed)
      onCommit?.(parsed)
      return
    }
    const clamped = clamp(parsed, min ?? -Infinity, max ?? Infinity)
    setRaw(toRaw(clamped))
    if (clamped !== value) onChange(clamped)
    onCommit?.(clamped)
  }

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} className={className}>
      {({ describedBy, invalid }) => (
        <div
          className={cn(
            'relative flex h-control items-center gap-2 rounded-app-xs border border-control-outline glass-field transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/30',
            !unitToggle && 'px-3',
            invalid && 'border-error focus-within:border-error focus-within:ring-error',
            disabled && 'opacity-[0.38]',
          )}
        >
          <input
            id={id}
            type="text"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="next"
            disabled={disabled}
            value={raw}
            placeholder={placeholder}
            aria-describedby={describedBy}
            aria-invalid={invalid ? true : undefined}
            onChange={(event) => {
              const next = event.target.value
              setRaw(next)
              onChange(parseNumberInput(next))
              onParseStateChange?.(parseState(next))
            }}
            onBlur={handleBlur}
            onFocus={(event) => event.target.select()}
            className={cn(
              'tabular w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-on-surface-variant',
              unitToggle && 'ps-3 pe-[calc(var(--spacing-control)+0.75rem)]',
            )}
          />
          {unitToggle ? (
            <button
              type="button"
              disabled={disabled}
              aria-label={unitToggleLabel}
              title={unitToggleLabel}
              onClick={() => unitToggle.onChange(unitToggle.next.value)}
              className="state-layer absolute inset-y-0 end-0 flex w-control items-center justify-center rounded-e-app-xs text-xs font-medium text-on-surface-variant disabled:pointer-events-none"
            >
              {unitToggle.current.label}
            </button>
          ) : unitOptions && unitValue && onUnitChange ? (
            <SegmentedControl
              value={unitValue}
              options={unitOptions}
              onChange={onUnitChange}
              size="sm"
              ariaLabel={unitToggleLabel ?? label}
            />
          ) : unit ? (
            <span className="shrink-0 text-xs text-on-surface-variant">{unit}</span>
          ) : null}
        </div>
      )}
    </Field>
  )
}
