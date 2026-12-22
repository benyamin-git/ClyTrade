import { ArrowDown, ArrowUp, Check } from 'lucide-react'
import { useI18n } from '@/i18n/I18nContext'
import { cn } from '@/lib/cn'
import type { SortDirection } from '@/lib/sort'
import { Button } from './Button'
import { SegmentedControl } from './SegmentedControl'
import { Sheet } from './Sheet'

export interface SortOption<T extends string> {
  value: T
  label: string
}

export interface SortSheetProps<T extends string> {
  open: boolean
  onClose: () => void
  field: T
  fieldOptions: readonly SortOption<T>[]
  onFieldChange: (field: T) => void
  direction: SortDirection
  onDirectionChange: (direction: SortDirection) => void
}

export interface SortButtonProps {
  fieldLabel: string
  direction: SortDirection
  onClick: () => void
  className?: string
}

export function SortButton({ fieldLabel, direction, onClick, className }: SortButtonProps) {
  const { t } = useI18n()
  const directionLabel = t(direction === 'asc' ? 'sort.ascending' : 'sort.descending')
  return (
    <Button
      size="sm"
      variant="outlined"
      icon={direction === 'asc' ? <ArrowUp /> : <ArrowDown />}
      aria-label={t('sort.triggerAria', { field: fieldLabel, direction: directionLabel })}
      className={className}
      onClick={onClick}
    >
      {t('sort.trigger', { field: fieldLabel })}
    </Button>
  )
}

export function SortSheet<T extends string>({
  open,
  onClose,
  field,
  fieldOptions,
  onFieldChange,
  direction,
  onDirectionChange,
}: SortSheetProps<T>) {
  const { t } = useI18n()
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('sort.title')}
      footer={<Button onClick={onClose}>{t('sort.done')}</Button>}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="type-label text-on-surface-variant">{t('sort.field')}</span>
          <div className="grid grid-cols-2 gap-2">
            {fieldOptions.map((option) => {
              const active = option.value === field
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onFieldChange(option.value)}
                  className={cn(
                    'state-layer flex min-h-control items-center gap-2 rounded-app-sm border px-3 py-2 text-start text-sm font-medium text-on-surface transition-colors',
                    active
                      ? 'border-primary-line bg-primary-surface'
                      : 'border-outline-variant hover:border-outline',
                  )}
                >
                  <span className="min-w-0 flex-1 leading-tight">{option.label}</span>
                  {active ? <Check className="size-4 shrink-0 text-primary" aria-hidden /> : null}
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="type-label text-on-surface-variant">{t('sort.direction')}</span>
          <SegmentedControl
            value={direction}
            onChange={onDirectionChange}
            ariaLabel={t('sort.direction')}
            fullWidth
            options={[
              { value: 'asc', label: t('sort.ascending') },
              { value: 'desc', label: t('sort.descending') },
            ]}
          />
        </div>
      </div>
    </Sheet>
  )
}
