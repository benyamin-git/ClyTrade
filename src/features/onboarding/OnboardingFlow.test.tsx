import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { SampleUndoBanner } from '@/app/SampleUndoBanner'
import { db } from '@/data/db'
import { setDatabaseBlockState } from '@/data/dbBlock'
import { DEFAULT_PREFERENCES, PREFERENCES_KEY } from '@/data/models/settings'
import { getPreferences, setPreferences } from '@/data/repositories/settings.repo'
import { clearTrades, createTrade, listTrades } from '@/data/repositories/trades.repo'
import { hasSampleData } from '@/data/sampleData'
import { PreferencesPage } from '@/features/settings/pages/PreferencesPage'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { chooseOption } from '@/test/chooseOption'
import { I18nProvider } from '@/i18n/I18nProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'

const nativeMocks = vi.hoisted(() => ({
  resetNativeBackgroundState: vi.fn<(options?: { preserveUsage?: boolean }) => Promise<undefined>>(
    async () => undefined,
  ),
}))

vi.mock('@/lib/native', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/native')>()
  return { ...actual, resetNativeBackgroundState: nativeMocks.resetNativeBackgroundState }
})
import { OnboardingGate } from './OnboardingGate'
import { OnboardingProvider, useOnboarding } from './OnboardingContext'
import { OnboardingFlow } from './OnboardingFlow'
import { DataStep } from './steps/DataStep'
import {
  completeOnboarding,
  isOnboardingComplete,
  ONBOARDING_DONE_KEY,
  resetOnboarding,
} from './state'

function Runtime() {
  const { reopen } = useOnboarding()
  const [count, setCount] = useState(0)
  return (
    <div data-testid="runtime">
      <span data-testid="runtime-count">{count}</span>
      <button type="button" onClick={() => setCount((value) => value + 1)}>
        Increment
      </button>
      <button type="button" onClick={reopen}>
        Run setup again
      </button>
      <SampleUndoBanner />
    </div>
  )
}

function Providers({
  children,
  onFirstRunComplete,
}: {
  children: React.ReactNode
  onFirstRunComplete?: () => void
}) {
  return (
    <ThemeProvider>
      <SettingsProvider>
        <SettingsI18nBridge>
          <OnboardingProvider onFirstRunComplete={onFirstRunComplete}>
            <OnboardingGate>{children}</OnboardingGate>
          </OnboardingProvider>
        </SettingsI18nBridge>
      </SettingsProvider>
    </ThemeProvider>
  )
}

function renderApp(onFirstRunComplete = vi.fn()) {
  render(
    <Providers onFirstRunComplete={onFirstRunComplete}>
      <Runtime />
    </Providers>,
  )
  return { onFirstRunComplete }
}

async function nextStep() {
  await userEvent.setup().click(screen.getByTestId('onboarding-next'))
}

async function goToData() {
  await nextStep()
  await screen.findByRole('heading', { level: 1, name: 'Appearance' })
  await nextStep()
  await screen.findByRole('heading', { level: 1, name: 'Preferences' })
  await nextStep()
  await screen.findByRole('heading', { level: 1, name: 'Choose your starting data' })
}

function seedTradeDraft(symbol: string) {
  return {
    symbol,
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
    notes: null,
    tags: [],
  }
}

function backupFile({
  trades = [],
  settings = [],
  ui,
}: {
  trades?: Record<string, unknown>[]
  settings?: Record<string, unknown>[]
  ui?: Record<string, unknown>
} = {}) {
  return new File(
    [
      JSON.stringify({
        app: 'clytrade',
        schemaVersion: 4,
        exportedAt: '2026-01-01T00:00:00.000Z',
        data: {
          trades,
          assets: [],
          settings,
          priceAlerts: [],
          alertEvents: [],
          alertDedupe: [],
          ...(ui ? { ui } : {}),
        },
      }),
    ],
    'backup.json',
    { type: 'application/json' },
  )
}

function backupTrade(id: string, symbol: string) {
  return {
    ...seedTradeDraft(symbol),
    id,
    createdAt: 1,
    updatedAt: 1,
  }
}

beforeEach(async () => {
  nativeMocks.resetNativeBackgroundState.mockClear()
  await clearTrades()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Onboarding first-run flow', () => {
  it('walks all five steps with live language, theme, validation and finish', async () => {
    const user = userEvent.setup()
    const { onFirstRunComplete } = renderApp()

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('runtime')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Skip setup' })).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'فارسی' }))
    await waitFor(() => expect(document.documentElement.dir).toBe('rtl'))
    await user.click(screen.getByRole('radio', { name: 'English' }))
    await waitFor(() => expect(document.documentElement.dir).toBe('ltr'))

    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Appearance' })
    await user.click(screen.getByRole('button', { name: 'Light' }))
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))

    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Preferences' })
    const risk = await screen.findByLabelText('Risk per trade')
    await user.type(risk, '150')
    expect(
      await screen.findByText('Fix the highlighted preferences before continuing.'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('onboarding-next')).toBeDisabled()

    await user.clear(risk)
    await user.type(risk, '2')
    expect(
      screen.queryByText('Fix the highlighted preferences before continuing.'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('onboarding-next')).toBeEnabled()

    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Choose your starting data' })
    await waitFor(() => expect(screen.getByTestId('onboarding-next')).toBeEnabled())
    expect(screen.getByRole('button', { name: /Start fresh/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'How the calculator works' })
    expect(screen.getByText('Price levels')).toBeInTheDocument()
    expect(screen.getByText('Worked example')).toBeInTheDocument()

    await user.click(screen.getByTestId('onboarding-next'))
    expect(await screen.findByTestId('runtime')).toBeInTheDocument()
    expect(isOnboardingComplete()).toBe(true)
    expect(onFirstRunComplete).toHaveBeenCalledOnce()
  })

  it('shows a preference save failure while keeping a field-valid Preferences step advancing', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await nextStep()
    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Preferences' })
    const market = await screen.findByLabelText('Default market')
    const spy = vi.spyOn(db.settings, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await chooseOption(user, market, 'Forex')
      expect(await screen.findByText('Could not save preferences. Try again.')).toBeInTheDocument()
      expect(screen.getByTestId('onboarding-next')).toBeEnabled()

      await nextStep()
      await screen.findByRole('heading', { level: 1, name: 'Choose your starting data' })
      expect(await screen.findByText('Could not save preferences. Try again.')).toBeInTheDocument()
      expect(screen.getByTestId('onboarding-next')).toBeDisabled()
    } finally {
      spy.mockRestore()
    }
  })

  it('keeps a rejected preference save visible after advancing and clears it after a retry', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await nextStep()
    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Preferences' })
    const market = await screen.findByLabelText('Default market')
    let rejectPut: (reason: Error) => void = () => undefined
    const pendingPut = new Promise<void>((_resolve, reject) => {
      rejectPut = reject
    })
    let spy = vi.spyOn(db.settings, 'put').mockImplementationOnce((async () => {
      await pendingPut
    }) as never)
    try {
      await chooseOption(user, market, 'Forex')
      expect(screen.getByTestId('onboarding-next')).toBeEnabled()

      await nextStep()
      await screen.findByRole('heading', { level: 1, name: 'Choose your starting data' })
      expect(screen.getByTestId('onboarding-next')).toBeDisabled()

      await act(async () => {
        rejectPut(new Error('write failed'))
        await pendingPut.catch(() => undefined)
      })
      expect(await screen.findByText('Could not save preferences. Try again.')).toBeInTheDocument()
      expect(screen.getByTestId('onboarding-next')).toBeDisabled()

      await user.click(screen.getByTestId('onboarding-back'))
      await screen.findByRole('heading', { level: 1, name: 'Preferences' })
      expect(await screen.findByText('Could not save preferences. Try again.')).toBeInTheDocument()

      spy.mockRestore()
      spy = vi.spyOn(db.settings, 'put')
      await chooseOption(user, screen.getByLabelText('Default market'), 'Crypto')
      await waitFor(async () => expect((await getPreferences()).defaultMarket).toBe('crypto'))
      await waitFor(() =>
        expect(
          screen.queryByText('Could not save preferences. Try again.'),
        ).not.toBeInTheDocument(),
      )
      expect(screen.getByTestId('onboarding-next')).toBeEnabled()
    } finally {
      spy.mockRestore()
    }
  })

  it('shows a loading state while the existing-data check is unresolved', () => {
    const onChoiceChange = vi.fn()
    render(
      <I18nProvider preference="en">
        <DataStep
          existingData={null}
          choice="fresh"
          onChoiceChange={onChoiceChange}
          backup={null}
          backupName={null}
          onBackupLoaded={() => {}}
          importMode="merge"
          onImportModeChange={() => {}}
          error={null}
          onError={() => {}}
          busy={false}
          onBusyChange={() => {}}
        />
      </I18nProvider>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
    expect(screen.queryByRole('button', { name: /Start fresh/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Keep current data/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Import a backup/ })).not.toBeInTheDocument()
  })

  it('shows a blocked database message instead of loading forever during onboarding', async () => {
    setDatabaseBlockState('blocked')
    renderApp()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Another ClyTrade tab is using a different version. Close other tabs, then reload.',
    )
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument()
  })

  it('keeps existing data and prefilled preferences for an upgrade', async () => {
    await createTrade(seedTradeDraft('OLD'))
    await setPreferences({ ...DEFAULT_PREFERENCES, accountSize: 1000, riskPercent: 1 })
    renderApp()

    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await nextStep()
    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Preferences' })
    expect(await screen.findByLabelText('Account size')).toHaveValue('1000')
    expect(screen.getByLabelText('Risk per trade')).toHaveValue('1')

    await nextStep()
    await screen.findByRole('heading', { level: 1, name: 'Choose your starting data' })
    expect(screen.getByRole('button', { name: /Keep current data/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.queryByRole('button', { name: /Start fresh/ })).not.toBeInTheDocument()

    await nextStep()
    await userEvent.setup().click(screen.getByTestId('onboarding-next'))
    await screen.findByTestId('runtime')
    expect((await listTrades()).map((trade) => trade.symbol)).toEqual(['OLD'])
  })

  it('loads samples on finish and shows the landing undo banner', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await goToData()
    await user.click(screen.getByRole('button', { name: /Load sample data/ }))
    await nextStep()
    await user.click(screen.getByTestId('onboarding-next'))

    expect(await screen.findByTestId('runtime')).toBeInTheDocument()
    expect(await hasSampleData()).toBe(true)
    expect(await screen.findByText(/Sample data loaded/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(async () => expect(await hasSampleData()).toBe(false))
  })

  it('imports a backup on an empty database as replace and restores appearance and settings', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await goToData()
    await user.click(screen.getByRole('button', { name: /Import a backup/ }))
    const input = document.querySelector(
      'input[data-testid="onboarding-backup-file"]',
    ) as HTMLInputElement
    expect(screen.getByTestId('onboarding-next')).toBeDisabled()

    await user.upload(
      input,
      backupFile({
        trades: [backupTrade('backup-trade', 'BACKUP')],
        settings: [
          {
            key: PREFERENCES_KEY,
            value: { ...DEFAULT_PREFERENCES, language: 'en', currency: 'EUR' },
            updatedAt: 1,
          },
        ],
        ui: { theme: 'light', accent: 'rose', font: 'system', glass: 'off' },
      }),
    )
    expect(await screen.findByText('Selected: backup.json')).toBeInTheDocument()
    expect(screen.getByTestId('onboarding-next')).toBeEnabled()

    await nextStep()
    await user.click(screen.getByTestId('onboarding-next'))
    await screen.findByTestId('runtime')

    expect((await listTrades()).map((trade) => trade.id)).toEqual(['backup-trade'])
    expect((await getPreferences()).currency).toBe('EUR')
    expect(nativeMocks.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: true })
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light')
      expect(document.documentElement.dataset.accent).toBe('rose')
      expect(document.documentElement.dataset.font).toBe('system')
      expect(document.documentElement.dataset.glass).toBe('off')
    })
  })

  it('merges records while keeping local preferences and appearance when data exists', async () => {
    await createTrade(seedTradeDraft('LOCAL'))
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', currency: 'USD' })
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await goToData()
    await screen.findByRole('button', { name: /Keep current data/ })
    await user.click(screen.getByRole('button', { name: /Import a backup/ }))
    const input = document.querySelector(
      'input[data-testid="onboarding-backup-file"]',
    ) as HTMLInputElement
    await user.upload(
      input,
      backupFile({
        trades: [backupTrade('backup-trade', 'BACKUP')],
        settings: [
          {
            key: PREFERENCES_KEY,
            value: { ...DEFAULT_PREFERENCES, language: 'en', currency: 'EUR' },
            updatedAt: 1,
          },
        ],
        ui: { theme: 'light', accent: 'rose' },
      }),
    )
    await screen.findByText('Selected: backup.json')
    expect(screen.getByRole('radio', { name: 'Merge' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText(/Merge keeps your local preferences/)).toBeInTheDocument()

    await nextStep()
    await user.click(screen.getByTestId('onboarding-next'))
    await screen.findByTestId('runtime')

    expect((await listTrades()).map((trade) => trade.symbol).sort()).toEqual(['BACKUP', 'LOCAL'])
    expect((await getPreferences()).currency).toBe('USD')
    expect(document.documentElement.dataset.theme).not.toBe('light')
  })

  it('requires replace confirmation with existing data and restores backup settings after it', async () => {
    await createTrade(seedTradeDraft('LOCAL'))
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', currency: 'USD' })
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await goToData()
    await screen.findByRole('button', { name: /Keep current data/ })
    await user.click(screen.getByRole('button', { name: /Import a backup/ }))
    const input = document.querySelector(
      'input[data-testid="onboarding-backup-file"]',
    ) as HTMLInputElement
    await user.upload(
      input,
      backupFile({
        trades: [backupTrade('backup-trade', 'BACKUP')],
        settings: [
          {
            key: PREFERENCES_KEY,
            value: { ...DEFAULT_PREFERENCES, language: 'en', currency: 'EUR' },
            updatedAt: 1,
          },
        ],
        ui: { theme: 'light', accent: 'rose' },
      }),
    )
    await screen.findByText('Selected: backup.json')

    await user.click(screen.getByRole('radio', { name: 'Replace' }))
    let dialog = await screen.findByRole('dialog', { name: 'Replace current data?' })
    expect(dialog).toHaveTextContent(/trades \(1\).*assets \(0\).*alert rules \(0\)/s)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('radio', { name: 'Merge' })).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('radio', { name: 'Replace' }))
    dialog = await screen.findByRole('dialog', { name: 'Replace current data?' })
    await user.click(within(dialog).getByRole('button', { name: 'Replace data' }))
    expect(screen.getByRole('radio', { name: 'Replace' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText(/Replace overwrites trades/)).toBeInTheDocument()

    await nextStep()
    await user.click(screen.getByTestId('onboarding-next'))
    await screen.findByTestId('runtime')

    expect((await listTrades()).map((trade) => trade.id)).toEqual(['backup-trade'])
    expect((await getPreferences()).currency).toBe('EUR')
    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light')
      expect(document.documentElement.dataset.accent).toBe('rose')
    })
  })

  it('shows invalid backup errors inline and keeps the flow on the Data step', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await goToData()
    await user.click(screen.getByRole('button', { name: /Import a backup/ }))
    const input = document.querySelector(
      'input[data-testid="onboarding-backup-file"]',
    ) as HTMLInputElement
    await user.upload(input, new File(['not json'], 'bad.json', { type: 'application/json' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This file is not valid JSON.')
    expect(screen.getByTestId('onboarding-next')).toBeDisabled()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Choose your starting data' }),
    ).toBeInTheDocument()
  })

  it('returns to Data with an error when applying the backup fails', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await goToData()
    await user.click(screen.getByRole('button', { name: /Import a backup/ }))
    const input = document.querySelector(
      'input[data-testid="onboarding-backup-file"]',
    ) as HTMLInputElement
    await user.upload(input, backupFile({ trades: [backupTrade('backup-trade', 'BACKUP')] }))
    await screen.findByText('Selected: backup.json')
    await nextStep()
    const transaction = vi.spyOn(db, 'transaction').mockRejectedValueOnce(new Error('disk full'))
    await user.click(screen.getByTestId('onboarding-next'))

    expect(
      await screen.findByText('Could not import this backup. Check the file and try again.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Choose your starting data' }),
    ).toBeInTheDocument()
    expect(isOnboardingComplete()).toBe(false)
    expect(screen.queryByTestId('runtime')).not.toBeInTheDocument()
    transaction.mockRestore()
  })
})

describe('Onboarding reopen and reset lifecycle', () => {
  it('overlays reopened setup without unmounting runtime and returns on skip', async () => {
    completeOnboarding()
    const user = userEvent.setup()
    renderApp()
    await screen.findByTestId('runtime')
    await user.click(screen.getByRole('button', { name: 'Increment' }))
    await user.click(screen.getByRole('button', { name: 'Increment' }))
    expect(screen.getByTestId('runtime-count')).toHaveTextContent('2')

    await user.click(screen.getByRole('button', { name: 'Run setup again' }))
    expect(await screen.findByRole('dialog', { name: 'Set up ClyTrade' })).toBeInTheDocument()
    expect(screen.getByTestId('runtime-count')).toHaveTextContent('2')
    expect(screen.getByTestId('onboarding-flow')).toHaveAttribute('data-step', '0')

    await user.click(screen.getByRole('button', { name: 'Skip setup' }))
    await waitFor(() => expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument())
    expect(screen.getByTestId('runtime-count')).toHaveTextContent('2')
    expect(isOnboardingComplete()).toBe(true)
  })

  it('closes a reopened overlay on browser back without changing the route', async () => {
    completeOnboarding()
    await new Promise((resolve) => setTimeout(resolve, 0))
    window.history.replaceState(null, '', '#/journal/overview')
    renderApp()
    await screen.findByTestId('runtime')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Run setup again' }))
    expect(await screen.findByRole('dialog', { name: 'Set up ClyTrade' })).toBeInTheDocument()

    act(() => {
      window.history.back()
    })

    await waitFor(() => expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument())
    expect(window.location.hash).toBe('#/journal/overview')
  })

  it('stacks the replace confirmation above the reopened overlay', async () => {
    await createTrade(seedTradeDraft('CURRENT'))
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', currency: 'USD' })
    completeOnboarding()
    const user = userEvent.setup()
    renderApp()
    await screen.findByTestId('runtime')
    await user.click(screen.getByRole('button', { name: 'Run setup again' }))
    expect(await screen.findByRole('dialog', { name: 'Set up ClyTrade' })).toBeInTheDocument()
    await goToData()
    await screen.findByRole('button', { name: /Keep current data/ })
    await user.click(screen.getByRole('button', { name: /Import a backup/ }))
    const input = document.querySelector(
      'input[data-testid="onboarding-backup-file"]',
    ) as HTMLInputElement
    await user.upload(input, backupFile({ trades: [backupTrade('backup-trade', 'BACKUP')] }))
    await screen.findByText('Selected: backup.json')
    await user.click(screen.getByRole('radio', { name: 'Replace' }))

    const dialog = await screen.findByRole('dialog', { name: 'Replace current data?' })
    const overlay = screen.getByTestId('onboarding-flow')
    expect(overlay).toHaveClass('z-[45]')
    expect(overlay).toHaveAttribute('aria-hidden', 'true')
    expect(overlay).toHaveAttribute('inert')
    expect(dialog).not.toHaveAttribute('inert')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
  })

  it('renders reopened setup outside the inert app container and releases scroll lock on close', async () => {
    completeOnboarding()
    const user = userEvent.setup()
    renderApp()
    await screen.findByTestId('runtime')

    await user.click(screen.getByRole('button', { name: 'Run setup again' }))
    const flow = await screen.findByTestId('onboarding-flow')

    expect(flow.closest('[inert]')).toBeNull()
    expect(flow).toHaveClass('fixed')
    expect(flow).not.toHaveClass('relative')
    expect(document.body.style.overflow).toBe('hidden')

    await user.click(screen.getByRole('button', { name: 'Skip setup' }))
    await waitFor(() => expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument())
    expect(document.body.style.overflow).not.toBe('hidden')
    expect(screen.getByTestId('runtime')).toBeInTheDocument()
  })

  it('uses the flow as its viewport-height scroll container and resets scroll between steps', async () => {
    const user = userEvent.setup()
    renderApp()
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    const flow = screen.getByTestId('onboarding-flow')
    expect(flow).toHaveClass('h-dvh')
    expect(flow).not.toHaveClass('min-h-dvh')
    expect(flow).toHaveClass('overflow-y-auto')
    expect(flow.querySelector('footer')).toHaveClass('sticky')
    flow.scrollTop = 240

    await user.click(screen.getByTestId('onboarding-next'))
    await screen.findByRole('heading', { level: 1, name: 'Appearance' })

    expect(flow.scrollTop).toBe(0)
  })

  it('defaults reopened setup to Keep current data when records exist', async () => {
    await createTrade(seedTradeDraft('CURRENT'))
    completeOnboarding()
    const user = userEvent.setup()
    renderApp()
    await screen.findByTestId('runtime')
    await user.click(screen.getByRole('button', { name: 'Run setup again' }))
    await screen.findByTestId('onboarding-flow')
    await goToData()
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Keep current data/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    )
    await user.click(screen.getByRole('button', { name: 'Skip setup' }))
    expect((await listTrades()).map((trade) => trade.symbol)).toEqual(['CURRENT'])
  })

  it('re-triggers onboarding when state resets and keeps completion through replace restore', async () => {
    completeOnboarding()
    renderApp()
    await screen.findByTestId('runtime')
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBe('1')

    await act(async () => {
      resetOnboarding()
    })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('runtime')).not.toBeInTheDocument()
  })

  it('opens setup from the Preferences Setup card and closes it back to Preferences', async () => {
    completeOnboarding()
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <SettingsProvider>
          <SettingsI18nBridge>
            <OnboardingProvider>
              <OnboardingGate>
                <PreferencesPage />
              </OnboardingGate>
            </OnboardingProvider>
          </SettingsI18nBridge>
        </SettingsProvider>
      </ThemeProvider>,
    )
    expect(await screen.findByText('Trading defaults')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Run setup again' }))
    expect(await screen.findByRole('dialog', { name: 'Set up ClyTrade' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Skip setup' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByText('Trading defaults')).toBeInTheDocument()
  })

  it('renders the flow standalone with callbacks for direct tests', async () => {
    const onSkip = vi.fn()
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <SettingsProvider>
          <SettingsI18nBridge>
            <OnboardingFlow onSkip={onSkip} />
          </SettingsI18nBridge>
        </SettingsProvider>
      </ThemeProvider>,
    )
    await screen.findByRole('heading', { level: 1, name: 'Welcome to ClyTrade' })
    await user.click(screen.getByRole('button', { name: 'Skip setup' }))
    expect(onSkip).toHaveBeenCalledOnce()
  })
})
