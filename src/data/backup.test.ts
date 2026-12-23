import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  BackupError,
  backupFilename,
  MAX_BACKUP_BYTES,
  MAX_BACKUP_ROWS,
  MAX_BACKUP_SETTINGS,
  clearAllData,
  downloadBackup,
  exportBackup,
  importBackup,
  parseBackup,
  readBackupFile,
  type BackupFile,
} from './backup'
import { MAX_ALERT_DEDUPE_ROWS } from './models/alertDedupe'
import type { Asset } from './models/asset'
import type { AlertEvent, AlertEventDraft, PriceAlert, PriceAlertDraft } from './models/price'
import { MARKET_API_KEY, PREFERENCES_KEY } from './models/settings'
import { listAssets } from './repositories/assets.repo'
import {
  claimAlertDedupeRow,
  createAlert,
  createAlertEvent,
  listAlertDedupe,
  listAlertEvents,
  listAlerts,
} from './repositories/alerts.repo'
import { getPreferences, setSetting } from './repositories/settings.repo'
import { listTrades } from './repositories/trades.repo'
import { db } from './db'
import type { Trade } from './models/trade'

const nativeMocks = vi.hoisted(() => ({
  resetNativeBackgroundState: vi.fn<(options?: { preserveUsage?: boolean }) => Promise<undefined>>(
    async () => undefined,
  ),
}))

vi.mock('@/lib/native', () => nativeMocks)

const validBackup: BackupFile = {
  app: BACKUP_APP_ID,
  schemaVersion: BACKUP_SCHEMA_VERSION,
  exportedAt: '2026-01-01T00:00:00.000Z',
  data: {
    trades: [],
    assets: [],
    settings: [],
    priceAlerts: [],
    alertEvents: [],
    alertDedupe: [],
  },
}

function codeOf(text: string): string {
  try {
    parseBackup(text)
    return 'no-error'
  } catch (error) {
    return error instanceof BackupError ? error.code : 'unexpected'
  }
}

describe('parseBackup', () => {
  it('accepts a valid backup', () => {
    expect(parseBackup(JSON.stringify(validBackup)).app).toBe(BACKUP_APP_ID)
  })

  it('accepts v1 and v2 backups with empty alert collections', () => {
    expect(BACKUP_SCHEMA_VERSION).toBe(4)

    const v2 = parseBackup(JSON.stringify({ ...validBackup, schemaVersion: 2 }))
    expect(v2.schemaVersion).toBe(2)
    expect(v2.data.priceAlerts).toEqual([])
    expect(v2.data.alertEvents).toEqual([])

    const legacyTrade = {
      id: 'legacy',
      symbol: 'BTCUSDT',
      direction: 'long',
      status: 'closed',
      entryPrice: 61200,
      exitPrice: 63800,
      size: 0.08,
      leverage: 10,
      stopPrice: 60200,
      targetPrice: 64500,
      fees: 4.9,
      openedAt: 1,
      closedAt: 2,
      strategy: null,
      notes: null,
      tags: [],
      createdAt: 1,
      updatedAt: 2,
    }
    const legacy = parseBackup(
      JSON.stringify({
        ...validBackup,
        schemaVersion: 1,
        data: { ...validBackup.data, trades: [legacyTrade] },
      }),
    )
    expect(legacy.data.trades[0]?.market).toBe('unspecified')
  })

  it('turns automatic pricing on for crypto assets from v1 and v2 backups', () => {
    const legacyAssets = [
      {
        id: 'legacy-crypto',
        symbol: 'BTC',
        market: 'crypto',
        name: null,
        quantity: 1,
        averageCost: 100,
        currentPrice: null,
        notes: null,
        createdAt: 1,
        updatedAt: 2,
      },
      {
        id: 'legacy-forex',
        symbol: 'EURUSD',
        market: 'forex',
        name: null,
        quantity: 1,
        averageCost: 1.1,
        currentPrice: null,
        notes: null,
        createdAt: 1,
        updatedAt: 2,
      },
    ]

    for (const schemaVersion of [1, 2]) {
      const parsed = parseBackup(
        JSON.stringify({
          ...validBackup,
          schemaVersion,
          data: { ...validBackup.data, assets: legacyAssets },
        }),
      )
      const crypto = parsed.data.assets.find((asset) => asset.id === 'legacy-crypto')
      const forex = parsed.data.assets.find((asset) => asset.id === 'legacy-forex')

      expect(crypto?.autoPrice).toBe(true)
      expect(forex?.autoPrice).toBe(false)
    }
  })

  it('keeps explicit automatic pricing in v3 backups', () => {
    const parsed = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          assets: [
            { ...makeAsset('v3-crypto-off'), autoPrice: false },
            { ...makeAsset('v3-crypto-on'), autoPrice: true },
          ],
        },
      }),
    )

    expect(parsed.data.assets.find((asset) => asset.id === 'v3-crypto-off')?.autoPrice).toBe(false)
    expect(parsed.data.assets.find((asset) => asset.id === 'v3-crypto-on')?.autoPrice).toBe(true)
  })

  it('accepts v3 alert rules and history', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          priceAlerts: [makeAlert('alert-1')],
          alertEvents: [makeAlertEvent('event-1')],
        },
      }),
    )

    expect(backup.data.priceAlerts).toHaveLength(1)
    expect(backup.data.alertEvents).toHaveLength(1)
  })

  it('rejects duplicate alert rule ids', () => {
    const alert = makeAlert('dup')
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          data: { ...validBackup.data, priceAlerts: [alert, { ...alert, level: 71000 }] },
        }),
      ),
    ).toBe('duplicate-id')
  })

  it('rejects duplicate alert event ids', () => {
    const event = makeAlertEvent('dup')
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          data: { ...validBackup.data, alertEvents: [event, { ...event, price: 71000 }] },
        }),
      ),
    ).toBe('duplicate-id')
  })

  it('strips device-local preference fields when parsing a backup', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [
            {
              key: PREFERENCES_KEY,
              value: {
                currency: 'JPY',
                backgroundMonitoring: true,
                windowsCloseBehavior: 'tray',
              },
              updatedAt: 1,
            },
          ],
        },
      }),
    )

    expect(backup.data.settings[0]?.value).toEqual({ currency: 'JPY' })
  })

  it('strips the market API key and device usage counter from imported settings', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [
            { key: MARKET_API_KEY, value: 'secret', updatedAt: 1 },
            { key: 'marketUsage', value: { month: '2026-10', coingeckoRequests: 4 }, updatedAt: 1 },
            { key: 'preferences', value: {}, updatedAt: 1 },
          ],
        },
      }),
    )

    expect(backup.data.settings.map((row) => row.key)).toEqual(['preferences'])
  })

  it('reports a future version as future-version even when its data is unreadable', () => {
    const futureTrade = {
      id: 'future',
      symbol: 'SPY',
      market: 'etfs',
      direction: 'long',
      status: 'closed',
      entryPrice: 1,
      exitPrice: 2,
      size: 1,
      leverage: 1,
      stopPrice: null,
      targetPrice: null,
      fees: 0,
      openedAt: 1,
      closedAt: 2,
      strategy: null,
      notes: null,
      tags: [],
      createdAt: 1,
      updatedAt: 2,
    }
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          schemaVersion: BACKUP_SCHEMA_VERSION + 1,
          data: { ...validBackup.data, trades: [futureTrade] },
        }),
      ),
    ).toBe('future-version')
  })

  it.each([
    ['not json', 'invalid-json'],
    [JSON.stringify({ hello: 'world' }), 'invalid-backup'],
    [
      JSON.stringify({ ...validBackup, schemaVersion: BACKUP_SCHEMA_VERSION + 1 }),
      'future-version',
    ],
  ])('reports %s as %s', (text, expected) => {
    expect(codeOf(text)).toBe(expected)
  })

  it('rejects a backup whose trades contain a duplicate id', () => {
    const trade = makeTrade('dup')
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          data: { ...validBackup.data, trades: [trade, { ...trade, symbol: 'ETHUSDT' }] },
        }),
      ),
    ).toBe('duplicate-id')
  })

  it('rejects a backup whose assets contain a duplicate id', () => {
    const asset = {
      id: 'dup',
      symbol: 'BTC',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 1,
      currentPrice: null,
      notes: null,
      createdAt: 1,
      updatedAt: 2,
    }
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          data: { ...validBackup.data, assets: [asset, { ...asset, symbol: 'ETH' }] },
        }),
      ),
    ).toBe('duplicate-id')
  })

  it('rejects a backup whose settings contain a duplicate key', () => {
    const row = { key: 'preferences', value: {}, updatedAt: 1 }
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          data: { ...validBackup.data, settings: [row, { ...row, updatedAt: 2 }] },
        }),
      ),
    ).toBe('duplicate-id')
  })

  it('accepts a backup with a theme and accent', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: { ...validBackup.data, ui: { theme: 'light', accent: 'rose' } },
      }),
    )

    expect(backup.data.ui).toEqual({ theme: 'light', accent: 'rose' })
  })

  it('accepts a backup with a system font', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          ui: { theme: 'light', accent: 'rose', font: 'system' },
        },
      }),
    )

    expect(backup.data.ui).toEqual({ theme: 'light', accent: 'rose', font: 'system' })
  })

  it('accepts a backup with glass preferences', () => {
    const backup = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          ui: { theme: 'light', accent: 'rose', font: 'system', glass: 'off' },
        },
      }),
    )

    expect(backup.data.ui).toEqual({
      theme: 'light',
      accent: 'rose',
      font: 'system',
      glass: 'off',
    })
  })

  it.each([
    ['theme', { theme: 'sepia', accent: 'rose' }],
    ['accent', { theme: 'light', accent: 'rainbow' }],
    ['glass', { theme: 'light', accent: 'rose', glass: 'frosted' }],
  ])('rejects an unknown %s', (_name, ui) => {
    expect(
      codeOf(
        JSON.stringify({
          ...validBackup,
          data: { ...validBackup.data, ui },
        }),
      ),
    ).toBe('invalid-backup')
  })

  it('builds a timestamped filename', () => {
    expect(backupFilename(new Date('2026-01-02T03:04:05.000Z'))).toBe(
      'clytrade-backup-2026-01-02-03-04-05.json',
    )
  })
})

function makeAlertDraft(): PriceAlertDraft {
  return {
    kind: 'price',
    symbol: 'BTC',
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    priceMode: 'above',
    level: 70000,
    rangeLow: null,
    rangeHigh: null,
    percent: null,
    percentDirection: null,
    repeat: 'once',
    cooldownMinutes: 60,
    referencePrice: null,
    lastPrice: 68000,
    armed: true,
    enabled: true,
    note: null,
    lastFiredAt: null,
  }
}

function makeAlert(id: string): PriceAlert {
  return { ...makeAlertDraft(), id, createdAt: 1, updatedAt: 1 }
}

function makeAlertEventDraft(): AlertEventDraft {
  return {
    kind: 'level',
    tradeId: null,
    ruleId: 'alert-1',
    symbol: 'BTC',
    price: 70000,
    level: 70000,
    targetPrice: null,
    stopPrice: null,
    at: 1,
    provider: 'binance',
    status: 'unread',
    resolution: null,
    readAt: null,
  }
}

function makeAlertEvent(id: string): AlertEvent {
  return { ...makeAlertEventDraft(), id, createdAt: 1 }
}

function makeTrade(id: string): Trade {
  return {
    id,
    symbol: 'BTCUSDT',
    market: 'crypto',
    direction: 'long',
    status: 'closed',
    entryPrice: 100,
    exitPrice: 110,
    size: 1,
    leverage: 1,
    stopPrice: null,
    targetPrice: null,
    fees: 0,
    openedAt: 1,
    closedAt: 2,
    strategy: null,
    notes: null,
    tags: [],
    autoClose: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: 1,
    updatedAt: 2,
  }
}

function makeAsset(id: string): Asset {
  return {
    id,
    symbol: id.toUpperCase(),
    market: 'crypto',
    name: null,
    quantity: 1,
    averageCost: 1,
    currentPrice: null,
    notes: null,
    autoPrice: false,
    binanceSymbol: null,
    coingeckoId: null,
    createdAt: 1,
    updatedAt: 2,
  }
}

describe('exportBackup', () => {
  beforeEach(async () => {
    await clearAllData()
  })

  afterEach(async () => {
    await clearAllData()
  })

  it('includes the stored theme, accent, font and glass preference', async () => {
    localStorage.setItem('clytrade.theme', 'light')
    localStorage.setItem('clytrade.accent', 'rose')
    localStorage.setItem('clytrade.font', 'system')
    localStorage.setItem('clytrade.glass', 'off')

    const backup = await exportBackup()

    expect(backup.data.ui).toEqual({
      theme: 'light',
      accent: 'rose',
      font: 'system',
      glass: 'off',
      followsSystem: false,
    })
  })

  it('omits device-local preference fields from exported preferences', async () => {
    await setSetting(PREFERENCES_KEY, {
      currency: 'EUR',
      backgroundMonitoring: true,
      windowsCloseBehavior: 'tray',
    })

    const backup = await exportBackup()

    expect(backup.data.settings.find((row) => row.key === PREFERENCES_KEY)?.value).toEqual({
      currency: 'EUR',
    })
  })

  it('includes alert rules and history but excludes the market API key', async () => {
    await createAlert(makeAlertDraft())
    await createAlertEvent(makeAlertEventDraft())
    await setSetting(MARKET_API_KEY, 'secret')

    const backup = await exportBackup()

    expect(backup.data.priceAlerts).toHaveLength(1)
    expect(backup.data.alertEvents).toHaveLength(1)
    expect(backup.data.settings.some((row) => row.key === MARKET_API_KEY)).toBe(false)
  })

  it('caps oversized dedupe tables so exports parse and import within limits', async () => {
    await db.alertDedupe.bulkPut(
      Array.from({ length: 1_200 }, (_, index) => ({
        key: `trade:t${index}:target:120:long|120|90`,
        kind: 'target' as const,
        ownerId: `t${index}`,
        createdAt: index + 1,
        updatedAt: index + 1,
        configKey: 'long|120|90',
      })),
    )

    const backup = await exportBackup()

    expect(backup.data.alertDedupe).toHaveLength(MAX_ALERT_DEDUPE_ROWS)
    expect(
      backup.data.alertDedupe.some((row) => row.key === 'trade:t0:target:120:long|120|90'),
    ).toBe(false)
    expect(
      backup.data.alertDedupe.some((row) => row.key === 'trade:t1199:target:120:long|120|90'),
    ).toBe(true)
    expect(() => parseBackup(JSON.stringify(backup))).not.toThrow()
  })

  it('accepts a backup at the row limit and rejects exports one row over', async () => {
    await db.assets.bulkPut(
      Array.from({ length: MAX_BACKUP_ROWS }, (_, index) => makeAsset(`asset-${index}`)),
    )

    const exported = await exportBackup()
    expect(exported.data.assets).toHaveLength(MAX_BACKUP_ROWS)
    expect(() => parseBackup(JSON.stringify(exported))).not.toThrow()

    await db.assets.put(makeAsset('overflow-asset'))
    await expect(exportBackup()).rejects.toMatchObject({ code: 'export-too-many-rows' })
  }, 20_000)

  it('rejects exports above the settings limit', async () => {
    await db.settings.bulkPut(
      Array.from({ length: MAX_BACKUP_SETTINGS + 1 }, (_, index) => ({
        key: `setting-${index}`,
        value: index,
        updatedAt: index + 1,
      })),
    )

    await expect(exportBackup()).rejects.toMatchObject({ code: 'export-too-many-rows' })
  })

  it('enforces the exact export byte boundary shared with parseBackup', async () => {
    await db.settings.bulkPut([
      ...Array.from({ length: 52 }, (_, index) => ({
        key: `pad-${String(index).padStart(3, '0')}`,
        value: 'x'.repeat(99_000),
        updatedAt: index + 1,
      })),
      { key: 'pad-last', value: '', updatedAt: 100 },
    ])
    const baseText = JSON.stringify(await exportBackup(), null, 2)
    const remaining = MAX_BACKUP_BYTES - new TextEncoder().encode(baseText).byteLength
    expect(remaining).toBeGreaterThan(0)

    await db.settings.put({ key: 'pad-last', value: 'x'.repeat(remaining), updatedAt: 100 })
    const exact = await exportBackup()
    const exactText = JSON.stringify(exact, null, 2)
    expect(new TextEncoder().encode(exactText).byteLength).toBe(MAX_BACKUP_BYTES)
    expect(() => parseBackup(exactText)).not.toThrow()

    await db.settings.put({ key: 'pad-last', value: 'x'.repeat(remaining + 1), updatedAt: 100 })
    await expect(exportBackup()).rejects.toMatchObject({ code: 'export-too-large' })
  })
})

describe('importBackup', () => {
  beforeEach(async () => {
    await clearAllData()
  })

  afterEach(async () => {
    await clearAllData()
  })

  it('rolls back every store when a replace fails midway', async () => {
    await importBackup(
      {
        ...validBackup,
        data: {
          trades: [makeTrade('seed-trade')],
          assets: [makeAsset('seed-asset')],
          settings: [],
          priceAlerts: [],
          alertEvents: [],
          alertDedupe: [],
        },
      },
      'replace',
    )
    expect((await listTrades()).map((trade) => trade.id)).toEqual(['seed-trade'])
    expect((await listAssets()).map((asset) => asset.id)).toEqual(['seed-asset'])

    const duplicate = makeTrade('duplicate')
    const conflicting: BackupFile = {
      ...validBackup,
      data: {
        trades: [duplicate, { ...duplicate, symbol: 'ETHUSDT' }],
        assets: [makeAsset('new-asset')],
        settings: [],
        priceAlerts: [],
        alertEvents: [],
        alertDedupe: [],
      },
    }

    await expect(importBackup(conflicting, 'replace')).rejects.toThrow()

    expect((await listTrades()).map((trade) => trade.id)).toEqual(['seed-trade'])
    expect((await listAssets()).map((asset) => asset.id)).toEqual(['seed-asset'])
  })

  it.each([1, 2])('imports a v%s crypto asset with automatic pricing on', async (schemaVersion) => {
    const legacyCrypto = {
      id: 'legacy-crypto',
      symbol: 'BTC',
      market: 'crypto',
      name: null,
      quantity: 1,
      averageCost: 100,
      currentPrice: null,
      notes: null,
      createdAt: 1,
      updatedAt: 2,
    }
    const parsed = parseBackup(
      JSON.stringify({
        ...validBackup,
        schemaVersion,
        data: { ...validBackup.data, assets: [legacyCrypto] },
      }),
    )

    await importBackup(parsed, 'replace')

    const imported = (await listAssets()).find((asset) => asset.id === 'legacy-crypto')
    expect(imported?.autoPrice).toBe(true)
  })

  it('round-trips alert rules and history through export and import', async () => {
    const alert = await createAlert(makeAlertDraft())
    const event = await createAlertEvent(makeAlertEventDraft())

    const parsed = parseBackup(JSON.stringify(await exportBackup()))
    await clearAllData()
    await importBackup(parsed, 'replace')

    expect(await listAlerts()).toEqual([alert])
    expect(await listAlertEvents()).toEqual([event])
  })

  it.each([
    {
      local: { backgroundMonitoring: true, windowsCloseBehavior: 'tray' },
      imported: { backgroundMonitoring: false, windowsCloseBehavior: 'quit' },
    },
    {
      local: { backgroundMonitoring: false, windowsCloseBehavior: 'unset' },
      imported: { backgroundMonitoring: true, windowsCloseBehavior: 'tray' },
    },
  ])(
    'preserves local device-local preferences on replace instead of importing them',
    async ({ local, imported }) => {
      await setSetting(PREFERENCES_KEY, { currency: 'EUR', ...local })
      const backup: BackupFile = {
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [
            {
              key: PREFERENCES_KEY,
              value: { currency: 'JPY', feesInRisk: false, ...imported },
              updatedAt: 1,
            },
          ],
        },
      }

      await importBackup(backup, 'replace')

      const preferences = await getPreferences()
      expect(preferences.currency).toBe('JPY')
      expect(preferences.feesInRisk).toBe(false)
      expect(preferences.backgroundMonitoring).toBe(local.backgroundMonitoring)
      expect(preferences.windowsCloseBehavior).toBe(local.windowsCloseBehavior)
    },
  )

  it('keeps non-default local device-local preferences when replace has no preferences row', async () => {
    await setSetting(PREFERENCES_KEY, {
      currency: 'EUR',
      backgroundMonitoring: true,
      windowsCloseBehavior: 'tray',
    })
    const backup: BackupFile = {
      ...validBackup,
      data: { ...validBackup.data, settings: [] },
    }

    const summary = await importBackup(backup, 'replace')

    expect(summary.settings).toBe(1)
    const preferences = await getPreferences()
    expect(preferences.currency).toBe('USD')
    expect(preferences.backgroundMonitoring).toBe(true)
    expect(preferences.windowsCloseBehavior).toBe('tray')
  })

  it('resets native background state while preserving usage on replace only', async () => {
    nativeMocks.resetNativeBackgroundState.mockClear()

    await importBackup(validBackup, 'merge')
    expect(nativeMocks.resetNativeBackgroundState).not.toHaveBeenCalled()

    await importBackup(validBackup, 'replace')
    expect(nativeMocks.resetNativeBackgroundState).toHaveBeenCalledWith({ preserveUsage: true })
  })

  it('imports alert rules and history and clears them with all data', async () => {
    await importBackup(
      {
        ...validBackup,
        data: {
          ...validBackup.data,
          priceAlerts: [makeAlert('backup-alert')],
          alertEvents: [makeAlertEvent('backup-event')],
        },
      },
      'replace',
    )

    expect((await listAlerts()).map((alert) => alert.id)).toEqual(['backup-alert'])
    expect((await listAlertEvents()).map((event) => event.id)).toEqual(['backup-event'])

    await clearAllData()

    expect(await listAlerts()).toEqual([])
    expect(await listAlertEvents()).toEqual([])
  })
})

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const DESKTOP_UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'

function override(key: string, value: unknown): void {
  Object.defineProperty(window.navigator, key, { value, configurable: true })
}

function clearOverride(key: string): void {
  delete (window.navigator as unknown as Record<string, unknown>)[key]
}

describe('downloadBackup', () => {
  const originalCreateObjectURL = URL.createObjectURL
  const originalRevokeObjectURL = URL.revokeObjectURL
  let click: MockInstance<() => void>

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock')
    URL.revokeObjectURL = vi.fn()
    click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
  })

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectURL
    URL.revokeObjectURL = originalRevokeObjectURL
    click.mockRestore()
    clearOverride('userAgent')
    clearOverride('share')
    clearOverride('canShare')
  })

  it('shares the backup through the iOS share sheet when available', async () => {
    override('userAgent', IPHONE_UA)
    const share = vi
      .fn<(options: { files: File[] }) => Promise<void>>()
      .mockResolvedValue(undefined)
    override('share', share)
    override(
      'canShare',
      vi.fn(() => true),
    )

    await expect(downloadBackup(validBackup)).resolves.toBe('shared')
    expect(share).toHaveBeenCalledOnce()
    expect(share.mock.calls[0]?.[0].files).toHaveLength(1)
    expect(click).not.toHaveBeenCalled()
  })

  it('reports a cancelled share without downloading', async () => {
    override('userAgent', IPHONE_UA)
    override('share', vi.fn().mockRejectedValue(new DOMException('cancelled', 'AbortError')))
    override(
      'canShare',
      vi.fn(() => true),
    )

    await expect(downloadBackup(validBackup)).resolves.toBe('cancelled')
    expect(click).not.toHaveBeenCalled()
  })

  it('falls back to a download when sharing fails', async () => {
    override('userAgent', IPHONE_UA)
    override('share', vi.fn().mockRejectedValue(new TypeError('share unavailable')))
    override(
      'canShare',
      vi.fn(() => true),
    )

    vi.useFakeTimers()
    await expect(downloadBackup(validBackup)).resolves.toBe('downloaded')
    expect(click).toHaveBeenCalledOnce()
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledOnce()
    vi.useRealTimers()
  })

  it('downloads directly outside iOS', async () => {
    override('userAgent', DESKTOP_UA)
    const share = vi.fn()
    override('share', share)
    override(
      'canShare',
      vi.fn(() => true),
    )

    await expect(downloadBackup(validBackup)).resolves.toBe('downloaded')
    expect(share).not.toHaveBeenCalled()
    expect(click).toHaveBeenCalledOnce()
  })
})

describe('backup v4 validation and safety', () => {
  beforeEach(async () => {
    await clearAllData()
  })

  afterEach(async () => {
    await clearAllData()
  })

  it('rejects oversized text before parsing and rejects oversized files before reading text', async () => {
    const huge = 'x'.repeat(MAX_BACKUP_BYTES + 1)
    expect(() => parseBackup(huge)).toThrow(BackupError)
    try {
      parseBackup(huge)
    } catch (error) {
      expect(error).toMatchObject({ code: 'file-too-large' })
    }
    const text = vi.fn(async () => JSON.stringify(validBackup))
    const file = { size: MAX_BACKUP_BYTES + 1, text } as unknown as File
    await expect(readBackupFile(file)).rejects.toMatchObject({ code: 'file-too-large' })
    expect(text).not.toHaveBeenCalled()

    const okFile = { size: 20, text } as unknown as File
    await expect(readBackupFile(okFile)).resolves.toMatchObject({ app: BACKUP_APP_ID })
    expect(text).toHaveBeenCalledOnce()
  })

  it('normalises legacy sample ids from v3 and preserves v4 sample flags', () => {
    const sampleTrade = makeTrade('sample-trade-99')
    const regularTrade = makeTrade('regular-trade')
    const v3 = parseBackup(
      JSON.stringify({
        ...validBackup,
        schemaVersion: 3,
        data: {
          ...validBackup.data,
          trades: [sampleTrade, regularTrade],
          assets: [makeAsset('sample-asset-99')],
        },
      }),
    )
    expect(v3.data.trades.find((trade) => trade.id === 'sample-trade-99')?.isSample).toBe(true)
    expect(v3.data.trades.find((trade) => trade.id === 'regular-trade')?.isSample).toBe(false)
    expect(v3.data.assets[0]?.isSample).toBe(true)

    const v4 = parseBackup(
      JSON.stringify({
        ...validBackup,
        schemaVersion: 4,
        data: {
          ...validBackup.data,
          trades: [{ ...regularTrade, isSample: true }],
        },
      }),
    )
    expect(v4.data.trades[0]?.isSample).toBe(true)
  })

  it('strips all local-only settings on parse and export', async () => {
    await setSetting(MARKET_API_KEY, 'secret')
    await setSetting('marketUsage', { month: '2026-10', coingeckoRequests: 2 })
    await setSetting('lastExportAt', 1234)
    await setSetting('dataGeneration', 5)
    const backup = await exportBackup()
    expect(backup.data.settings.map((row) => row.key)).not.toEqual(
      expect.arrayContaining(['marketApiKey', 'marketUsage', 'lastExportAt', 'dataGeneration']),
    )
    const parsed = parseBackup(
      JSON.stringify({
        ...validBackup,
        data: {
          ...validBackup.data,
          settings: [
            { key: 'marketApiKey', value: 'secret', updatedAt: 1 },
            { key: 'marketUsage', value: {}, updatedAt: 1 },
            { key: 'lastExportAt', value: 1, updatedAt: 1 },
            { key: 'dataGeneration', value: 5, updatedAt: 1 },
            { key: 'preferences', value: {}, updatedAt: 1 },
          ],
        },
      }),
    )
    expect(parsed.data.settings.map((row) => row.key)).toEqual(['preferences'])
  })

  it('round-trips alert dedupe rows and includes ui followsSystem', async () => {
    await setSetting('preferences', { hello: 'world' })
    await claimAlertDedupeRow({
      key: 'trade:1:target:long:long|120|90',
      kind: 'target',
      ownerId: 'trade-1',
      createdAt: 1,
      updatedAt: 2,
      configKey: 'long|120|90',
    })
    localStorage.removeItem('clytrade.theme')
    const exported = await exportBackup()
    expect(exported.schemaVersion).toBe(4)
    expect(exported.data.alertDedupe).toHaveLength(1)
    expect(exported.data.ui?.followsSystem).toBe(true)

    const parsed = parseBackup(JSON.stringify(exported))
    await clearAllData()
    await importBackup(parsed, 'replace')
    expect(await listAlertDedupe()).toHaveLength(1)
  })

  it('merges records and dedupe by key while keeping local preferences, appearance and local settings', async () => {
    await setSetting('preferences', { currency: 'EUR' })
    await setSetting(MARKET_API_KEY, 'local-secret')
    await setSetting('lastExportAt', 111)
    await setSetting('dataGeneration', 4)
    await claimAlertDedupeRow({
      key: 'existing',
      kind: 'target',
      ownerId: 'trade-existing',
      createdAt: 1,
      updatedAt: 1,
      configKey: 'a',
    })
    const backup: BackupFile = {
      ...validBackup,
      data: {
        ...validBackup.data,
        trades: [makeTrade('imported-trade')],
        assets: [makeAsset('imported-asset')],
        settings: [
          { key: 'preferences', value: { currency: 'USD' }, updatedAt: 1 },
          { key: 'other', value: 1, updatedAt: 1 },
        ],
        alertDedupe: [
          {
            key: 'existing',
            kind: 'target',
            ownerId: 'trade-existing',
            createdAt: 1,
            updatedAt: 9,
            configKey: 'b',
          },
          {
            key: 'new-key',
            kind: 'level',
            ownerId: null,
            createdAt: 1,
            updatedAt: 1,
            configKey: null,
          },
        ],
      },
    }
    const summary = await importBackup(backup, 'merge')
    expect(summary).toMatchObject({ trades: 1, assets: 1, alertDedupe: 2, settings: 1 })
    expect((await listTrades()).map((trade) => trade.id)).toContain('imported-trade')
    expect((await listAssets()).map((asset) => asset.id)).toContain('imported-asset')
    expect((await listAlertDedupe()).map((row) => row.key).sort()).toEqual(['existing', 'new-key'])
    expect((await listAlertDedupe()).find((row) => row.key === 'existing')?.updatedAt).toBe(9)
    const stored = await db.settings.toArray()
    expect(stored.find((row) => row.key === 'preferences')?.value).toEqual({ currency: 'EUR' })
    expect(stored.find((row) => row.key === MARKET_API_KEY)?.value).toBe('local-secret')
    expect(stored.find((row) => row.key === 'lastExportAt')?.value).toBe(111)
    expect(stored.find((row) => row.key === 'dataGeneration')?.value).toBe(4)
    expect(stored.find((row) => row.key === 'other')?.value).toBe(1)
  })

  it('replaces records and settings while preserving local-only keys and bumping generation', async () => {
    await setSetting('preferences', { currency: 'EUR' })
    await setSetting(MARKET_API_KEY, 'local-secret')
    await setSetting('lastExportAt', 111)
    await setSetting('dataGeneration', 5)
    const backup: BackupFile = {
      ...validBackup,
      data: {
        ...validBackup.data,
        trades: [makeTrade('replace-trade')],
        assets: [makeAsset('replace-asset')],
        settings: [{ key: 'preferences', value: { currency: 'JPY' }, updatedAt: 1 }],
        alertDedupe: [
          {
            key: 'replace-key',
            kind: 'target',
            ownerId: null,
            createdAt: 1,
            updatedAt: 1,
            configKey: null,
          },
        ],
      },
    }
    await importBackup(backup, 'replace')
    expect((await listTrades()).map((trade) => trade.id)).toEqual(['replace-trade'])
    expect((await listAssets()).map((asset) => asset.id)).toEqual(['replace-asset'])
    expect((await listAlertDedupe()).map((row) => row.key)).toEqual(['replace-key'])
    const stored = await db.settings.toArray()
    expect(stored.find((row) => row.key === 'preferences')?.value).toEqual({ currency: 'JPY' })
    expect(stored.find((row) => row.key === MARKET_API_KEY)?.value).toBe('local-secret')
    expect(stored.find((row) => row.key === 'lastExportAt')?.value).toBe(111)
    expect(stored.find((row) => row.key === 'dataGeneration')?.value).toBe(6)
  })

  it('rolls back merge writes when a later table fails', async () => {
    await setSetting('preferences', { currency: 'EUR' })
    const backup: BackupFile = {
      ...validBackup,
      data: {
        ...validBackup.data,
        trades: [makeTrade('rollback-trade')],
        assets: [makeAsset('rollback-asset')],
      },
    }
    const spy = vi.spyOn(db.assets, 'bulkPut').mockRejectedValueOnce(new Error('boom'))
    await expect(importBackup(backup, 'merge')).rejects.toThrow('boom')
    spy.mockRestore()
    expect(await listTrades()).toEqual([])
    expect(await listAssets()).toEqual([])
    expect((await db.settings.get('preferences'))?.value).toEqual({ currency: 'EUR' })
  })
})

describe('local backup timestamp helpers', () => {
  it('reads null before export and stores the successful export time', async () => {
    const { getLastExportAt, markExported } = await import('./repositories/settings.repo')
    expect(await getLastExportAt()).toBeNull()
    await markExported(123456)
    expect(await getLastExportAt()).toBe(123456)
  })
})
