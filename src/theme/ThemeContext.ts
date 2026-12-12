import { createContext, useContext } from 'react'
import type { AccentId } from './accents'
import type { FontId } from './fonts'
import type { GlassMode } from './glass'
import type { ThemeId } from './theme'

export interface ThemeContextValue {
  theme: ThemeId
  setTheme: (theme: ThemeId) => void
  accent: AccentId
  setAccent: (accent: AccentId) => void
  font: FontId
  setFont: (font: FontId) => void
  glass: GlassMode
  setGlass: (glass: GlassMode) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within a ThemeProvider')
  return context
}
