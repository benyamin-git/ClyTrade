import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_ACCENT, readStoredAccent, writeStoredAccent, type AccentId } from './accents'
import { DEFAULT_FONT, readStoredFont, writeStoredFont, type FontId } from './fonts'
import { DEFAULT_GLASS, readStoredGlass, writeStoredGlass, type GlassMode } from './glass'
import { ThemeContext, type AppearanceInput, type ThemeContextValue } from './ThemeContext'
import {
  DEFAULT_DARK_THEME,
  DEFAULT_LIGHT_THEME,
  isFollowingSystemTheme,
  readStoredTheme,
  syncIosStatusBar,
  syncNativeSystemBar,
  writeStoredTheme,
  type ThemeId,
} from './theme'

function syncThemeColor(): void {
  const meta = document.querySelector('meta[name="theme-color"]')
  if (!meta) return
  requestAnimationFrame(() => {
    const surface = getComputedStyle(document.documentElement)
      .getPropertyValue('--md-sys-color-surface')
      .trim()
    if (surface) meta.setAttribute('content', surface)
  })
}

function systemTheme(): ThemeId {
  return window.matchMedia('(prefers-color-scheme: light)').matches
    ? DEFAULT_LIGHT_THEME
    : DEFAULT_DARK_THEME
}

function applyTheme(theme: ThemeId, accent: AccentId, font: FontId, glass: GlassMode): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.dataset.accent = accent
  root.dataset.font = font
  root.dataset.glass = glass
  syncNativeSystemBar(theme)
  syncIosStatusBar(theme)
  syncThemeColor()
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>(() => readStoredTheme())
  const [accent, setAccentState] = useState<AccentId>(() => readStoredAccent())
  const [font, setFontState] = useState<FontId>(() => readStoredFont())
  const [glass, setGlassState] = useState<GlassMode>(() => readStoredGlass())
  const [followsSystem, setFollowsSystem] = useState(() => isFollowingSystemTheme())

  useEffect(() => {
    applyTheme(theme, accent, font, glass)
    writeStoredAccent(accent)
    writeStoredFont(font)
    writeStoredGlass(glass)
  }, [theme, accent, font, glass])

  useEffect(() => {
    if (!followsSystem) return
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const onChange = (event: MediaQueryListEvent) => {
      setThemeState(event.matches ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [followsSystem])

  const setTheme = useCallback((next: ThemeId) => {
    writeStoredTheme(next)
    setFollowsSystem(false)
    setThemeState(next)
  }, [])

  const setAccent = useCallback((next: AccentId) => {
    setAccentState(next)
  }, [])

  const setFont = useCallback((next: FontId) => {
    setFontState(next)
  }, [])

  const setGlass = useCallback((next: GlassMode) => {
    setGlassState(next)
  }, [])

  const restoreAppearance = useCallback((appearance: AppearanceInput) => {
    if (appearance.followsSystem === true) {
      try {
        localStorage.removeItem('clytrade.theme')
      } catch {
        // storage unavailable
      }
      setFollowsSystem(true)
      setThemeState(systemTheme())
    } else {
      writeStoredTheme(appearance.theme)
      setFollowsSystem(false)
      setThemeState(appearance.theme)
    }
    setAccentState(appearance.accent)
    if (appearance.font) setFontState(appearance.font)
    if (appearance.glass) setGlassState(appearance.glass)
  }, [])

  const resetAppearance = useCallback(() => {
    try {
      localStorage.removeItem('clytrade.theme')
    } catch {
      // storage unavailable
    }
    setFollowsSystem(true)
    setThemeState(systemTheme())
    setAccentState(DEFAULT_ACCENT)
    setFontState(DEFAULT_FONT)
    setGlassState(DEFAULT_GLASS)
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      accent,
      setAccent,
      font,
      setFont,
      glass,
      setGlass,
      restoreAppearance,
      resetAppearance,
    }),
    [
      theme,
      setTheme,
      accent,
      setAccent,
      font,
      setFont,
      glass,
      setGlass,
      restoreAppearance,
      resetAppearance,
    ],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
