import { useState } from 'react'
import { X } from 'lucide-react'
import { removeSampleData } from '@/data/sampleData'
import { dismissSampleUndoNotice, useSampleUndoNotice } from '@/features/onboarding/sampleNotice'
import { useI18n } from '@/i18n/I18nContext'
import { Button } from '@/ui/components/Button'

export function SampleUndoBanner() {
  const active = useSampleUndoNotice()
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  if (!active) return null

  async function handleUndo() {
    setBusy(true)
    setFailed(false)
    try {
      await removeSampleData()
      dismissSampleUndoNotice()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      role="status"
      className="glass-panel fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl items-center gap-2 p-3 text-sm shadow-lg"
    >
      <span className="min-w-0 flex-1">
        {failed ? t('data.sample.removeFailed') : t('data.sample.undoNotice')}
      </span>
      <Button size="sm" variant="tonal" onClick={() => void handleUndo()} disabled={busy}>
        {t('data.sample.undo')}
      </Button>
      <Button
        size="sm"
        variant="text"
        aria-label={t('data.sample.dismiss')}
        onClick={() => {
          setFailed(false)
          dismissSampleUndoNotice()
        }}
        disabled={busy}
      >
        <X className="size-4" aria-hidden />
      </Button>
    </section>
  )
}
