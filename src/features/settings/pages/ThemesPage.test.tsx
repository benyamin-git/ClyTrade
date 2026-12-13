import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { I18nProvider } from '@/i18n/I18nProvider'
import { ACCENTS } from '@/theme/accents'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { ThemesPage } from './ThemesPage'

function renderPage() {
  render(
    <ThemeProvider>
      <I18nProvider>
        <ThemesPage />
      </I18nProvider>
    </ThemeProvider>,
  )
}

describe('ThemesPage', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
    delete document.documentElement.dataset.font
    delete document.documentElement.dataset.glass
  })

  it('renders the theme gallery and every accent', () => {
    renderPage()

    expect(screen.getByRole('heading', { name: 'Themes' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Accent' })).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^(Light|Dark|OLED)$/ })).toHaveLength(3)
    expect(
      screen.getAllByRole('button', { name: /^(Blue|Teal|Green|Orange|Rose|Violet)$/ }),
    ).toHaveLength(ACCENTS.length)
  })

  it('marks the active theme and accent with a check and aria-pressed', () => {
    renderPage()

    const light = screen.getByRole('button', { name: 'Light' })
    const dark = screen.getByRole('button', { name: 'Dark' })
    const blue = screen.getByRole('button', { name: 'Blue' })

    expect(light).toHaveAttribute('aria-pressed', 'false')
    expect(dark).toHaveAttribute('aria-pressed', 'true')
    expect(dark.querySelector('svg')).not.toBeNull()
    expect(light.querySelector('svg')).toBeNull()

    expect(blue).toHaveAttribute('aria-pressed', 'true')
    expect(blue.querySelector('svg')).not.toBeNull()
  })

  it('renders each preview in its own theme and the current accent', () => {
    renderPage()

    const light = screen.getByRole('button', { name: 'Light' })
    const dark = screen.getByRole('button', { name: 'Dark' })
    const oled = screen.getByRole('button', { name: 'OLED' })

    expect(light.querySelector('[data-theme="light"]')).toHaveAttribute('data-accent', 'blue')
    expect(dark.querySelector('[data-theme="dark"]')).toHaveAttribute('data-accent', 'blue')
    expect(oled.querySelector('[data-theme="oled"]')).toHaveAttribute('data-accent', 'blue')

    const rose = screen.getByRole('button', { name: 'Rose' })
    const triad = rose.querySelector('[data-accent="rose"]')
    expect(triad).not.toBeNull()
    expect(triad).toHaveAttribute('data-theme', 'dark')
  })

  it('updates the theme provider when a theme or accent is chosen', async () => {
    const user = userEvent.setup()
    renderPage()

    const light = screen.getByRole('button', { name: 'Light' })
    await user.click(light)

    await waitFor(() => {
      expect(document.documentElement.dataset.theme).toBe('light')
    })
    expect(light).toHaveAttribute('aria-pressed', 'true')

    const rose = screen.getByRole('button', { name: 'Rose' })
    await user.click(rose)

    await waitFor(() => {
      expect(document.documentElement.dataset.accent).toBe('rose')
    })
    expect(rose).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Blue' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('offers app and system fonts and applies the choice', async () => {
    const user = userEvent.setup()
    renderPage()

    const app = screen.getByRole('button', { name: 'App font' })
    const system = screen.getByRole('button', { name: 'System font' })
    expect(app).toHaveAttribute('aria-pressed', 'true')
    expect(system).toHaveAttribute('aria-pressed', 'false')

    await user.click(system)

    await waitFor(() => {
      expect(document.documentElement.dataset.font).toBe('system')
    })
    expect(localStorage.getItem('clytrade.font')).toBe('system')
    expect(system).toHaveAttribute('aria-pressed', 'true')
    expect(app).toHaveAttribute('aria-pressed', 'false')
  })

  it('turns glass effects off and back on', async () => {
    const user = userEvent.setup()
    renderPage()

    const toggle = screen.getByRole('switch', { name: 'Glass effects' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')

    await user.click(toggle)

    await waitFor(() => {
      expect(document.documentElement.dataset.glass).toBe('off')
    })
    expect(localStorage.getItem('clytrade.glass')).toBe('off')
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    await user.click(toggle)

    await waitFor(() => {
      expect(document.documentElement.dataset.glass).toBe('on')
    })
    expect(localStorage.getItem('clytrade.glass')).toBe('on')
    expect(toggle).toHaveAttribute('aria-checked', 'true')
  })
})
