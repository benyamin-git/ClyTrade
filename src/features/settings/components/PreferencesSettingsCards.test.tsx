import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SettingsI18nBridge } from '@/app/SettingsI18nBridge'
import { db } from '@/data/db'
import { DEFAULT_PREFERENCES } from '@/data/models/settings'
import { clearSettings, setPreferences } from '@/data/repositories/settings.repo'
import { SettingsProvider } from '@/features/settings/SettingsProvider'
import { chooseOption } from '@/test/chooseOption'
import { PreferencesGate } from './PreferencesGate'
import { PreferencesSettingsCards } from './PreferencesSettingsCards'

function renderCards(props: React.ComponentProps<typeof PreferencesSettingsCards> = {}) {
  return render(
    <SettingsProvider>
      <SettingsI18nBridge>
        <PreferencesGate>
          <PreferencesSettingsCards {...props} />
        </PreferencesGate>
      </SettingsI18nBridge>
    </SettingsProvider>,
  )
}

describe('PreferencesSettingsCards', () => {
  beforeEach(async () => {
    await clearSettings()
    await setPreferences({ ...DEFAULT_PREFERENCES, language: 'en', riskPercent: null })
  })

  it('composes every shared preferences card', async () => {
    renderCards()

    expect(await screen.findByText('Trading defaults')).toBeInTheDocument()
    expect(screen.getByText('Display')).toBeInTheDocument()
    expect(screen.getByText('Market data')).toBeInTheDocument()
    expect(screen.getByText('Interface')).toBeInTheDocument()
  })

  it('toggles the optional Windows close row through its prop', async () => {
    const { rerender } = renderCards({ showWindowsCloseBehavior: false })
    expect(await screen.findByText('Trading defaults')).toBeInTheDocument()
    expect(screen.queryByLabelText('When closing')).not.toBeInTheDocument()

    rerender(
      <SettingsProvider>
        <SettingsI18nBridge>
          <PreferencesGate>
            <PreferencesSettingsCards showWindowsCloseBehavior />
          </PreferencesGate>
        </SettingsI18nBridge>
      </SettingsProvider>,
    )
    expect(await screen.findByLabelText('When closing')).toBeInTheDocument()
  })

  it('reports validation state for onboarding continue gating', async () => {
    const onValidityChange = vi.fn()
    const user = userEvent.setup()
    renderCards({ onValidityChange })

    const risk = await screen.findByLabelText('Risk per trade')
    await waitFor(() => expect(onValidityChange).toHaveBeenLastCalledWith(true))
    await user.type(risk, '150')

    expect(
      await screen.findByText('Risk per trade must be greater than 0 and at most 100.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(onValidityChange).toHaveBeenLastCalledWith(false))
  })

  it('reports invalid validity when a preference save fails', async () => {
    const onValidityChange = vi.fn()
    const user = userEvent.setup()
    renderCards({ onValidityChange })

    await screen.findByLabelText('Default market')
    await waitFor(() => expect(onValidityChange).toHaveBeenLastCalledWith(true))
    const spy = vi.spyOn(db.settings, 'put').mockRejectedValueOnce(new Error('write failed'))
    try {
      await chooseOption(user, screen.getByLabelText('Default market'), 'Forex')
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Could not save preferences. Try again.',
      )
      await waitFor(() => expect(onValidityChange).toHaveBeenLastCalledWith(false))
    } finally {
      spy.mockRestore()
    }
  })

  it('moves focus to the next field on Enter', async () => {
    const user = userEvent.setup()
    renderCards()

    const accountSize = await screen.findByLabelText('Account size')
    accountSize.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Risk per trade')).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(screen.getByLabelText('Leverage')).toHaveFocus()
  })
})
