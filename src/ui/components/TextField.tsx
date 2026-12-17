import { useId } from 'react'
import { cn } from '@/lib/cn'
import { Field } from './Field'

export interface TextFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  type?: 'text' | 'password'
  placeholder?: string
  hint?: string
  error?: string | null
  disabled?: boolean
  hideLabel?: boolean
  className?: string
}

export function TextField({
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  placeholder,
  hint,
  error,
  disabled,
  hideLabel,
  className,
}: TextFieldProps) {
  const id = useId()
  return (
    <Field
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      hideLabel={hideLabel}
      className={className}
    >
      {({ describedBy, invalid }) => (
        <input
          id={id}
          type={type}
          autoComplete="off"
          enterKeyHint="next"
          spellCheck={false}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          aria-describedby={describedBy}
          aria-invalid={invalid ? true : undefined}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          className={cn(
            'h-control w-full rounded-app-xs border border-control-outline glass-field px-3 text-sm transition-colors outline-none placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/30',
            invalid && 'border-error focus:border-error focus:ring-error',
            disabled && 'opacity-[0.38]',
          )}
        />
      )}
    </Field>
  )
}
