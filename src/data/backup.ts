import { z } from 'zod'
import { isIos } from '@/lib/platform'
import { isAccentId, readStoredAccent, type AccentId } from '@/theme/accents'
import { isFontId, readStoredFont, type FontId } from '@/theme/fonts'
import { isGlassMode, readStoredGlass, type GlassMode } from '@/theme/glass'
import { isFollowingSystemTheme, isThemeId, readStoredTheme, type ThemeId } from '@/theme/theme'
import { markBackgroundGenerationHandled } from '@/lib/backgroundGeneration'
import { resetNativeBackgroundState } from '@/lib/native'
import { getDataGeneration, setDataGeneration } from './coordinator'
import { db } from './db'
import { alertDedupeRowSchema, pruneAlertDedupeRows } from './models/alertDedupe'
import { assetSchema } from './models/asset'
import { settingRowSchema } from './models/backup-schemas'
import { alertEventSchema, priceAlertSchema } from './models/price'
import {
  DEFAULT_PREFERENCES,
  LOCAL_ONLY_SETTING_KEYS,
  PREFERENCES_KEY,
  type Preferences,
} from './models/settings'
import { tradeSchema } from './models/trade'
import {
  listAlertEvents,
  listAlerts,
  mergeAlertDedupe,
  mergeAlertEvents,
  mergeAlerts,
  replaceAllAlertDedupe,
  replaceAllAlertEvents,
  replaceAllAlerts,
} from './repositories/alerts.repo'
import { listAssets, mergeAssets, replaceAllAssets } from './repositories/assets.repo'
import {
  getPreferences,
  listSettings,
  mergeSettings,
  replaceAllSettings,
} from './repositories/settings.repo'
import { listTrades, mergeTrades, replaceAllTrades } from './repositories/trades.repo'

export { MARKET_API_KEY } from './models/settings'

export const BACKUP_APP_ID = 'clytrade'
export const BACKUP_SCHEMA_VERSION = 4
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024
export const MAX_BACKUP_ROWS = 10_000
export const MAX_BACKUP_SETTINGS = 500

export const backupEnvelopeSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.number().int().positive(),
})

export const backupUiSchema = z.object({
  theme: z.custom<ThemeId>(isThemeId),
  accent: z.custom<AccentId>(isAccentId),
  font: z.custom<FontId>(isFontId).optional(),
  glass: z.custom<GlassMode>(isGlassMode).optional(),
  followsSystem: z.boolean().optional(),
})

export const backupSchema = backupEnvelopeSchema.extend({
  exportedAt: z.string(),
  data: z.object({
    trades: z.array(tradeSchema).max(MAX_BACKUP_ROWS),
    assets: z.array(assetSchema).max(MAX_BACKUP_ROWS),
    settings: z.array(settingRowSchema).max(MAX_BACKUP_SETTINGS),
    priceAlerts: z.array(priceAlertSchema).max(MAX_BACKUP_ROWS).default([]),
    alertEvents: z.array(alertEventSchema).max(MAX_BACKUP_ROWS).default([]),
    alertDedupe: z.array(alertDedupeRowSchema).max(MAX_BACKUP_ROWS).default([]),
    ui: backupUiSchema.optional(),
  }),
})

export type BackupFile = z.infer<typeof backupSchema>
export type ImportMode = 'replace' | 'merge'

export interface ImportSummary {
  trades: number
  assets: number
  settings: number
  priceAlerts: number
  alertEvents: number
  alertDedupe: number
}

const DEVICE_LOCAL_PREFERENCE_KEYS = ['backgroundMonitoring', 'windowsCloseBehavior'] as const

type DeviceLocalPreferences = Pick<Preferences, 'backgroundMonitoring' | 'windowsCloseBehavior'>

function stripDeviceLocalPreferences(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  const copy = { ...(value as Record<string, unknown>) }
  for (const key of DEVICE_LOCAL_PREFERENCE_KEYS) delete copy[key]
  return copy
}

function localDevicePreferenceOverrides(local: DeviceLocalPreferences): Record<string, unknown> {
  const overrides: Record<string, unknown> = {}
  if (local.backgroundMonitoring !== DEFAULT_PREFERENCES.backgroundMonitoring) {
    overrides.backgroundMonitoring = local.backgroundMonitoring
  }
  if (local.windowsCloseBehavior !== DEFAULT_PREFERENCES.windowsCloseBehavior) {
    overrides.windowsCloseBehavior = local.windowsCloseBehavior
  }
  return overrides
}

function applyLocalDevicePreferences(value: unknown, overrides: Record<string, unknown>): unknown {
  if (Object.keys(overrides).length === 0) return value
  const base =
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? { ...(value as Record<string, unknown>) }
      : {}
  return { ...base, ...overrides }
}

function filteredSettings<T extends { key: string; value: unknown }>(rows: T[]): T[] {
  return rows
    .filter((row) => !LOCAL_ONLY_SETTING_KEYS.has(row.key))
    .map((row) =>
      row.key === PREFERENCES_KEY ? { ...row, value: stripDeviceLocalPreferences(row.value) } : row,
    )
}

export async function exportBackup(): Promise<BackupFile> {
  const data = await db.transaction(
    'r',
    [db.trades, db.assets, db.settings, db.priceAlerts, db.alertEvents, db.alertDedupe],
    async () => {
      const [trades, assets, settings, priceAlerts, alertEvents, alertDedupe] = await Promise.all([
        listTrades(),
        listAssets(),
        listSettings(),
        listAlerts(),
        listAlertEvents(),
        db.alertDedupe.toArray(),
      ])
      return { trades, assets, settings, priceAlerts, alertEvents, alertDedupe }
    },
  )
  const settings = filteredSettings(data.settings)
  const alertDedupe = pruneAlertDedupeRows(data.alertDedupe, {
    now: Date.now(),
    maxAgeMs: Number.POSITIVE_INFINITY,
  })
  if (
    data.trades.length > MAX_BACKUP_ROWS ||
    data.assets.length > MAX_BACKUP_ROWS ||
    settings.length > MAX_BACKUP_SETTINGS ||
    data.priceAlerts.length > MAX_BACKUP_ROWS ||
    data.alertEvents.length > MAX_BACKUP_ROWS ||
    alertDedupe.length > MAX_BACKUP_ROWS
  ) {
    throw new BackupError('export-too-many-rows')
  }
  const backup: BackupFile = {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      trades: data.trades,
      assets: data.assets,
      settings,
      priceAlerts: data.priceAlerts,
      alertEvents: data.alertEvents,
      alertDedupe,
      ui: {
        theme: readStoredTheme(),
        accent: readStoredAccent(),
        font: readStoredFont(),
        glass: readStoredGlass(),
        followsSystem: isFollowingSystemTheme(),
      },
    },
  }
  if (new TextEncoder().encode(serializeBackup(backup)).byteLength > MAX_BACKUP_BYTES) {
    throw new BackupError('export-too-large')
  }
  return backup
}

function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2)
}

export function backupFilename(now = new Date()): string {
  const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-')
  return `clytrade-backup-${stamp}.json`
}

export type BackupExportResult = 'shared' | 'downloaded' | 'cancelled'

export async function downloadBackup(backup: BackupFile): Promise<BackupExportResult> {
  const json = serializeBackup(backup)
  const filename = backupFilename()
  if (
    isIos() &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    const file = new File([json], filename, { type: 'application/json' })
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return 'shared'
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      }
    }
  }
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}

export type BackupErrorCode =
  | 'invalid-json'
  | 'invalid-backup'
  | 'future-version'
  | 'duplicate-id'
  | 'file-too-large'
  | 'export-too-large'
  | 'export-too-many-rows'

export class BackupError extends Error {
  readonly code: BackupErrorCode

  constructor(code: BackupErrorCode) {
    super(code)
    this.name = 'BackupError'
    this.code = code
  }
}

export function parseBackup(text: string): BackupFile {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    throw new BackupError('file-too-large')
  }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new BackupError('invalid-json')
  }
  const envelope = backupEnvelopeSchema.safeParse(json)
  if (!envelope.success) {
    throw new BackupError('invalid-backup')
  }
  if (envelope.data.schemaVersion > BACKUP_SCHEMA_VERSION) {
    throw new BackupError('future-version')
  }
  const result = backupSchema.safeParse(json)
  if (!result.success) {
    throw new BackupError('invalid-backup')
  }
  const { trades, assets, settings, priceAlerts, alertEvents, alertDedupe } = result.data.data
  const ids = (rows: { id: string }[]): Set<string> => {
    const seen = new Set<string>()
    for (const row of rows) {
      if (seen.has(row.id)) throw new BackupError('duplicate-id')
      seen.add(row.id)
    }
    return seen
  }
  ids(trades)
  ids(assets)
  ids(priceAlerts)
  ids(alertEvents)
  const settingKeys = new Set<string>()
  for (const row of settings) {
    if (settingKeys.has(row.key)) throw new BackupError('duplicate-id')
    settingKeys.add(row.key)
  }
  const dedupeKeys = new Set<string>()
  for (const row of alertDedupe) {
    if (dedupeKeys.has(row.key)) throw new BackupError('duplicate-id')
    dedupeKeys.add(row.key)
  }
  const isLegacyAutoPrice = envelope.data.schemaVersion < 3
  const isLegacySamples = envelope.data.schemaVersion < 4
  const importedAssets = assets.map((asset) => ({
    ...asset,
    autoPrice: isLegacyAutoPrice ? asset.market === 'crypto' : asset.autoPrice,
    isSample: asset.isSample === true || (isLegacySamples && asset.id.startsWith('sample-asset-')),
    priceUpdatedAt: asset.priceUpdatedAt ?? null,
  }))
  const importedTrades = trades.map((trade) => ({
    ...trade,
    isSample: trade.isSample === true || (isLegacySamples && trade.id.startsWith('sample-trade-')),
  }))
  return {
    ...result.data,
    data: {
      ...result.data.data,
      trades: importedTrades,
      assets: importedAssets,
      settings: filteredSettings(settings),
    },
  }
}

export async function readBackupFile(file: File): Promise<BackupFile> {
  if (file.size > MAX_BACKUP_BYTES) {
    throw new BackupError('file-too-large')
  }
  return parseBackup(await file.text())
}

export async function importBackup(backup: BackupFile, mode: ImportMode): Promise<ImportSummary> {
  const { trades, assets, settings, priceAlerts, alertEvents, alertDedupe } = backup.data
  const importableSettings = filteredSettings(settings)
  if (mode === 'replace') {
    await resetNativeBackgroundState({ preserveUsage: true })
    const { summary, nextGeneration } = await db.transaction(
      'rw',
      [db.trades, db.assets, db.settings, db.priceAlerts, db.alertEvents, db.alertDedupe],
      async () => {
        const previousGeneration = await getDataGeneration()
        const localPreferences = await getPreferences()
        const localDevice: DeviceLocalPreferences = {
          backgroundMonitoring: localPreferences.backgroundMonitoring,
          windowsCloseBehavior: localPreferences.windowsCloseBehavior,
        }
        await replaceAllTrades(trades)
        await replaceAllAssets(assets)
        await replaceAllAlerts(priceAlerts)
        await replaceAllAlertEvents(alertEvents)
        await replaceAllAlertDedupe(alertDedupe)
        const localRows = (await db.settings.toArray()).filter((row) =>
          LOCAL_ONLY_SETTING_KEYS.has(row.key),
        )
        await db.settings.clear()
        if (localRows.length > 0) await db.settings.bulkAdd(localRows)
        const localOverrides = localDevicePreferenceOverrides(localDevice)
        const settingsToImport = importableSettings.map((row) =>
          row.key === PREFERENCES_KEY
            ? { ...row, value: applyLocalDevicePreferences(row.value, localOverrides) }
            : row,
        )
        if (
          Object.keys(localOverrides).length > 0 &&
          !settingsToImport.some((row) => row.key === PREFERENCES_KEY)
        ) {
          settingsToImport.push({
            key: PREFERENCES_KEY,
            value: { ...DEFAULT_PREFERENCES, ...localOverrides },
            updatedAt: Date.now(),
          })
        }
        if (settingsToImport.length > 0) await mergeSettings(settingsToImport)
        const generation = previousGeneration + 1
        await setDataGeneration(generation)
        const result: ImportSummary = {
          trades: trades.length,
          assets: assets.length,
          settings: importableSettings.length,
          priceAlerts: priceAlerts.length,
          alertEvents: alertEvents.length,
          alertDedupe: alertDedupe.length,
        }
        return { summary: result, nextGeneration: generation }
      },
    )
    markBackgroundGenerationHandled(nextGeneration)
    return summary
  }
  return db.transaction(
    'rw',
    [db.trades, db.assets, db.settings, db.priceAlerts, db.alertEvents, db.alertDedupe],
    async () => {
      const mergeableSettings = importableSettings.filter((row) => row.key !== PREFERENCES_KEY)
      await mergeTrades(trades)
      await mergeAssets(assets)
      if (mergeableSettings.length > 0) await mergeSettings(mergeableSettings)
      await mergeAlerts(priceAlerts)
      await mergeAlertEvents(alertEvents)
      await mergeAlertDedupe(alertDedupe)
      return {
        trades: trades.length,
        assets: assets.length,
        settings: mergeableSettings.length,
        priceAlerts: priceAlerts.length,
        alertEvents: alertEvents.length,
        alertDedupe: alertDedupe.length,
      }
    },
  )
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [db.trades, db.assets, db.settings, db.priceAlerts, db.alertEvents, db.alertDedupe],
    async () => {
      await replaceAllTrades([])
      await replaceAllAssets([])
      await replaceAllSettings([])
      await replaceAllAlerts([])
      await replaceAllAlertEvents([])
      await replaceAllAlertDedupe([])
    },
  )
}
