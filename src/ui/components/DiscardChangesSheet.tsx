import { useI18n } from '@/i18n/I18nContext'
import { Button } from './Button'
import { Sheet } from './Sheet'

export interface DiscardChangesSheetProps {
  open: boolean
  onKeepEditing: () => void
  onDiscard: () => void
}

export function DiscardChangesSheet({ open, onKeepEditing, onDiscard }: DiscardChangesSheetProps) {
  const { t } = useI18n()
  return (
    <Sheet
      open={open}
      onClose={onKeepEditing}
      title={t('common.discardTitle')}
      footer={
        <>
          <Button variant="text" onClick={onKeepEditing}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={onDiscard}>
            {t('common.discardChanges')}
          </Button>
        </>
      }
    >
      <p className="text-sm">{t('common.discardDescription')}</p>
    </Sheet>
  )
}
