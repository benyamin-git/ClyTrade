import { useI18n } from '@/i18n/I18nContext'
import { Button } from './Button'

export interface QueryStateProps {
  status: 'loading' | 'error'
  onRetry?: () => void
}

export function QueryState({ status, onRetry }: QueryStateProps) {
  const { t } = useI18n()

  if (status === 'loading') {
    return (
      <div
        role="status"
        className="flex flex-1 items-center justify-center p-8 text-sm text-on-surface-variant"
      >
        {t('common.loading')}
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <p role="alert" className="text-sm text-error">
        {t('common.loadFailed')}
      </p>
      {onRetry ? (
        <Button size="sm" variant="outlined" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  )
}
