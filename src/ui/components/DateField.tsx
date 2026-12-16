import { useId } from 'react'
import { Field } from './Field'

export interface DateFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  error?: string | null
  className?: string
}

export function DateField({ label, value, onChange, hint, error, className }: DateFieldProps) {
  const id = useId()
  return (
    <Field label={label} htmlFor={id} hint={hint} error={error} className={className}>
      {({ describedBy, invalid }) => (
        <input
          id={id}
          type="date"
          dir="ltr"
          value={value}
          aria-describedby={describedBy}
          aria-invalid={invalid ? true : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="h-control w-full rounded-app-xs border border-control-outline glass-field px-3 text-sm transition-colors outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
      )}
    </Field>
  )
}
