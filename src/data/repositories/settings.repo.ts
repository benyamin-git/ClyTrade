import { db } from '../db'
import { settingRowSchema } from '../models/backup-schemas'
import {
  DEFAULT_PREFERENCES,
  LAST_EXPORT_KEY,
  MARKET_API_KEY,
  MARKET_USAGE_KEY,
  monthKey,
  PREFERENCES_KEY,
  parseMarketUsage,
  parsePreferences,
  preferencesSchema,
  type MarketUsage,
  type Preferences,
  type SettingRow,
} from '../models/settings'

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const row = await db.settings.get(key)
  return row?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  const row: SettingRow = { key, value, updatedAt: Date.now() }
  await db.settings.put(row)
}

export async function getMarketApiKey(): Promise<string | null> {
  const value = await getSetting<unknown>(MARKET_API_KEY)
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export async function setMarketApiKey(key: string | null): Promise<void> {
  const trimmed = key?.trim() ?? ''
  if (!trimmed) {
    await db.settings.delete(MARKET_API_KEY)
    return
  }
  await setSetting(MARKET_API_KEY, trimmed)
}

export async function getMarketUsage(now: number): Promise<MarketUsage> {
  const value = await getSetting<unknown>(MARKET_USAGE_KEY)
  return parseMarketUsage(value, now)
}

export async function recordMarketUsage(count: number, now: number): Promise<MarketUsage> {
  return db.transaction('rw', db.settings, async () => {
    const value = await getSetting<unknown>(MARKET_USAGE_KEY)
    const usage = parseMarketUsage(value, now)
    const next: MarketUsage = {
      month: monthKey(now),
      coingeckoRequests: usage.month === monthKey(now) ? usage.coingeckoRequests : 0,
      nativeCoingeckoRequests: usage.month === monthKey(now) ? usage.nativeCoingeckoRequests : 0,
    }
    next.coingeckoRequests += Math.max(0, Math.floor(count))
    await setSetting(MARKET_USAGE_KEY, next)
    return next
  })
}

export interface NativeMarketUsageStatus {
  month: string
  coingeckoRequests: number
  limit: number
}

export async function mergeNativeMarketUsage(
  status: NativeMarketUsageStatus,
  now: number,
): Promise<MarketUsage> {
  return db.transaction('rw', db.settings, async () => {
    const currentMonth = monthKey(now)
    const usage = parseMarketUsage(await getSetting<unknown>(MARKET_USAGE_KEY), now)
    if (status.month !== currentMonth) return usage
    const native =
      typeof status.coingeckoRequests === 'number' &&
      Number.isFinite(status.coingeckoRequests) &&
      status.coingeckoRequests >= 0
        ? Math.floor(status.coingeckoRequests)
        : 0
    const next: MarketUsage = {
      month: currentMonth,
      coingeckoRequests: usage.coingeckoRequests,
      nativeCoingeckoRequests: native,
    }
    await setSetting(MARKET_USAGE_KEY, next)
    return next
  })
}

export async function getPreferences(): Promise<Preferences> {
  const value = await getSetting<unknown>(PREFERENCES_KEY)
  return parsePreferences(value ?? DEFAULT_PREFERENCES)
}

export async function setPreferences(preferences: Preferences): Promise<void> {
  await setSetting(PREFERENCES_KEY, preferences)
}

export async function updatePreferences(patch: Partial<Preferences>): Promise<void> {
  if (Object.values(patch).some((value) => value === undefined)) {
    throw new Error('preferences patch contains undefined')
  }
  await db.transaction('rw', db.settings, async () => {
    const current = await getPreferences()
    const parsed = preferencesSchema.parse({ ...current, ...patch })
    await setPreferences(parsed)
  })
}

export async function listSettings(): Promise<SettingRow[]> {
  return db.settings.toArray()
}

export async function replaceAllSettings(rows: SettingRow[]): Promise<void> {
  const parsed = rows.map((row) => settingRowSchema.parse(row))
  await db.transaction('rw', db.settings, async () => {
    await db.settings.clear()
    if (parsed.length > 0) await db.settings.bulkAdd(parsed)
  })
}

export async function mergeSettings(rows: SettingRow[]): Promise<void> {
  if (rows.length === 0) return
  await db.settings.bulkPut(rows.map((row) => settingRowSchema.parse(row)))
}

export async function clearSettings(): Promise<void> {
  await db.settings.clear()
}

export async function getLastExportAt(): Promise<number | null> {
  const value = await getSetting<unknown>(LAST_EXPORT_KEY)
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
}

export async function markExported(now = Date.now()): Promise<void> {
  await setSetting(LAST_EXPORT_KEY, now)
}
