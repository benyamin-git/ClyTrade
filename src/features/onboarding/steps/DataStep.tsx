import { useRef, useState } from 'react'
import { Check, FileUp } from 'lucide-react'
import { BackupError, readBackupFile, type BackupFile } from '@/data/backup'
import { useI18n } from '@/i18n/I18nContext'
import type { TranslationKey } from '@/i18n/types'
import { cn } from '@/lib/cn'
import { Button } from '@/ui/components/Button'
import { SegmentedControl } from '@/ui/components/SegmentedControl'
import { Sheet } from '@/ui/components/Sheet'

export type OnboardingDataChoice = 'fresh' | 'keep' | 'sample' | 'import'
export type OnboardingImportMode = 'merge' | 'replace'

export interface DataStepProps {
  existingData: boolean | null
  choice: OnboardingDataChoice
  onChoiceChange: (choice: OnboardingDataChoice) => void
  backup: BackupFile | null
  backupName: string | null
  onBackupLoaded: (backup: BackupFile | null, name: string | null) => void
  importMode: OnboardingImportMode
  onImportModeChange: (mode: OnboardingImportMode) => void
  error: string | null
  onError: (error: string | null) => void
  busy: boolean
  onBusyChange: (busy: boolean) => void
}

export function DataStep({
  existingData,
  choice,
  onChoiceChange,
  backup,
  backupName,
  onBackupLoaded,
  importMode,
  onImportModeChange,
  error,
  onError,
  busy,
  onBusyChange,
}: DataStepProps) {
  const { t } = useI18n()
  const inputRef = useRef<HTMLInputElement>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const choices: {
    value: OnboardingDataChoice
    title: string
    description: string
  }[] = [
    existingData
      ? {
          value: 'keep',
          title: t('onboarding.data.keepTitle'),
          description: t('onboarding.data.keepDescription'),
        }
      : {
          value: 'fresh',
          title: t('onboarding.data.freshTitle'),
          description: t('onboarding.data.freshDescription'),
        },
    {
      value: 'sample',
      title: t('onboarding.data.sampleTitle'),
      description: t('onboarding.data.sampleDescription'),
    },
    {
      value: 'import',
      title: t('onboarding.data.importTitle'),
      description: t('onboarding.data.importDescription'),
    },
  ]

  async function handleFile(file: File | undefined) {
    if (!file) return
    onError(null)
    onBusyChange(true)
    try {
      const parsed = await readBackupFile(file)
      onBackupLoaded(parsed, file.name)
      onImportModeChange('merge')
    } catch (cause) {
      onBackupLoaded(null, null)
      const key =
        cause instanceof BackupError
          ? (`data.errors.${cause.code}` as TranslationKey)
          : 'onboarding.data.importFailed'
      onError(t(key))
    } finally {
      onBusyChange(false)
    }
  }

  function chooseMode(mode: OnboardingImportMode) {
    if (mode === 'replace') {
      setConfirmOpen(true)
      return
    }
    onImportModeChange('merge')
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 id="onboarding-step-title" className="type-heading text-on-surface">
          {t('onboarding.data.title')}
        </h1>
        <p className="text-sm text-on-surface-variant">{t('onboarding.data.description')}</p>
      </div>

      {existingData === null ? (
        <p role="status" className="text-sm text-on-surface-variant">
          {t('common.loading')}
        </p>
      ) : (
        <>
          <div
            role="group"
            aria-label={t('onboarding.data.choiceLabel')}
            className="grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            {choices.map((option) => {
              const active = choice === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    onError(null)
                    onChoiceChange(option.value)
                  }}
                  className={cn(
                    'flex min-h-28 flex-col gap-2 rounded-app-md border p-4 text-start transition-colors',
                    active
                      ? 'border-primary-line bg-primary-surface'
                      : 'border-outline-variant hover:border-outline',
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{option.title}</span>
                    {active ? <Check className="ms-auto size-4 text-primary" /> : null}
                  </span>
                  <span className="text-xs text-on-surface-variant">{option.description}</span>
                </button>
              )
            })}
          </div>

          <div className="glass-sub flex flex-col gap-3 p-4">
            {choice === 'fresh' || choice === 'keep' ? (
              <p className="text-sm text-on-surface-variant">
                {choice === 'keep'
                  ? t('onboarding.data.keepDetail')
                  : t('onboarding.data.freshDetail')}
              </p>
            ) : null}
            {choice === 'sample' ? (
              <p className="text-sm text-on-surface-variant">{t('onboarding.data.sampleDetail')}</p>
            ) : null}
            {choice === 'import' ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-on-surface-variant">
                  {t('onboarding.data.importDetail')}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    size="sm"
                    variant="outlined"
                    icon={<FileUp />}
                    disabled={busy}
                    onClick={() => inputRef.current?.click()}
                  >
                    {t('onboarding.data.chooseFile')}
                  </Button>
                  <input
                    ref={inputRef}
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    data-testid="onboarding-backup-file"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      void handleFile(file)
                      event.target.value = ''
                    }}
                  />
                  <span className="text-xs text-on-surface-variant">
                    {backupName
                      ? t('onboarding.data.fileChosen', { name: backupName })
                      : t('onboarding.data.noFile')}
                  </span>
                </div>
                {existingData ? (
                  <div className="flex flex-col gap-2">
                    <SegmentedControl
                      value={importMode}
                      variant="separated"
                      onChange={chooseMode}
                      ariaLabel={t('onboarding.data.importModeLabel')}
                      options={[
                        { value: 'merge', label: t('onboarding.data.merge') },
                        { value: 'replace', label: t('onboarding.data.replace') },
                      ]}
                    />
                    <p className="text-xs text-on-surface-variant">
                      {importMode === 'merge'
                        ? t('onboarding.data.mergeDescription')
                        : t('onboarding.data.replaceDescription')}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-on-surface-variant">
                    {t('onboarding.data.freshImportNote')}
                  </p>
                )}
              </div>
            ) : null}
            {error ? (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            ) : null}
          </div>
        </>
      )}

      <Sheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t('onboarding.data.replaceConfirmTitle')}
        footer={
          <>
            <Button variant="text" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onImportModeChange('replace')
                setConfirmOpen(false)
              }}
            >
              {t('onboarding.data.replaceConfirmAction')}
            </Button>
          </>
        }
      >
        <p className="text-sm">
          {t('onboarding.data.replaceConfirmBody', {
            trades: backup?.data.trades.length ?? 0,
            assets: backup?.data.assets.length ?? 0,
            alerts: backup?.data.priceAlerts.length ?? 0,
            events: backup?.data.alertEvents.length ?? 0,
          })}
        </p>
      </Sheet>
    </section>
  )
}
