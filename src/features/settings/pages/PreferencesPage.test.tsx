import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { db } from '@/data/db'
import { exportBackup } from '@/data/backup'
import { DEFAULT_PREFERENCES, MARKET_API_KEY, PREFERENCES_KEY } from '@/data/models/settings'
import {
  clearSettings,
  getMarketApiKey,
  getPreferences,
  getSetting,
  setMarketApiKey,
  setPreferences,
} from '@/data/repositories/settings.repo'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { chooseOption } from '@/test/chooseOption'
import { PreferencesPage } from './PreferencesPage'

const platform = vi.hoisted(() => ({ current: 'web' as string }))

vi.mock('@/lib/version', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/version')>()
  return {
    ...actual,
    get APP_PLATFORM() {
      return platform.current
    },
  }
})

const notificationPlugin = vi.hoisted(() => ({
  isPermissionGranted: vi.fn(async () => true),
  requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
}))

vi.mock('@tauri-apps/plugin-notification', () => notificationPlugin)

function renderPage() {
  render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesPage />
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

describe('PreferencesPage', () => {
  beforeEach(async () => {
    platform.current = 'web'
    notificationPlugin.isPermissionGranted.mockReset()
    notificationPlugin.isPermissionGranted.mockResolvedValue(true)
    notificationPlugin.requestPermission.mockReset()
    notificationPlugin.requestPermission.mockResolvedValue('granted')
    await clearSettings()
  })

  it('keeps the selected language when the currency changes', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'fa' })
    renderPage()

    await chooseOption(user, await screen.findByLabelText('زبان'), 'English')
    await waitFor(async () => {
      expect((await getPreferences()).language).toBe('en')
    })

    await chooseOption(user, await screen.findByLabelText('Currency'), 'EUR · €')

    expect(await screen.findByText('Trading defaults')).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
    await waitFor(async () => {
      const stored = await getPreferences()
      expect(stored.currency).toBe('EUR')
      expect(stored.language).toBe('en')
    })
  })

  it('persists the default market', async () => {
    const user = userEvent.setup()
    await setPreferences(DEFAULT_PREFERENCES)
    renderPage()

    await chooseOption(user, await screen.findByLabelText('Default market'), 'Forex')

    await waitFor(async () => {
      expect((await getPreferences()).defaultMarket).toBe('forex')
    })
  })

  it('keeps auto-close in Trading defaults and out of Market data', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    const tradingDefaults = (await screen.findByText('Trading defaults')).closest('section')
    const marketData = screen.getByText('Market data').closest('section')

    expect(tradingDefaults).not.toBeNull()
    expect(marketData).not.toBeNull()
    expect(
      within(tradingDefaults as HTMLElement).getByRole('switch', {
        name: 'Include auto-close for new trades',
      }),
    ).toBeInTheDocument()
    expect(
      within(marketData as HTMLElement).queryByRole('switch', {
        name: 'Include auto-close for new trades',
      }),
    ).not.toBeInTheDocument()
  })

  it('starts directly with the preferences cards without a long top note', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    const firstCard = (await screen.findByText('Trading defaults')).closest('section')

    expect(firstCard).not.toBeNull()
    expect(screen.queryByText(/Changes are saved immediately/)).not.toBeInTheDocument()
    expect((firstCard as HTMLElement).previousElementSibling).toBeNull()
  })

  it('shows background monitoring in Preferences', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    expect(await screen.findByTestId('alerts-background')).toBeInTheDocument()
    expect(screen.getByText('Background monitoring')).toBeInTheDocument()
  })

  it('shows currency and the default stats range in Display', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    const display = (await screen.findByText('Display')).closest('section')

    expect(display).not.toBeNull()
    expect(within(display as HTMLElement).getByLabelText('Currency')).toBeInTheDocument()
    expect(within(display as HTMLElement).getByLabelText('Default stats range')).toBeInTheDocument()
    expect(
      within(display as HTMLElement).getByRole('switch', { name: 'Simplified numbers' }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(within(display as HTMLElement).queryByLabelText('Language')).not.toBeInTheDocument()
  })

  it('toggles simplified numbers in Display', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    const display = (await screen.findByText('Display')).closest('section') as HTMLElement
    const toggle = within(display).getByRole('switch', { name: 'Simplified numbers' })
    await user.click(toggle)

    await waitFor(async () => {
      expect((await getPreferences()).simplifiedNumbers).toBe(false)
    })
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
  })

  it('clamps a below-minimum number before persisting and keeps the other fields', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, currency: 'EUR', language: 'en' })
    renderPage()

    const leverage = await screen.findByLabelText('Leverage')
    await user.clear(leverage)
    await user.type(leverage, '0')
    await user.tab()

    await waitFor(async () => {
      const stored = await getSetting<{ currency: string; leverage: number }>(PREFERENCES_KEY)
      expect(stored?.leverage).toBe(1)
      expect(stored?.currency).toBe('EUR')
    })
  })

  it('commits leverage, fee and maintenance only after blur', async () => {
    const user = userEvent.setup()
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      language: 'en',
      leverage: 10,
      feePercent: 0.05,
      maintenanceMarginPercent: 0.5,
    })
    renderPage()

    const leverage = await screen.findByLabelText('Leverage')
    await user.clear(leverage)
    await user.type(leverage, '25')
    expect((await getPreferences()).leverage).toBe(10)
    await user.tab()
    await waitFor(async () => expect((await getPreferences()).leverage).toBe(25))

    const fee = screen.getByLabelText('Fee per side')
    await user.clear(fee)
    await user.type(fee, '0.2')
    expect((await getPreferences()).feePercent).toBe(0.05)
    await user.tab()
    await waitFor(async () => expect((await getPreferences()).feePercent).toBe(0.2))

    const maintenance = screen.getByLabelText('Maintenance margin')
    await user.clear(maintenance)
    await user.type(maintenance, '2')
    expect((await getPreferences()).maintenanceMarginPercent).toBe(0.5)
    await user.tab()
    await waitFor(async () => expect((await getPreferences()).maintenanceMarginPercent).toBe(2))
  })

  it('shows an inline error for risk above 100 and does not persist it', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', riskPercent: null })
    renderPage()

    const risk = await screen.findByLabelText('Risk per trade')
    await user.type(risk, '150')
    expect(
      await screen.findByText('Risk per trade must be greater than 0 and at most 100.'),
    ).toBeInTheDocument()
    expect(risk).toHaveAttribute('aria-invalid', 'true')
    expect((await getPreferences()).riskPercent).toBeNull()
  })

  it('clears a range error when the number field becomes empty while typing', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', riskPercent: null })
    renderPage()

    const risk = await screen.findByLabelText('Risk per trade')
    await user.type(risk, '150')
    expect(
      await screen.findByText('Risk per trade must be greater than 0 and at most 100.'),
    ).toBeInTheDocument()

    await user.clear(risk)
    await waitFor(() =>
      expect(
        screen.queryByText('Risk per trade must be greater than 0 and at most 100.'),
      ).not.toBeInTheDocument(),
    )
    expect(risk).not.toHaveAttribute('aria-invalid', 'true')
    expect((await getPreferences()).riskPercent).toBeNull()
  })

  it('shows inline errors for zero and negative account and risk values', async () => {
    const user = userEvent.setup()
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      language: 'en',
      accountSize: null,
      riskPercent: null,
    })
    renderPage()

    const account = await screen.findByLabelText('Account size')
    await user.type(account, '0')
    expect(await screen.findByText('Account size must be greater than 0.')).toBeInTheDocument()
    expect((await getPreferences()).accountSize).toBeNull()

    const risk = screen.getByLabelText('Risk per trade')
    await user.type(risk, '-1')
    expect(
      await screen.findByText('Risk per trade must be greater than 0 and at most 100.'),
    ).toBeInTheDocument()
    expect((await getPreferences()).riskPercent).toBeNull()
  })

  it('saves blank account size and risk as null', async () => {
    const user = userEvent.setup()
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      language: 'en',
      accountSize: 1000,
      riskPercent: 2,
    })
    renderPage()

    const account = await screen.findByLabelText('Account size')
    await user.clear(account)
    await user.tab()
    const risk = screen.getByLabelText('Risk per trade')
    await user.clear(risk)
    await user.tab()
    await waitFor(async () => {
      const stored = await getPreferences()
      expect(stored.accountSize).toBeNull()
      expect(stored.riskPercent).toBeNull()
    })
  })

  it('keeps a populated account size when unparseable text is typed and restores it on blur', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', accountSize: 1000 })
    renderPage()

    const account = await screen.findByLabelText('Account size')
    await user.clear(account)
    await user.type(account, 'abc')

    expect(await screen.findByText('Account size must be greater than 0.')).toBeInTheDocument()
    expect((await getPreferences()).accountSize).toBe(1000)

    await user.tab()
    expect(account).toHaveValue('1000')
    await waitFor(() =>
      expect(screen.queryByText('Account size must be greater than 0.')).not.toBeInTheDocument(),
    )
    expect((await getPreferences()).accountSize).toBe(1000)
  })

  it('persists valid nullable values on blur', async () => {
    const user = userEvent.setup()
    await setPreferences({
      ...DEFAULT_PREFERENCES,
      language: 'en',
      accountSize: null,
      riskPercent: null,
    })
    renderPage()

    const account = await screen.findByLabelText('Account size')
    await user.type(account, '5000')
    await user.tab()
    await waitFor(async () => expect((await getPreferences()).accountSize).toBe(5000))

    const risk = screen.getByLabelText('Risk per trade')
    await user.type(risk, '2')
    await user.tab()
    await waitFor(async () => expect((await getPreferences()).riskPercent).toBe(2))
  })

  it('persists the provider, auto-close default and key without exporting the key', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    await chooseOption(user, await screen.findByLabelText('Price provider'), 'CoinGecko')
    await waitFor(async () => {
      expect((await getPreferences()).priceProvider).toBe('coingecko')
    })

    const key = await screen.findByLabelText('CoinGecko API key')
    await user.type(key, 'demo-key')
    await user.tab()
    await waitFor(async () => {
      expect(await getMarketApiKey()).toBe('demo-key')
    })

    const fees = screen.getByRole('switch', { name: 'Include fees in risk' })
    expect(fees).toHaveAttribute('aria-checked', 'true')
    await user.click(fees)
    await waitFor(async () => {
      expect((await getPreferences()).feesInRisk).toBe(false)
    })

    const autoClose = screen.getByRole('switch', {
      name: 'Include auto-close for new trades',
    })
    expect(autoClose).toHaveAttribute('aria-checked', 'false')
    await user.click(autoClose)
    await waitFor(async () => {
      expect((await getPreferences()).autoCloseByDefault).toBe(true)
    })

    const backup = await exportBackup()
    expect(backup.data.settings.some((row) => row.key === MARKET_API_KEY)).toBe(false)
  })

  it('loads and clears a saved key', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    await setMarketApiKey('saved-key')
    renderPage()

    await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => {
      expect(screen.getByLabelText('CoinGecko API key')).toHaveValue('saved-key')
    })

    await user.click(screen.getByRole('button', { name: 'Clear key' }))

    await waitFor(async () => {
      expect(await getMarketApiKey()).toBeNull()
    })
    expect(screen.getByLabelText('CoinGecko API key')).toHaveValue('')
  })

  it('shows the native notification permission instead of unsupported', async () => {
    platform.current = 'android'
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    expect(await screen.findByText('Allowed')).toBeInTheDocument()
    expect(screen.queryByText('Not supported')).not.toBeInTheDocument()
  })

  it('shows the Windows close behavior and persists the choice', async () => {
    platform.current = 'windows'
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    await chooseOption(user, await screen.findByLabelText('When closing'), 'Hide to tray')

    await waitFor(async () => {
      expect((await getPreferences()).windowsCloseBehavior).toBe('tray')
    })
  })

  it('shows the Windows close behavior select only once', async () => {
    platform.current = 'windows'
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    await screen.findByText('Trading defaults')

    expect(screen.getAllByLabelText('When closing')).toHaveLength(1)
  })

  it('hides the Windows close behavior off Windows', async () => {
    platform.current = 'web'
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    renderPage()

    await screen.findByText('Trading defaults')

    expect(screen.queryByLabelText('When closing')).not.toBeInTheDocument()
  })

  it('toggles key visibility', async () => {
    const user = userEvent.setup()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    await setMarketApiKey('saved-key')
    renderPage()

    await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => {
      expect(screen.getByLabelText('CoinGecko API key')).toHaveValue('saved-key')
    })
    expect(screen.getByLabelText('CoinGecko API key')).toHaveAttribute('type', 'password')

    await user.click(screen.getByRole('button', { name: 'Show key' }))

    await waitFor(() => {
      expect(screen.getByLabelText('CoinGecko API key')).toHaveAttribute('type', 'text')
    })
  })
})

describe('PreferencesPage persistence feedback', () => {
  beforeEach(async () => {
    platform.current = 'web'
    notificationPlugin.isPermissionGranted.mockReset()
    notificationPlugin.isPermissionGranted.mockResolvedValue(true)
    notificationPlugin.requestPermission.mockReset()
    notificationPlugin.requestPermission.mockResolvedValue('granted')
    await clearSettings()
  })

  it('saves the CoinGecko key explicitly with success feedback without remounting the field', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    const user = userEvent.setup()
    renderPage()

    const key = await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => expect(key).toHaveValue(''))
    await user.type(key, 'demo-key')
    await user.click(screen.getByRole('button', { name: 'Save key' }))

    expect(await screen.findByText('CoinGecko key saved.')).toBeInTheDocument()
    await waitFor(async () => expect(await getMarketApiKey()).toBe('demo-key'))
    expect(screen.getByLabelText('CoinGecko API key')).toBe(key)
    expect(key).toHaveValue('demo-key')
  })

  it('keeps the typed key and reports a failed key save', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    const user = userEvent.setup()
    renderPage()

    const key = await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => expect(key).toHaveValue(''))
    await user.type(key, 'demo-key')
    const spy = vi.spyOn(db.settings, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await user.click(screen.getByRole('button', { name: 'Save key' }))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not save the CoinGecko key. Try again.',
      )
      expect(key).toHaveValue('demo-key')
      expect(await getMarketApiKey()).toBeNull()
    } finally {
      spy.mockRestore()
    }
  })

  it('keeps the saved key when clearing fails', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    await setMarketApiKey('saved-key')
    const user = userEvent.setup()
    renderPage()

    const key = await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => expect(key).toHaveValue('saved-key'))
    const spy = vi.spyOn(db.settings, 'delete').mockRejectedValueOnce(new Error('delete failed'))
    try {
      await user.click(screen.getByRole('button', { name: 'Clear key' }))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not save the CoinGecko key. Try again.',
      )
      expect(key).toHaveValue('saved-key')
      expect(await getMarketApiKey()).toBe('saved-key')
    } finally {
      spy.mockRestore()
    }
  })

  it('does not let an older failed preference write overwrite a newer success', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    const user = userEvent.setup()
    renderPage()

    const market = await screen.findByLabelText('Default market')
    let rejectPut: (reason: Error) => void = () => undefined
    const pendingPut = new Promise<void>((_resolve, reject) => {
      rejectPut = reject
    })
    const putSpy = vi.spyOn(db.settings, 'put').mockImplementationOnce((async () => {
      await pendingPut
    }) as never)
    try {
      await chooseOption(user, market, 'Forex')
      await chooseOption(user, market, 'Crypto')
      await act(async () => {
        rejectPut(new Error('write failed'))
        await pendingPut.catch(() => undefined)
      })
      await waitFor(async () => expect((await getPreferences()).defaultMarket).toBe('crypto'))
      expect(screen.queryByText('Could not save preferences. Try again.')).not.toBeInTheDocument()
    } finally {
      rejectPut(new Error('write failed'))
      putSpy.mockRestore()
    }
  })

  it('reports a failed preference update', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    const user = userEvent.setup()
    renderPage()

    await screen.findByLabelText('Default market')
    const spy = vi.spyOn(db.settings, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await chooseOption(user, screen.getByLabelText('Default market'), 'Forex')
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not save preferences. Try again.',
      )
      expect((await getPreferences()).defaultMarket).toBe('unspecified')
    } finally {
      spy.mockRestore()
    }
  })

  it('clears the key even when a blur save is still in flight', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    await setMarketApiKey('old-key')
    const user = userEvent.setup()
    renderPage()

    const key = await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => expect(key).toHaveValue('old-key'))
    let resolvePut: () => void = () => undefined
    const pendingPut = new Promise<void>((resolve) => {
      resolvePut = resolve
    })
    const putSpy = vi.spyOn(db.settings, 'put').mockImplementationOnce((async () => {
      await pendingPut
    }) as never)
    try {
      await user.clear(key)
      await user.type(key, 'edited-key')
      fireEvent.blur(key)
      await waitFor(() => expect(putSpy).toHaveBeenCalledOnce())
      fireEvent.click(screen.getByRole('button', { name: 'Clear key' }))
      resolvePut()
      await waitFor(async () => expect(await getMarketApiKey()).toBeNull())
      expect(key).toHaveValue('')
    } finally {
      resolvePut()
      putSpy.mockRestore()
    }
  })

  it('keeps newer key text typed after clearing while the clear write is pending', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    await setMarketApiKey('old-key')
    const user = userEvent.setup()
    renderPage()

    const key = await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => expect(key).toHaveValue('old-key'))
    let resolveDelete: () => void = () => undefined
    const pendingDelete = new Promise<void>((resolve) => {
      resolveDelete = resolve
    })
    const deleteSetting = db.settings.delete.bind(db.settings)
    const deleteSpy = vi.spyOn(db.settings, 'delete').mockImplementationOnce((async (
      key: string,
    ) => {
      await pendingDelete
      await deleteSetting(key)
    }) as never)
    try {
      await user.click(screen.getByRole('button', { name: 'Clear key' }))
      await waitFor(() => expect(deleteSpy).toHaveBeenCalledOnce())
      await user.clear(key)
      await user.type(key, 'new-key')
      resolveDelete()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save key' })).toBeEnabled())
      expect(await getMarketApiKey()).toBeNull()
      expect(key).toHaveValue('new-key')

      fireEvent.blur(key)
      await waitFor(async () => expect(await getMarketApiKey()).toBe('new-key'))
      expect(key).toHaveValue('new-key')
    } finally {
      resolveDelete()
      deleteSpy.mockRestore()
    }
  })

  it('keeps newer key text typed after Save while the save is pending', async () => {
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en' })
    const user = userEvent.setup()
    renderPage()

    const key = await screen.findByLabelText('CoinGecko API key')
    await waitFor(() => expect(key).toHaveValue(''))
    let resolvePut: () => void = () => undefined
    const pendingPut = new Promise<void>((resolve) => {
      resolvePut = resolve
    })
    const putSpy = vi.spyOn(db.settings, 'put').mockImplementationOnce((async () => {
      await pendingPut
    }) as never)
    try {
      await user.type(key, 'first-key')
      await user.click(screen.getByRole('button', { name: 'Save key' }))
      await waitFor(() => expect(putSpy).toHaveBeenCalledOnce())
      await user.clear(key)
      await user.type(key, 'newer-key')
      resolvePut()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save key' })).toBeEnabled())
      expect(key).toHaveValue('newer-key')

      fireEvent.blur(key)
      await waitFor(async () => expect(await getMarketApiKey()).toBe('newer-key'))
      expect(key).toHaveValue('newer-key')
    } finally {
      resolvePut()
      putSpy.mockRestore()
    }
  })
})
