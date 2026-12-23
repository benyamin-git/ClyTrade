import { useEffect, useRef, useState } from 'react'
import { importBackup, type BackupFile } from '@/data/backup'
import { listAlerts } from '@/data/repositories/alerts.repo'
import { listAssets } from '@/data/repositories/assets.repo'
import { listTrades } from '@/data/repositories/trades.repo'
import { loadSampleData } from '@/data/sampleData'
import { useI18n } from '@/i18n/I18nContext'
import { useTheme } from '@/theme/ThemeContext'
import { useOnboarding, type OnboardingMode } from './OnboardingContext'
import { OnboardingLayout } from './OnboardingLayout'
import { clearResetWarning, useResetWarning } from './resetWarning'
import { showSampleUndoNotice } from './sampleNotice'
import { AppearanceStep } from './steps/AppearanceStep'
import { CalculatorStep } from './steps/CalculatorStep'
import { DataStep, type OnboardingDataChoice, type OnboardingImportMode } from './steps/DataStep'
import { PreferencesStep } from './steps/PreferencesStep'
import { WelcomeStep } from './steps/WelcomeStep'
import { Button } from '@/ui/components/Button'

async function hasExistingData(): Promise<boolean> {
  const [trades, assets, alerts] = await Promise.all([listTrades(), listAssets(), listAlerts()])
  return trades.length > 0 || assets.length > 0 || alerts.length > 0
}

export interface OnboardingFlowProps {
  mode?: OnboardingMode
  onFinish?: () => void
  onSkip?: () => void
}

export function OnboardingFlow({ mode: modeProp, onFinish, onSkip }: OnboardingFlowProps = {}) {
  const { t } = useI18n()
  const { restoreAppearance } = useTheme()
  const onboarding = useOnboarding()
  const mode = modeProp ?? onboarding.mode ?? 'first-run'
  const finish = onFinish ?? onboarding.finish
  const skip = onSkip ?? onboarding.skip
  const resetWarning = useResetWarning()
  const steps = [
    t('onboarding.steps.welcome'),
    t('onboarding.steps.appearance'),
    t('onboarding.steps.preferences'),
    t('onboarding.steps.data'),
    t('onboarding.steps.calculations'),
  ]

  const [step, setStep] = useState(0)
  const [prefsValid, setPrefsValid] = useState(true)
  const [prefsSave, setPrefsSave] = useState<{ pending: boolean; error: string | null }>({
    pending: false,
    error: null,
  })
  const [existingData, setExistingData] = useState<boolean | null>(null)
  const [dataChoice, setDataChoice] = useState<OnboardingDataChoice>('fresh')
  const [backup, setBackup] = useState<BackupFile | null>(null)
  const [backupName, setBackupName] = useState<string | null>(null)
  const [importMode, setImportMode] = useState<OnboardingImportMode>('merge')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dataBusy, setDataBusy] = useState(false)
  const dataTouchedRef = useRef(false)

  useEffect(() => {
    let active = true
    void hasExistingData()
      .then((value) => {
        if (!active) return
        setExistingData(value)
        if (!dataTouchedRef.current) setDataChoice(value ? 'keep' : 'fresh')
      })
      .catch(() => {
        if (active) setExistingData(false)
      })
    return () => {
      active = false
    }
  }, [mode])

  function changeChoice(next: OnboardingDataChoice) {
    dataTouchedRef.current = true
    setDataChoice(next)
    setError(null)
  }

  function loadBackup(next: BackupFile | null, name: string | null) {
    setBackup(next)
    setBackupName(name)
    setError(null)
  }

  async function applyData(): Promise<string | null> {
    if (dataChoice === 'sample') {
      try {
        await loadSampleData(t)
        showSampleUndoNotice()
      } catch {
        return t('onboarding.data.sampleFailed')
      }
      return null
    }
    if (dataChoice === 'import') {
      if (!backup) return t('onboarding.data.importFailed')
      try {
        if (existingData === true && importMode === 'merge') {
          await importBackup(backup, 'merge')
        } else {
          await importBackup(backup, 'replace')
          if (backup.data.ui) restoreAppearance(backup.data.ui)
        }
      } catch {
        return t('onboarding.data.importFailed')
      }
    }
    return null
  }

  async function handleFinish() {
    if (busy || dataBusy) return
    setError(null)
    setBusy(true)
    const message = await applyData()
    if (message) {
      setError(message)
      setStep(3)
      setBusy(false)
      return
    }
    clearResetWarning()
    finish()
  }

  const missingImport = dataChoice === 'import' && backup === null
  const prefsSaveBlocked = prefsSave.pending || prefsSave.error !== null
  const nextDisabled =
    (step === 2 && !prefsValid) ||
    (step === 3 && (existingData === null || missingImport || prefsSaveBlocked)) ||
    (step === 4 && prefsSaveBlocked)

  const content = (
    <OnboardingLayout
      step={step}
      steps={steps}
      overlay={mode === 'reopen'}
      onSkip={() => {
        clearResetWarning()
        skip()
      }}
      onBack={step > 0 ? () => setStep((current) => current - 1) : undefined}
      onNext={step < 4 ? () => setStep((current) => current + 1) : () => void handleFinish()}
      nextLabel={step === 4 ? t('onboarding.finish') : t('onboarding.continue')}
      nextDisabled={nextDisabled}
      busy={busy || dataBusy}
      notice={
        <>
          {step === 2 && !prefsValid ? (
            <p role="alert" className="text-xs text-error">
              {t('onboarding.preferences.invalid')}
            </p>
          ) : null}
          {step !== 2 && prefsSave.error ? (
            <p role="alert" className="text-xs text-error">
              {prefsSave.error}
            </p>
          ) : null}
        </>
      }
    >
      {resetWarning ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-app-md border border-error/40 bg-error-container/10 p-3 text-xs text-error"
        >
          <span className="min-w-0 flex-1">{t('data.reset.nativeFailed')}</span>
          <Button size="sm" variant="text" onClick={clearResetWarning}>
            {t('common.close')}
          </Button>
        </div>
      ) : null}
      {step === 0 ? <WelcomeStep /> : null}
      {step === 1 ? <AppearanceStep /> : null}
      {step === 2 ? (
        <PreferencesStep
          onValidityChange={setPrefsValid}
          onSaveStateChange={setPrefsSave}
          externalSaveError={prefsSave.error}
        />
      ) : null}
      {step === 3 ? (
        <DataStep
          existingData={existingData}
          choice={dataChoice}
          onChoiceChange={changeChoice}
          backup={backup}
          backupName={backupName}
          onBackupLoaded={loadBackup}
          importMode={importMode}
          onImportModeChange={setImportMode}
          error={error}
          onError={setError}
          busy={dataBusy}
          onBusyChange={setDataBusy}
        />
      ) : null}
      {step === 4 ? <CalculatorStep /> : null}
    </OnboardingLayout>
  )

  return content
}
