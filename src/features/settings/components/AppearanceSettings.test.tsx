import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { AppearanceSettings } from './AppearanceSettings'

function renderSettings(showHeading = true) {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <AppearanceSettings showHeading={showHeading} />
      </I18nProvider>
    </ThemeProvider>,
  )
}

describe('AppearanceSettings', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
    delete document.documentElement.dataset.font
    delete document.documentElement.dataset.glass
  })

  it('renders the shared appearance controls and applies live theme changes', async () => {
    const user = userEvent.setup()
    renderSettings()

    expect(screen.getByRole('heading', { name: 'Themes' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Light' }))
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
    expect(screen.getByRole('switch', { name: 'Glass effects' })).toBeInTheDocument()
  })

  it('can hide the page heading for onboarding', () => {
    renderSettings(false)

    expect(screen.queryByRole('heading', { name: 'Themes' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dark' })).toBeInTheDocument()
  })
})
