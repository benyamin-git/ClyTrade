import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  Download,
  FileText,
  FlaskConical,
  Info,
  MonitorDown,
  RotateCcw,
  Upload,
} from 'lucide-react'
import {
  BackupError,
  downloadBackup,
  exportBackup,
  importBackup,
  readBackupFile,
  type BackupFile,
  type ImportMode,
  type ImportSummary,
} from '@/data/backup'
import { factoryReset } from '@/data/factoryReset'
import { getLastExportAt, markExported } from '@/data/repositories/settings.repo'
import { hasSampleData, loadSampleData, removeSampleData } from '@/data/sampleData'
import { clearStoredLanguage } from '@/i18n/locales'
import { resetCalculatorInputs } from '@/features/calculations/logic/calculatorInputs'
import { clearResetWarning, showResetWarning } from '@/features/onboarding/resetWarning'
import { dismissSampleUndoNotice } from '@/features/onboarding/sampleNotice'
import { resetOnboarding } from '@/features/onboarding/state'
import { resetNativeBackgroundState, setNativeBackgroundMonitoring } from '@/lib/native'
import { ImportModeCards } from '@/features/settings/components/ImportModeCards'
import { useInstallPrompt } from '@/features/settings/logic/useInstallPrompt'
import { useI18n } from '@/i18n/I18nContext'
import { formatDate, formatTime } from '@/lib/dates'
import { useTheme } from '@/theme/ThemeContext'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Sheet } from '@/ui/components/Sheet'
import { ViewportPage } from '@/ui/layout/ViewportPage'

type Message = { tone: 'ok' | 'error'; text: string; undo?: boolean; warning?: string } | null

const BACKUP_REMINDER_MS = 14 * 24 * 60 * 60 * 1000
const THIRD_PARTY_NOTICES_URL = `${import.meta.env.BASE_URL}third-party-notices.txt`

function StepHeading({ step, label }: { step: number; label: string }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-medium">
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-app-full bg-primary-container text-xs font-semibold text-on-primary-container"
      >
        {step}
      </span>
      {label}
    </h3>
  )
}

export function DataControlsPage() {
  const { t } = useI18n()
  const { restoreAppearance, resetAppearance } = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<ImportMode>('merge')
  const [message, setMessage] = useState<Message>(null)
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmSample, setConfirmSample] = useState(false)
  const [pendingReplace, setPendingReplace] = useState<BackupFile | null>(null)
  const [sheetError, setSheetError] = useState<string | null>(null)
  const [noticesOpen, setNoticesOpen] = useState(false)
  const [notices, setNotices] = useState<string | null>(null)
  const [noticesError, setNoticesError] = useState(false)
  const [lastExportAt, setLastExportAt] = useState<number | null>(null)
  const [backupStale, setBackupStale] = useState(true)
  const hasSamples = useLiveQuery(() => hasSampleData(), []) ?? false
  const { canInstall, installed, isIos, promptInstall } = useInstallPrompt()

  useEffect(() => {
    let active = true
    void getLastExportAt()
      .then((value) => {
        if (!active) return
        setLastExportAt(value)
        setBackupStale(value === null || Date.now() - value >= BACKUP_REMINDER_MS)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!noticesOpen || notices !== null) return
    let active = true
    void fetch(THIRD_PARTY_NOTICES_URL)
      .then((response) => {
        if (!response.ok) throw new Error('notices unavailable')
        return response.text()
      })
      .then((text) => {
        if (active) setNotices(text)
      })
      .catch(() => {
        if (active) setNoticesError(true)
      })
    return () => {
      active = false
    }
  }, [noticesOpen, notices])

  function errorText(error: unknown, fallback: string): string {
    return error instanceof BackupError ? t(`data.errors.${error.code}`) : fallback
  }

  function summaryText(summary: ImportSummary, importMode: ImportMode): string {
    const parts = [
      t('data.import.summary.trades', { count: summary.trades }),
      t('data.import.summary.assets', { count: summary.assets }),
      t('data.import.summary.settings', { count: summary.settings }),
      t('data.import.summary.alerts', { count: summary.priceAlerts }),
      t('data.import.summary.history', { count: summary.alertEvents }),
    ]
    const prefix = t('data.import.summaryPrefix', { mode: t(`data.import.${importMode}`) })
    return `${prefix}${parts.join(', ')}`
  }

  async function handleExport() {
    setBusy(true)
    try {
      const backup = await exportBackup()
      const result = await downloadBackup(backup)
      if (result === 'cancelled') {
        setMessage(null)
        return
      }
      let timestampFailed = false
      const now = Date.now()
      try {
        await markExported(now)
        setLastExportAt(now)
        setBackupStale(false)
      } catch {
        timestampFailed = true
      }
      setMessage({
        tone: 'ok',
        text: result === 'shared' ? t('data.export.shared') : t('data.export.downloaded'),
        warning: timestampFailed ? t('data.export.timestampFailed') : undefined,
      })
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(error, t('data.export.failed')) })
    } finally {
      setBusy(false)
    }
  }

  async function applyImport(backup: BackupFile, importMode: ImportMode) {
    const summary = await importBackup(backup, importMode)
    if (importMode === 'replace' && backup.data.ui) {
      restoreAppearance(backup.data.ui)
    }
    setMessage({ tone: 'ok', text: summaryText(summary, importMode) })
  }

  async function handleFile(file: File) {
    setBusy(true)
    setMessage(null)
    try {
      const backup = await readBackupFile(file)
      if (mode === 'replace') {
        setSheetError(null)
        setPendingReplace(backup)
        return
      }
      await applyImport(backup, 'merge')
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(error, t('data.import.failed')) })
    } finally {
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleConfirmReplace() {
    const backup = pendingReplace
    if (!backup || busy) return
    setBusy(true)
    setSheetError(null)
    setMessage(null)
    try {
      await applyImport(backup, 'replace')
      setSheetError(null)
      setPendingReplace(null)
    } catch (error) {
      setSheetError(errorText(error, t('data.import.failed')))
    } finally {
      setBusy(false)
    }
  }

  async function handleRemoveSample() {
    setBusy(true)
    try {
      await removeSampleData()
      setMessage({ tone: 'ok', text: t('data.sample.removed') })
    } catch {
      setMessage({ tone: 'error', text: t('data.sample.removeFailed') })
    } finally {
      setBusy(false)
    }
  }

  async function handleLoadSample() {
    setBusy(true)
    setSheetError(null)
    try {
      await loadSampleData(t)
      setConfirmSample(false)
      setMessage({ tone: 'ok', text: t('data.sample.loaded'), undo: true })
    } catch {
      setSheetError(t('data.sample.failed'))
    } finally {
      setBusy(false)
    }
  }

  async function handleReset() {
    if (busy) return
    setBusy(true)
    setSheetError(null)
    clearResetWarning()
    try {
      const result = await factoryReset({
        resetAppearance,
        resetLanguage: clearStoredLanguage,
        resetOnboarding,
        resetSampleNotice: dismissSampleUndoNotice,
        resetCalculatorInputs: () => resetCalculatorInputs(),
        resetNativeBackground: async () => {
          await setNativeBackgroundMonitoring(false)
          await resetNativeBackgroundState({ preserveUsage: false })
        },
      })
      setLastExportAt(null)
      setBackupStale(true)
      setConfirmReset(false)
      if (result?.nativeResetFailed) showResetWarning()
      setMessage({ tone: 'ok', text: t('data.reset.cleared') })
    } catch {
      setSheetError(t('data.reset.failed'))
    } finally {
      setBusy(false)
    }
  }

  const backupLabel =
    lastExportAt === null
      ? t('data.lastBackup.never')
      : t('data.lastBackup.last', {
          date: `${formatDate(lastExportAt)} ${formatTime(lastExportAt)}`,
        })
  const backupReminder =
    lastExportAt === null
      ? t('data.lastBackup.neverReminder')
      : backupStale
        ? t('data.lastBackup.reminder')
        : null

  return (
    <ViewportPage className="gap-4 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
        <p className="flex items-start gap-2 text-xs text-on-surface-variant">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t('data.pageNote')}
        </p>

        <Card title={t('data.restore.title')}>
          <div className="flex flex-col gap-4 p-4">
            <div className="flex flex-col gap-2">
              <StepHeading step={1} label={t('data.restore.stepMode')} />
              <ImportModeCards value={mode} onChange={setMode} disabled={busy} />
            </div>
            <div className="flex flex-col gap-2">
              <StepHeading step={2} label={t('data.restore.stepFile')} />
              <div>
                <Button
                  size="sm"
                  variant="tonal"
                  icon={<Upload />}
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t('data.import.chooseFile')}
                </Button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void handleFile(file)
                }}
              />
            </div>
          </div>
        </Card>

        {canInstall || installed || isIos ? (
          <Card title={t('data.install.title')}>
            <div className="flex flex-col gap-3 p-4">
              <p className="text-xs text-on-surface-variant">
                {installed
                  ? t('data.install.installed')
                  : canInstall
                    ? t('data.install.description')
                    : t('data.install.ios')}
              </p>
              {canInstall ? (
                <div>
                  <Button
                    size="sm"
                    icon={<MonitorDown />}
                    onClick={() => void promptInstall()}
                    disabled={busy}
                  >
                    {t('data.install.button')}
                  </Button>
                </div>
              ) : null}
            </div>
          </Card>
        ) : null}

        <Card title={t('data.export.title')}>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-xs text-on-surface-variant">{t('data.export.description')}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                size="sm"
                icon={<Download />}
                onClick={() => void handleExport()}
                disabled={busy}
              >
                {t('data.export.button')}
              </Button>
              <p data-testid="last-backup" className="text-xs text-on-surface-variant">
                {backupLabel}
              </p>
            </div>
            {backupReminder ? (
              <p role="note" className="text-xs text-on-surface-variant">
                {backupReminder}
              </p>
            ) : null}
          </div>
        </Card>

        <Card title={t('data.sample.title')}>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-xs text-on-surface-variant">{t('data.sample.description')}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="tonal"
                icon={<FlaskConical />}
                onClick={() => {
                  setSheetError(null)
                  setConfirmSample(true)
                }}
                disabled={busy}
              >
                {t('data.sample.button')}
              </Button>
              {hasSamples ? (
                <Button
                  size="sm"
                  variant="tonal"
                  onClick={() => void handleRemoveSample()}
                  disabled={busy}
                >
                  {t('data.sample.remove')}
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        <section className="overflow-hidden rounded-app-md border border-error/40 bg-error-container/10">
          <header className="flex min-h-12 items-center border-b border-error/30 px-4 py-2">
            <h2 className="type-label text-error">{t('data.dangerZone')}</h2>
          </header>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-xs text-on-surface-variant">{t('data.reset.description')}</p>
            <div>
              <Button
                size="sm"
                variant="danger"
                icon={<RotateCcw />}
                onClick={() => {
                  setSheetError(null)
                  setConfirmReset(true)
                }}
                disabled={busy}
              >
                {t('data.reset.button')}
              </Button>
            </div>
          </div>
        </section>

        <div className="flex">
          <Button
            size="sm"
            variant="outlined"
            icon={<FileText />}
            onClick={() => {
              setNoticesError(false)
              setNoticesOpen(true)
            }}
          >
            {t('data.thirdPartyNotices')}
          </Button>
        </div>

        {message ? (
          <>
            <div
              role={message.tone === 'error' ? 'alert' : 'status'}
              className={
                message.tone === 'ok'
                  ? 'flex flex-wrap items-center gap-2 text-xs text-profit'
                  : 'text-xs text-error'
              }
            >
              <span>{message.text}</span>
              {message.undo ? (
                <Button
                  size="sm"
                  variant="text"
                  onClick={() => void handleRemoveSample()}
                  disabled={busy}
                >
                  {t('data.sample.undo')}
                </Button>
              ) : null}
            </div>
            {message.warning ? (
              <p role="alert" className="text-xs text-error">
                {message.warning}
              </p>
            ) : null}
          </>
        ) : null}

        <Sheet
          open={confirmSample}
          onClose={() => {
            if (!busy) setConfirmSample(false)
          }}
          title={t('data.sample.loadTitle')}
          footer={
            <>
              <Button variant="text" onClick={() => setConfirmSample(false)} disabled={busy}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => void handleLoadSample()} disabled={busy}>
                {t('data.sample.loadSamples')}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm">{t('data.sample.confirm')}</p>
            {sheetError ? (
              <p role="alert" className="text-sm text-error">
                {sheetError}
              </p>
            ) : null}
          </div>
        </Sheet>

        <Sheet
          open={pendingReplace !== null}
          onClose={() => {
            if (!busy) {
              setSheetError(null)
              setPendingReplace(null)
            }
          }}
          title={t('data.replaceConfirm.title')}
          footer={
            <>
              <Button
                variant="text"
                onClick={() => {
                  setSheetError(null)
                  setPendingReplace(null)
                }}
                disabled={busy}
              >
                {t('common.cancel')}
              </Button>
              <Button variant="danger" onClick={() => void handleConfirmReplace()} disabled={busy}>
                {t('data.replaceConfirm.confirm')}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm">{t('data.replaceConfirm.body')}</p>
            {sheetError ? (
              <p role="alert" className="text-sm text-error">
                {sheetError}
              </p>
            ) : null}
          </div>
        </Sheet>

        <Sheet
          open={confirmReset}
          onClose={() => {
            if (!busy) setConfirmReset(false)
          }}
          title={t('data.reset.title')}
          footer={
            <>
              <Button variant="text" onClick={() => setConfirmReset(false)} disabled={busy}>
                {t('common.cancel')}
              </Button>
              <Button variant="danger" onClick={() => void handleReset()} disabled={busy}>
                {t('data.reset.deleteEverything')}
              </Button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="text-sm">{t('data.reset.confirm')}</p>
            {sheetError ? (
              <p role="alert" className="text-sm text-error">
                {sheetError}
              </p>
            ) : null}
          </div>
        </Sheet>

        <Sheet
          open={noticesOpen}
          onClose={() => setNoticesOpen(false)}
          title={t('data.thirdPartyNotices')}
          footer={<Button onClick={() => setNoticesOpen(false)}>{t('common.close')}</Button>}
        >
          {noticesError ? (
            <p role="alert" className="text-sm text-error">
              {t('data.thirdPartyNoticesFailed')}
            </p>
          ) : notices === null ? (
            <p role="status" className="text-sm text-on-surface-variant">
              {t('common.loading')}
            </p>
          ) : (
            <pre
              dir="ltr"
              className="whitespace-pre-wrap break-words font-mono text-start text-xs leading-relaxed"
            >
              {notices}
            </pre>
          )}
        </Sheet>
      </div>
    </ViewportPage>
  )
}
