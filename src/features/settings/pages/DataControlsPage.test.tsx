import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BACKUP_APP_ID, BACKUP_SCHEMA_VERSION } from '@/data/backup'
import { db } from '@/data/db'
import { DATA_GENERATION_KEY, PREFERENCES_KEY } from '@/data/models/settings'
import {
  setCalculatorInput,
  useCalculatorInputs,
} from '@/features/calculations/logic/calculatorInputs'
import { showSampleUndoNotice, useSampleUndoNotice } from '@/features/onboarding/sampleNotice'
import {
  clearSettings,
  getLastExportAt,
  getSetting,
  markExported,
  setSetting,
} from '@/data/repositories/settings.repo'
import { createTrade, listTrades } from '@/data/repositories/trades.repo'
import { LANGUAGE_STORAGE_KEY } from '@/i18n/locales'
import { I18nProvider } from '@/i18n/I18nProvider'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { OnboardingGate } from '@/features/onboarding/OnboardingGate'
import { OnboardingProvider } from '@/features/onboarding/OnboardingContext'
import { completeOnboarding, ONBOARDING_DONE_KEY } from '@/features/onboarding/state'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { DataControlsPage } from './DataControlsPage'

const { downloadBackupMock } = vi.hoisted(() => ({ downloadBackupMock: vi.fn() }))
const nativeMocks = vi.hoisted(() => ({
  resetNativeBackgroundState: vi.fn(async () => undefined),
  setNativeBackgroundMonitoring: vi.fn(async () => true),
}))

vi.mock('@/lib/native', () => nativeMocks)

vi.mock('@/data/backup', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/backup')>()
  return { ...actual, downloadBackup: downloadBackupMock }
})

function renderPage() {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <DataControlsPage />
      </I18nProvider>
    </ThemeProvider>,
  )
}

function backupFile(data: Record<string, unknown> = {}, ui?: Record<string, unknown>): File {
  return new File(
    [
      JSON.stringify({
        app: BACKUP_APP_ID,
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: '2026-01-01T00:00:00.000Z',
        data: {
          trades: [],
          assets: [],
          settings: [],
          priceAlerts: [],
          alertEvents: [],
          alertDedupe: [],
          ...data,
          ...(ui ? { ui } : {}),
        },
      }),
    ],
    'backup.json',
    { type: 'application/json' },
  )
}

function tradeDraft() {
  return {
    symbol: 'REAL',
    market: 'crypto' as const,
    direction: 'long' as const,
    status: 'open' as const,
    entryPrice: 100,
    exitPrice: null,
    size: 1,
    leverage: 1,
    stopPrice: 90,
    targetPrice: 120,
    fees: 0,
    openedAt: 1,
    closedAt: null,
    strategy: null,
    notes: 'keep me',
    tags: [],
  }
}

describe('DataControlsPage', () => {
  beforeEach(async () => {
    downloadBackupMock.mockReset()
    downloadBackupMock.mockResolvedValue('downloaded')
    nativeMocks.resetNativeBackgroundState.mockClear()
    nativeMocks.setNativeBackgroundMonitoring.mockClear()
    await clearSettings()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('names the import mode control', () => {
    renderPage()
    expect(screen.getByRole('radiogroup', { name: 'Import mode' })).toBeInTheDocument()
  })

  it('shows merge and replace as radio cards with descriptions and roving tabindex', () => {
    renderPage()
    const group = screen.getByRole('radiogroup', { name: 'Import mode' })
    const merge = within(group).getByRole('radio', { name: 'Merge' })
    const replace = within(group).getByRole('radio', { name: 'Replace' })
    expect(merge).toHaveAttribute('aria-checked', 'true')
    expect(merge).toHaveAttribute('tabindex', '0')
    expect(replace).toHaveAttribute('aria-checked', 'false')
    expect(replace).toHaveAttribute('tabindex', '-1')
    expect(
      within(group).getByText('Keep local preferences and appearance and merge records by id.'),
    ).toBeInTheDocument()
    expect(
      within(group).getByText('Replace records, preferences and appearance after confirmation.'),
    ).toBeInTheDocument()
  })

  it('moves the import mode with arrow keys, Home and End', async () => {
    const user = userEvent.setup()
    renderPage()
    const merge = screen.getByRole('radio', { name: 'Merge' })
    const replace = screen.getByRole('radio', { name: 'Replace' })
    merge.focus()
    await user.keyboard('{ArrowRight}')
    expect(replace).toHaveAttribute('aria-checked', 'true')
    expect(replace).toHaveFocus()
    await user.keyboard('{Home}')
    expect(merge).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{End}')
    expect(replace).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowUp}')
    expect(merge).toHaveAttribute('aria-checked', 'true')
    await user.keyboard('{ArrowDown}')
    expect(replace).toHaveAttribute('aria-checked', 'true')
  })

  it('shows the local-first note, backup status and keeps reset in the danger zone', async () => {
    renderPage()
    expect(
      screen.getByText('All data is stored on this device. Export a backup before resetting.'),
    ).toBeInTheDocument()
    expect(await screen.findByTestId('last-backup')).toHaveTextContent('Never exported')
    expect(
      screen.getByText('You have not exported a backup yet. Export one to keep your data safe.'),
    ).toBeInTheDocument()
    const dangerZone = screen.getByText('Danger zone').closest('section')
    expect(dangerZone).not.toBeNull()
    expect(
      within(dangerZone as HTMLElement).getByRole('button', { name: 'Reset all data' }),
    ).toBeInTheDocument()
  })

  it('shows a backup reminder after 14 days but not after 13', async () => {
    const now = new Date(2026, 5, 15, 12).getTime()
    await markExported(now)
    const spy = vi.spyOn(Date, 'now').mockReturnValue(now + 13 * 86_400_000)
    const first = renderPage()
    await waitFor(() =>
      expect(screen.getByTestId('last-backup')).not.toHaveTextContent('Never exported'),
    )
    expect(
      screen.queryByText(
        'Your last backup was over 14 days ago. Export a fresh backup to keep your data safe.',
      ),
    ).not.toBeInTheDocument()
    first.unmount()

    spy.mockReturnValue(now + 14 * 86_400_000)
    renderPage()
    expect(
      await screen.findByText(
        'Your last backup was over 14 days ago. Export a fresh backup to keep your data safe.',
      ),
    ).toBeInTheDocument()
  })

  it('marks the backup timestamp only for completed exports', async () => {
    const user = userEvent.setup()
    downloadBackupMock.mockResolvedValueOnce('cancelled')
    renderPage()
    await user.click(screen.getByRole('button', { name: 'Export backup' }))
    await waitFor(() => expect(downloadBackupMock).toHaveBeenCalledOnce())
    expect(await screen.findByTestId('last-backup')).toHaveTextContent('Never exported')
    expect(await getLastExportAt()).toBeNull()

    downloadBackupMock.mockResolvedValueOnce('downloaded')
    await user.click(screen.getByRole('button', { name: 'Export backup' }))
    expect(await screen.findByText('Backup downloaded.')).toBeInTheDocument()
    expect(await getLastExportAt()).not.toBeNull()
    expect(screen.getByTestId('last-backup')).not.toHaveTextContent('Never exported')
  })

  it('keeps download success when recording the backup timestamp fails', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByTestId('last-backup')
    const spy = vi.spyOn(db.settings, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await user.click(screen.getByRole('button', { name: 'Export backup' }))
      expect(await screen.findByText('Backup downloaded.')).toBeInTheDocument()
      expect(
        await screen.findByText('The backup was saved, but its date could not be recorded.'),
      ).toBeInTheDocument()
      expect(screen.queryByText('Export failed.')).not.toBeInTheDocument()
      expect(await getLastExportAt()).toBeNull()
      expect(screen.getByTestId('last-backup')).toHaveTextContent('Never exported')
    } finally {
      spy.mockRestore()
    }
  })

  it('shows a specific error when a backup cannot be exported within size limits', async () => {
    await db.settings.bulkPut(
      Array.from({ length: 53 }, (_, index) => ({
        key: `pad-${index}`,
        value: 'x'.repeat(99_000),
        updatedAt: index + 1,
      })),
    )
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole('button', { name: 'Export backup' }))
    expect(
      await screen.findByText(
        'This backup is too large to export. Remove some data and try again.',
      ),
    ).toBeInTheDocument()
    expect(downloadBackupMock).not.toHaveBeenCalled()
    expect(await getLastExportAt()).toBeNull()
  })

  it('confirms replace before writing and applies backup settings and appearance after confirm', async () => {
    await setSetting(PREFERENCES_KEY, { currency: 'EUR' })
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole('radio', { name: 'Replace' }))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(
      input,
      backupFile(
        {
          settings: [{ key: PREFERENCES_KEY, value: { currency: 'JPY' }, updatedAt: 1 }],
          trades: [
            {
              id: 'backup-trade',
              symbol: 'BTCUSDT',
              market: 'crypto',
              direction: 'long',
              status: 'open',
              entryPrice: 100,
              exitPrice: null,
              size: 1,
              leverage: 1,
              stopPrice: 90,
              targetPrice: 120,
              fees: 0,
              openedAt: 1,
              closedAt: null,
              strategy: null,
              notes: null,
              tags: [],
              createdAt: 1,
              updatedAt: 1,
            },
          ],
        },
        { theme: 'dark', accent: 'teal', font: 'system', glass: 'off' },
      ),
    )
    expect(await screen.findByText('Replace all data?')).toBeInTheDocument()
    expect(
      screen.getByText(/preferences and settings, appearance, alert rules/),
    ).toBeInTheDocument()
    expect(await listTrades()).toEqual([])
    expect((await db.settings.get(PREFERENCES_KEY))?.value).toEqual({ currency: 'EUR' })

    await user.click(screen.getByRole('button', { name: 'Replace everything' }))
    expect(
      await screen.findByText(
        'Imported (Replace): 1 trade, 0 assets, 1 setting, 0 alert rules, 0 alert events',
      ),
    ).toBeInTheDocument()
    expect((await listTrades()).map((trade) => trade.id)).toEqual(['backup-trade'])
    expect((await db.settings.get(PREFERENCES_KEY))?.value).toEqual({ currency: 'JPY' })
    expect(nativeMocks.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: true })
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('dark')
      expect(document.documentElement.dataset.accent).toBe('teal')
      expect(document.documentElement.dataset.font).toBe('system')
      expect(document.documentElement.dataset.glass).toBe('off')
    })
  })

  it('cancels replace without mutating data or appearance', async () => {
    await setSetting(PREFERENCES_KEY, { currency: 'EUR' })
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole('radio', { name: 'Replace' }))
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(
      input,
      backupFile(
        {
          settings: [{ key: PREFERENCES_KEY, value: { currency: 'JPY' }, updatedAt: 1 }],
          trades: [
            { ...tradeDraft(), id: 'blocked', symbol: 'BLOCKED', createdAt: 1, updatedAt: 1 },
          ],
        },
        { theme: 'dark', accent: 'teal' },
      ),
    )
    await screen.findByText('Replace all data?')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Replace all data?')).not.toBeInTheDocument()
    expect((await db.settings.get(PREFERENCES_KEY))?.value).toEqual({ currency: 'EUR' })
    expect(await listTrades()).toEqual([])
    expect(document.documentElement.dataset.accent).not.toBe('teal')
  })

  it('merges records while keeping local preferences and appearance', async () => {
    localStorage.setItem('clytrade.theme', 'light')
    localStorage.setItem('clytrade.accent', 'rose')
    await setSetting(PREFERENCES_KEY, { currency: 'EUR' })
    const user = userEvent.setup()
    renderPage()
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(
      input,
      backupFile(
        {
          settings: [{ key: PREFERENCES_KEY, value: { currency: 'USD' }, updatedAt: 1 }],
          trades: [{ ...tradeDraft(), id: 'merged', createdAt: 1, updatedAt: 1 }],
        },
        { theme: 'dark', accent: 'teal' },
      ),
    )
    expect(
      await screen.findByText(
        'Imported (Merge): 1 trade, 0 assets, 0 settings, 0 alert rules, 0 alert events',
      ),
    ).toBeInTheDocument()
    expect((await db.settings.get(PREFERENCES_KEY))?.value).toEqual({ currency: 'EUR' })
    expect(localStorage.getItem('clytrade.theme')).toBe('light')
    expect(localStorage.getItem('clytrade.accent')).toBe('rose')
  })

  it('shows a file error inline for invalid backups', async () => {
    const user = userEvent.setup()
    renderPage()
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    await user.upload(input, new File(['not json'], 'bad.json', { type: 'application/json' }))
    expect(await screen.findByText('This file is not valid JSON.')).toBeInTheDocument()
  })

  it('resets everything with the confirmation and returns preferences to defaults', async () => {
    await setSetting(PREFERENCES_KEY, { currency: 'EUR' })
    await setSetting(DATA_GENERATION_KEY, 5)
    await setSetting('lastExportAt', 1234)
    await createTrade(tradeDraft())
    localStorage.setItem('clytrade.theme', 'light')
    localStorage.setItem('clytrade.accent', 'rose')
    localStorage.setItem('clytrade.font', 'system')
    localStorage.setItem('clytrade.glass', 'off')
    localStorage.setItem(ONBOARDING_DONE_KEY, '1')
    const user = userEvent.setup()
    renderPage()
    localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fa')
    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    expect(
      await screen.findByText(/appearance \(theme, accent, font and glass\)/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete everything' }))
    expect(await screen.findByText('All data cleared.')).toBeInTheDocument()
    await waitFor(async () => {
      expect(await db.settings.toArray()).toEqual([
        expect.objectContaining({ key: DATA_GENERATION_KEY, value: 6 }),
      ])
    })
    expect(await listTrades()).toEqual([])
    expect(await getSetting(PREFERENCES_KEY)).toBeUndefined()
    expect(await getLastExportAt()).toBeNull()
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBeNull()
    expect(localStorage.getItem('clytrade.theme')).toBeNull()
    expect(nativeMocks.setNativeBackgroundMonitoring).toHaveBeenCalledWith(false)
    expect(nativeMocks.resetNativeBackgroundState).toHaveBeenCalledOnce()
    expect(nativeMocks.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: false })
    expect(document.documentElement.dataset.accent).toBe('blue')
    expect(document.documentElement.dataset.font).toBe('app')
    expect(document.documentElement.dataset.glass).toBe('on')
  })

  it('surfaces native background reset failure after onboarding re-triggers', async () => {
    function ResetProbe() {
      const sampleNotice = useSampleUndoNotice()
      const inputs = useCalculatorInputs()
      return (
        <p data-testid="reset-probe">
          {sampleNotice ? 'notice' : 'quiet'}:{inputs.risk ?? 'empty'}
        </p>
      )
    }
    await setSetting(PREFERENCES_KEY, { currency: 'EUR' })
    completeOnboarding()
    showSampleUndoNotice()
    setCalculatorInput('risk', 250)
    nativeMocks.resetNativeBackgroundState.mockRejectedValueOnce(new Error('native failed'))
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <SettingsProvider>
          <SettingsI18nBridge>
            <OnboardingProvider>
              <OnboardingGate>
                <DataControlsPage />
              </OnboardingGate>
              <ResetProbe />
            </OnboardingProvider>
          </SettingsI18nBridge>
        </SettingsProvider>
      </ThemeProvider>,
    )
    await screen.findByRole('button', { name: 'Reset all data' })
    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    await user.click(screen.getByRole('button', { name: 'Delete everything' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' }),
    ).toBeInTheDocument()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'All data cleared, but background state could not be reset on this device.',
    )
    expect(screen.queryByText('Could not clear all data.')).not.toBeInTheDocument()
    expect(await getSetting(PREFERENCES_KEY)).toBeUndefined()
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBeNull()
    expect(screen.getByTestId('reset-probe')).toHaveTextContent('quiet:empty')
  })

  it('keeps the reset confirmation open and reports failure', async () => {
    const spy = vi.spyOn(db.settings, 'clear').mockRejectedValueOnce(new Error('reset failed'))
    const user = userEvent.setup()
    renderPage()
    await user.click(screen.getByRole('button', { name: 'Reset all data' }))
    await user.click(screen.getByRole('button', { name: 'Delete everything' }))
    expect(await screen.findByText('Could not clear all data.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete everything' })).toBeInTheDocument()
    spy.mockRestore()
  })

  it('opens third-party notices from a button in a sheet', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => 'ClyTrade third-party notices\nJetBrains Mono',
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderPage()

    expect(screen.queryByRole('link', { name: 'Third-party notices' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Third-party notices' }))

    const dialog = await screen.findByRole('dialog', { name: 'Third-party notices' })
    expect(await within(dialog).findByText(/JetBrains Mono/)).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('third-party-notices.txt'))
    vi.unstubAllGlobals()
  })
})
