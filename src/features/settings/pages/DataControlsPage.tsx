import { useRef, useState } from 'react'
import { Download, FlaskConical, Info, MonitorDown, RotateCcw, Upload } from 'lucide-react'
import {
  BackupError,
  clearAllData,
  downloadBackup,
  exportBackup,
  importBackup,
  parseBackup,
  type ImportMode,
} from '@/data/backup'
import { loadSampleData } from '@/data/sampleData'
import { ImportModeCards } from '@/features/settings/components/ImportModeCards'
import { useInstallPrompt } from '@/features/settings/logic/useInstallPrompt'
import { useI18n } from '@/i18n/I18nContext'
import { useTheme } from '@/theme/ThemeContext'
import { Button } from '@/ui/components/Button'
import { Card } from '@/ui/components/Card'
import { Sheet } from '@/ui/components/Sheet'
import { ViewportPage } from '@/ui/layout/ViewportPage'

type Message = { tone: 'ok' | 'error'; text: string } | null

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
  const { setTheme, setAccent, setFont, setGlass } = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<ImportMode>('merge')
  const [message, setMessage] = useState<Message>(null)
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmSample, setConfirmSample] = useState(false)
  const { canInstall, installed, isIos, promptInstall } = useInstallPrompt()

  async function handleExport() {
    setBusy(true)
    try {
      const backup = await exportBackup()
      const result = await downloadBackup(backup)
      if (result === 'cancelled') {
        setMessage(null)
      } else {
        setMessage({
          tone: 'ok',
          text: result === 'shared' ? t('data.export.shared') : t('data.export.downloaded'),
        })
      }
    } catch {
      setMessage({ tone: 'error', text: t('data.export.failed') })
    } finally {
      setBusy(false)
    }
  }

  async function handleFile(file: File) {
    setBusy(true)
    setMessage(null)
    try {
      const text = await file.text()
      const backup = parseBackup(text)
      await importBackup(backup, mode)
      if (backup.data.ui) {
        setTheme(backup.data.ui.theme)
        setAccent(backup.data.ui.accent)
        if (backup.data.ui.font) setFont(backup.data.ui.font)
        if (backup.data.ui.glass) setGlass(backup.data.ui.glass)
      }
      setMessage({
        tone: 'ok',
        text: t('data.import.imported', {
          alerts: backup.data.priceAlerts.length,
          assets: backup.data.assets.length,
          mode: t(`data.import.${mode}`),
          trades: backup.data.trades.length,
        }),
      })
    } catch (error) {
      setMessage({
        tone: 'error',
        text:
          error instanceof BackupError ? t(`data.errors.${error.code}`) : t('data.import.failed'),
      })
    } finally {
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleLoadSample() {
    setBusy(true)
    try {
      await loadSampleData(t)
      setConfirmSample(false)
      setMessage({ tone: 'ok', text: t('data.sample.loaded') })
    } catch {
      setMessage({ tone: 'error', text: t('data.sample.failed') })
    } finally {
      setBusy(false)
    }
  }

  async function handleReset() {
    if (busy) return
    setBusy(true)
    try {
      await clearAllData()
      setMessage({ tone: 'ok', text: t('data.reset.cleared') })
    } catch {
      setMessage({ tone: 'error', text: t('data.reset.failed') })
    } finally {
      setBusy(false)
      setConfirmReset(false)
    }
  }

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
            <div>
              <Button
                size="sm"
                icon={<Download />}
                onClick={() => void handleExport()}
                disabled={busy}
              >
                {t('data.export.button')}
              </Button>
            </div>
          </div>
        </Card>

        <Card title={t('data.sample.title')}>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-xs text-on-surface-variant">{t('data.sample.description')}</p>
            <div>
              <Button
                size="sm"
                variant="tonal"
                icon={<FlaskConical />}
                onClick={() => setConfirmSample(true)}
                disabled={busy}
              >
                {t('data.sample.button')}
              </Button>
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
                onClick={() => setConfirmReset(true)}
                disabled={busy}
              >
                {t('data.reset.button')}
              </Button>
            </div>
          </div>
        </section>

        {message ? (
          <p
            role="status"
            className={message.tone === 'ok' ? 'text-xs text-profit' : 'text-xs text-error'}
          >
            {message.text}
          </p>
        ) : null}

        <Sheet
          open={confirmSample}
          onClose={() => setConfirmSample(false)}
          title={t('data.sample.loadTitle')}
          footer={
            <>
              <Button variant="text" onClick={() => setConfirmSample(false)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => void handleLoadSample()} disabled={busy}>
                {t('data.sample.loadSamples')}
              </Button>
            </>
          }
        >
          <p className="text-sm">{t('data.sample.confirm')}</p>
        </Sheet>

        <Sheet
          open={confirmReset}
          onClose={() => setConfirmReset(false)}
          title={t('data.reset.title')}
          footer={
            <>
              <Button variant="text" onClick={() => setConfirmReset(false)}>
                {t('common.cancel')}
              </Button>
              <Button variant="danger" onClick={() => void handleReset()} disabled={busy}>
                {t('data.reset.deleteEverything')}
              </Button>
            </>
          }
        >
          <p className="text-sm">{t('data.reset.confirm')}</p>
        </Sheet>
      </div>
    </ViewportPage>
  )
}
