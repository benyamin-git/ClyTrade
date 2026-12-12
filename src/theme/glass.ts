export type GlassMode = 'on' | 'off'

export const GLASS_MODES: readonly GlassMode[] = ['on', 'off']

export const DEFAULT_GLASS: GlassMode = 'on'

const GLASS_STORAGE_KEY = 'clytrade.glass'

const GLASS_MODE_SET = new Set<string>(GLASS_MODES)

export function isGlassMode(value: unknown): value is GlassMode {
  return typeof value === 'string' && GLASS_MODE_SET.has(value)
}

export function readStoredGlass(): GlassMode {
  try {
    const stored = localStorage.getItem(GLASS_STORAGE_KEY)
    if (isGlassMode(stored)) return stored
    const fromDocument = document.documentElement.dataset.glass
    if (isGlassMode(fromDocument)) return fromDocument
    return DEFAULT_GLASS
  } catch {
    return DEFAULT_GLASS
  }
}

export function writeStoredGlass(glass: GlassMode): void {
  try {
    localStorage.setItem(GLASS_STORAGE_KEY, glass)
  } catch {
    // storage unavailable
  }
}
