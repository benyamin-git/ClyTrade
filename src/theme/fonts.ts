export type FontId = 'app' | 'system'

export const FONTS: readonly FontId[] = ['app', 'system']

export const DEFAULT_FONT: FontId = 'app'

const FONT_STORAGE_KEY = 'clytrade.font'

const FONT_IDS = new Set<string>(FONTS)

export function isFontId(value: unknown): value is FontId {
  return typeof value === 'string' && FONT_IDS.has(value)
}

export function readStoredFont(): FontId {
  try {
    const stored = localStorage.getItem(FONT_STORAGE_KEY)
    if (isFontId(stored)) return stored
    const fromDocument = document.documentElement.dataset.font
    if (isFontId(fromDocument)) return fromDocument
    return DEFAULT_FONT
  } catch {
    return DEFAULT_FONT
  }
}

export function writeStoredFont(font: FontId): void {
  try {
    localStorage.setItem(FONT_STORAGE_KEY, font)
  } catch {
    // storage unavailable
  }
}
