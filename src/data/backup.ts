import { z } from 'zod'
import { isIos } from '@/lib/platform'
import { isAccentId, readStoredAccent, type AccentId } from '@/theme/accents'
import { isFontId, readStoredFont, type FontId } from '@/theme/fonts'
import { isGlassMode, readStoredGlass, type GlassMode } from '@/theme/glass'
import { isThemeId, readStoredTheme, type ThemeId } from '@/theme/theme'
import { db } from './db'
import { assetSchema } from './models/asset'
import { settingRowSchema } from './models/backup-schemas'
import { alertEventSchema, priceAlertSchema } from './models/price'
import { MARKET_API_KEY, MARKET_USAGE_KEY } from './models/settings'
import { tradeSchema } from './models/trade'
import {
  listAlertEvents,
  listAlerts,
  mergeAlertEvents,
  mergeAlerts,
  replaceAllAlertEvents,
  replaceAllAlerts,
} from './repositories/alerts.repo'
import { listAssets, mergeAssets, replaceAllAssets } from './repositories/assets.repo'
import { listSettings, mergeSettings, replaceAllSettings } from './repositories/settings.repo'
import { listTrades, mergeTrades, replaceAllTrades } from './repositories/trades.repo'

export { MARKET_API_KEY }

export const BACKUP_APP_ID = 'clytrade'
export const BACKUP_SCHEMA_VERSION = 3

export const backupEnvelopeSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.number().int().positive(),
})

export const backupUiSchema = z.object({
  theme: z.custom<ThemeId>(isThemeId),
  accent: z.custom<AccentId>(isAccentId),
  font: z.custom<FontId>(isFontId).optional(),
  glass: z.custom<GlassMode>(isGlassMode).optional(),
})

export const backupSchema = backupEnvelopeSchema.extend({
  exportedAt: z.string(),
  data: z.object({
    trades: z.array(tradeSchema),
    assets: z.array(assetSchema),
    settings: z.array(settingRowSchema),
    priceAlerts: z.array(priceAlertSchema).default([]),
    alertEvents: z.array(alertEventSchema).default([]),
    ui: backupUiSchema.optional(),
  }),
})

export type BackupFile = z.infer<typeof backupSchema>
export type ImportMode = 'replace' | 'merge'

export async function exportBackup(): Promise<BackupFile> {
  const [trades, assets, settings, priceAlerts, alertEvents] = await Promise.all([
    listTrades(),
    listAssets(),
    listSettings(),
    listAlerts(),
    listAlertEvents(),
  ])
  return {
    app: BACKUP_APP_ID,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      trades,
      assets,
      settings: settings.filter(
        (row) => row.key !== MARKET_API_KEY && row.key !== MARKET_USAGE_KEY,
      ),
      priceAlerts,
      alertEvents,
      ui: {
        theme: readStoredTheme(),
        accent: readStoredAccent(),
        font: readStoredFont(),
        glass: readStoredGlass(),
      },
    },
  }
}

export function backupFilename(now = new Date()): string {
  const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, '-')
  return `clytrade-backup-${stamp}.json`
}

export type BackupExportResult = 'shared' | 'downloaded' | 'cancelled'

export async function downloadBackup(backup: BackupFile): Promise<BackupExportResult> {
  const json = JSON.stringify(backup, null, 2)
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
  URL.revokeObjectURL(url)
  return 'downloaded'
}

export type BackupErrorCode = 'invalid-json' | 'invalid-backup' | 'future-version' | 'duplicate-id'

export class BackupError extends Error {
  readonly code: BackupErrorCode

  constructor(code: BackupErrorCode) {
    super(code)
    this.name = 'BackupError'
    this.code = code
  }
}

export function parseBackup(text: string): BackupFile {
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
  const { trades, assets, settings, priceAlerts, alertEvents } = result.data.data
  const tradeIds = new Set<string>()
  for (const trade of trades) {
    if (tradeIds.has(trade.id)) throw new BackupError('duplicate-id')
    tradeIds.add(trade.id)
  }
  const assetIds = new Set<string>()
  for (const asset of assets) {
    if (assetIds.has(asset.id)) throw new BackupError('duplicate-id')
    assetIds.add(asset.id)
  }
  const settingKeys = new Set<string>()
  for (const row of settings) {
    if (settingKeys.has(row.key)) throw new BackupError('duplicate-id')
    settingKeys.add(row.key)
  }
  const alertIds = new Set<string>()
  for (const alert of priceAlerts) {
    if (alertIds.has(alert.id)) throw new BackupError('duplicate-id')
    alertIds.add(alert.id)
  }
  const eventIds = new Set<string>()
  for (const event of alertEvents) {
    if (eventIds.has(event.id)) throw new BackupError('duplicate-id')
    eventIds.add(event.id)
  }
  const isLegacy = envelope.data.schemaVersion < 3
  const importedAssets = isLegacy
    ? assets.map((asset) => ({ ...asset, autoPrice: asset.market === 'crypto' }))
    : assets
  return {
    ...result.data,
    data: {
      ...result.data.data,
      assets: importedAssets,
      settings: settings.filter(
        (row) => row.key !== MARKET_API_KEY && row.key !== MARKET_USAGE_KEY,
      ),
    },
  }
}

export async function importBackup(backup: BackupFile, mode: ImportMode): Promise<void> {
  const { trades, assets, settings, priceAlerts, alertEvents } = backup.data
  await db.transaction(
    'rw',
    [db.trades, db.assets, db.settings, db.priceAlerts, db.alertEvents, db.alertDedupe],
    async () => {
      if (mode === 'replace') {
        await replaceAllTrades(trades)
        await replaceAllAssets(assets)
        await replaceAllSettings(settings)
        await replaceAllAlerts(priceAlerts)
        await replaceAllAlertEvents(alertEvents)
        return
      }
      await mergeTrades(trades)
      await mergeAssets(assets)
      await mergeSettings(settings)
      await mergeAlerts(priceAlerts)
      await mergeAlertEvents(alertEvents)
    },
  )
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    db.trades,
    db.assets,
    db.settings,
    db.priceAlerts,
    db.alertEvents,
    async () => {
      await replaceAllTrades([])
      await replaceAllAssets([])
      await replaceAllSettings([])
      await replaceAllAlerts([])
      await replaceAllAlertEvents([])
    },
  )
}
