import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTheme } from './ThemeContext'
import { ThemeProvider } from './ThemeProvider'

const originalMatchMedia = window.matchMedia

function stubSystemScheme(initialLight: boolean) {
  const listeners = new Set<(event: MediaQueryListEvent) => void>()
  const media = {
    matches: initialLight,
    media: '(prefers-color-scheme: light)',
    onchange: null,
    addEventListener(_type: string, listener: (event: MediaQueryListEvent) => void) {
      listeners.add(listener)
    },
    removeEventListener(_type: string, listener: (event: MediaQueryListEvent) => void) {
      listeners.delete(listener)
    },
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  }
  window.matchMedia = vi.fn(() => media) as unknown as typeof window.matchMedia
  return (light: boolean) => {
    media.matches = light
    for (const listener of listeners) listener({ matches: light } as MediaQueryListEvent)
  }
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
    delete document.documentElement.dataset.font
    delete document.documentElement.dataset.glass
  })

  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('applies the default accent, app font and glass on instead of clearing them', () => {
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.accent).toBe('blue')
    expect(document.documentElement.dataset.font).toBe('app')
    expect(document.documentElement.dataset.glass).toBe('on')
  })

  it('applies a stored system font', () => {
    localStorage.setItem('clytrade.font', 'system')
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.font).toBe('system')
  })

  it('writes the font when it is changed', () => {
    function PickSystemFont() {
      const { setFont } = useTheme()
      return (
        <button type="button" onClick={() => setFont('system')}>
          system font
        </button>
      )
    }

    render(
      <ThemeProvider>
        <PickSystemFont />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.font).toBe('app')

    fireEvent.click(screen.getByRole('button', { name: 'system font' }))
    expect(localStorage.getItem('clytrade.font')).toBe('system')
    expect(document.documentElement.dataset.font).toBe('system')
  })

  it('applies a stored glass preference and writes it back', () => {
    localStorage.setItem('clytrade.glass', 'off')
    function TurnGlassOn() {
      const { setGlass } = useTheme()
      return (
        <button type="button" onClick={() => setGlass('on')}>
          glass on
        </button>
      )
    }

    render(
      <ThemeProvider>
        <TurnGlassOn />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.glass).toBe('off')

    fireEvent.click(screen.getByRole('button', { name: 'glass on' }))
    expect(localStorage.getItem('clytrade.glass')).toBe('on')
    expect(document.documentElement.dataset.glass).toBe('on')
  })

  it('migrates a legacy stored accent and writes it back', () => {
    localStorage.setItem('clytrade.accent', 'purple')
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.accent).toBe('violet')
    expect(localStorage.getItem('clytrade.accent')).toBe('violet')
  })

  it('applies a stored preset accent', () => {
    localStorage.setItem('clytrade.accent', 'rose')
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.accent).toBe('rose')
  })
})

describe('ThemeProvider system color scheme', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
    delete document.documentElement.dataset.font
    delete document.documentElement.dataset.glass
  })

  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('follows the system scheme when no theme was chosen', () => {
    const setSystemLight = stubSystemScheme(true)
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.theme).toBe('light')

    act(() => setSystemLight(false))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('does not persist the system-resolved theme', () => {
    stubSystemScheme(true)
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(localStorage.getItem('clytrade.theme')).toBeNull()
  })

  it('keeps a stored theme regardless of system changes', () => {
    localStorage.setItem('clytrade.theme', 'light')
    const setSystemLight = stubSystemScheme(false)
    render(
      <ThemeProvider>
        <div />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.theme).toBe('light')

    act(() => setSystemLight(false))
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('stops following the system after an explicit choice', () => {
    const setSystemLight = stubSystemScheme(false)

    function PickLightTheme() {
      const { setTheme } = useTheme()
      return (
        <button type="button" onClick={() => setTheme('light')}>
          light
        </button>
      )
    }

    render(
      <ThemeProvider>
        <PickLightTheme />
      </ThemeProvider>,
    )
    expect(document.documentElement.dataset.theme).toBe('dark')

    fireEvent.click(screen.getByRole('button', { name: 'light' }))
    expect(localStorage.getItem('clytrade.theme')).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')

    act(() => setSystemLight(false))
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})

describe('ThemeProvider appearance restore and reset', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
    delete document.documentElement.dataset.accent
    delete document.documentElement.dataset.font
    delete document.documentElement.dataset.glass
  })

  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('restores concrete backup appearance and clears follow-system', () => {
    stubSystemScheme(false)
    function Restore() {
      const { restoreAppearance } = useTheme()
      return (
        <button
          type="button"
          onClick={() =>
            restoreAppearance({ theme: 'light', accent: 'rose', font: 'system', glass: 'off' })
          }
        >
          restore
        </button>
      )
    }
    render(
      <ThemeProvider>
        <Restore />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'restore' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(document.documentElement.dataset.accent).toBe('rose')
    expect(document.documentElement.dataset.font).toBe('system')
    expect(document.documentElement.dataset.glass).toBe('off')
    expect(localStorage.getItem('clytrade.theme')).toBe('light')
  })

  it('restores follows-system when requested and resetAppearance returns defaults', () => {
    const setSystemLight = stubSystemScheme(true)
    function Controls() {
      const { restoreAppearance, resetAppearance } = useTheme()
      return (
        <>
          <button
            type="button"
            onClick={() =>
              restoreAppearance({
                theme: 'dark',
                accent: 'teal',
                font: 'system',
                glass: 'off',
                followsSystem: true,
              })
            }
          >
            restore
          </button>
          <button type="button" onClick={() => resetAppearance()}>
            reset
          </button>
        </>
      )
    }
    render(
      <ThemeProvider>
        <Controls />
      </ThemeProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'restore' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('clytrade.theme')).toBeNull()
    expect(document.documentElement.dataset.accent).toBe('teal')
    act(() => setSystemLight(false))
    expect(document.documentElement.dataset.theme).toBe('dark')

    fireEvent.click(screen.getByRole('button', { name: 'reset' }))
    expect(document.documentElement.dataset.accent).toBe('blue')
    expect(document.documentElement.dataset.font).toBe('app')
    expect(document.documentElement.dataset.glass).toBe('on')
    expect(localStorage.getItem('clytrade.theme')).toBeNull()
  })

  it('exposes whether the theme is following the system', async () => {
    const { isFollowingSystemTheme } = await import('./theme')
    localStorage.setItem('clytrade.theme', 'light')
    expect(isFollowingSystemTheme()).toBe(false)
    localStorage.removeItem('clytrade.theme')
    expect(isFollowingSystemTheme()).toBe(true)
  })
})
