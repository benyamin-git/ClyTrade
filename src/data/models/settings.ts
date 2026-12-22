import { z } from 'zod'
import { DEFAULT_MARKET, marketSchema } from './market'
import { priceProviderChoiceSchema } from './price'

export const timeRangeSchema = z.enum(['7d', '30d', '90d', 'ytd', 'all'])

export const languageSchema = z.enum(['en', 'fa'])

export const PREFERENCE_LIMITS = {
  accountSize: { min: 0, max: Number.POSITIVE_INFINITY },
  riskPercent: { min: 0, max: 100 },
  leverage: { min: 1, max: Number.POSITIVE_INFINITY },
  feePercent: { min: 0, max: Number.POSITIVE_INFINITY },
  maintenanceMarginPercent: { min: 0, max: 100 },
} as const

export type BoundedPreference = keyof typeof PREFERENCE_LIMITS

export function validatePreferenceNumber(
  field: 'accountSize' | 'riskPercent',
  value: number | null,
): boolean {
  if (value === null) return true
  const limit = PREFERENCE_LIMITS[field]
  return Number.isFinite(value) && value > limit.min && value <= limit.max
}

export const currencySchema = z.string().regex(/^[A-Z]{3}$/)
export const accountSizeSchema = z.number().finite().positive().nullable()
export const riskPercentSchema = z.number().finite().positive().max(100).nullable()

export const preferencesSchema = z.object({
  currency: currencySchema,
  defaultMarket: marketSchema.default(DEFAULT_MARKET),
  accountSize: accountSizeSchema,
  riskPercent: riskPercentSchema,
  leverage: z.number().min(PREFERENCE_LIMITS.leverage.min),
  feePercent: z.number().min(PREFERENCE_LIMITS.feePercent.min),
  maintenanceMarginPercent: z
    .number()
    .min(PREFERENCE_LIMITS.maintenanceMarginPercent.min)
    .max(PREFERENCE_LIMITS.maintenanceMarginPercent.max),
  defaultTimeRange: timeRangeSchema,
  simplifiedNumbers: z.boolean().default(true),
  feesInRisk: z.boolean().default(true),
  language: languageSchema.nullable().default(null),
  priceProvider: priceProviderChoiceSchema.default('auto'),
  autoCloseByDefault: z.boolean().default(false),
  notificationsEnabled: z.boolean().default(false),
  backgroundMonitoring: z.boolean().default(false),
  windowsCloseBehavior: z.enum(['unset', 'tray', 'quit']).default('unset'),
})

export type Preferences = z.infer<typeof preferencesSchema>

export const DEFAULT_PREFERENCES: Preferences = {
  currency: 'USD',
  defaultMarket: 'unspecified',
  accountSize: null,
  riskPercent: null,
  leverage: 10,
  feePercent: 0.05,
  maintenanceMarginPercent: 0.5,
  defaultTimeRange: '30d',
  simplifiedNumbers: true,
  feesInRisk: true,
  language: null,
  priceProvider: 'auto',
  autoCloseByDefault: false,
  notificationsEnabled: false,
  backgroundMonitoring: false,
  windowsCloseBehavior: 'unset',
}

export interface SettingRow {
  key: string
  value: unknown
  updatedAt: number
}

export const PREFERENCES_KEY = 'preferences'
export const MARKET_API_KEY = 'marketApiKey'
export const MARKET_USAGE_KEY = 'marketUsage'
export const COINGECKO_MONTHLY_LIMIT = 10_000
export const LAST_EXPORT_KEY = 'lastExportAt'
export const DATA_GENERATION_KEY = 'dataGeneration'
export const LOCAL_ONLY_SETTING_KEYS = new Set<string>([
  MARKET_API_KEY,
  MARKET_USAGE_KEY,
  LAST_EXPORT_KEY,
  DATA_GENERATION_KEY,
])

export interface MarketUsage {
  month: string
  coingeckoRequests: number
  nativeCoingeckoRequests: number
}

export function monthKey(now: number): string {
  return new Date(now).toISOString().slice(0, 7)
}

export function parseMarketUsage(value: unknown, now: number): MarketUsage {
  if (value !== null && typeof value === 'object') {
    const row = value as {
      month?: unknown
      coingeckoRequests?: unknown
      nativeCoingeckoRequests?: unknown
    }
    if (
      row.month === monthKey(now) &&
      typeof row.coingeckoRequests === 'number' &&
      Number.isFinite(row.coingeckoRequests) &&
      row.coingeckoRequests >= 0
    ) {
      return {
        month: row.month,
        coingeckoRequests: Math.floor(row.coingeckoRequests),
        nativeCoingeckoRequests:
          typeof row.nativeCoingeckoRequests === 'number' &&
          Number.isFinite(row.nativeCoingeckoRequests) &&
          row.nativeCoingeckoRequests >= 0
            ? Math.floor(row.nativeCoingeckoRequests)
            : 0,
      }
    }
  }
  return { month: monthKey(now), coingeckoRequests: 0, nativeCoingeckoRequests: 0 }
}

export function parsePreferences(value: unknown): Preferences {
  const source =
    value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return {
    currency: repairField(
      preferencesSchema.shape.currency,
      DEFAULT_PREFERENCES.currency,
      source.currency,
    ),
    defaultMarket: repairField(
      preferencesSchema.shape.defaultMarket,
      DEFAULT_PREFERENCES.defaultMarket,
      source.defaultMarket,
    ),
    accountSize: repairField(
      preferencesSchema.shape.accountSize,
      DEFAULT_PREFERENCES.accountSize,
      source.accountSize,
    ),
    riskPercent: repairField(
      preferencesSchema.shape.riskPercent,
      DEFAULT_PREFERENCES.riskPercent,
      source.riskPercent,
    ),
    leverage: repairField(
      preferencesSchema.shape.leverage,
      DEFAULT_PREFERENCES.leverage,
      source.leverage,
    ),
    feePercent: repairField(
      preferencesSchema.shape.feePercent,
      DEFAULT_PREFERENCES.feePercent,
      source.feePercent,
    ),
    maintenanceMarginPercent: repairField(
      preferencesSchema.shape.maintenanceMarginPercent,
      DEFAULT_PREFERENCES.maintenanceMarginPercent,
      source.maintenanceMarginPercent,
    ),
    defaultTimeRange: repairField(
      preferencesSchema.shape.defaultTimeRange,
      DEFAULT_PREFERENCES.defaultTimeRange,
      source.defaultTimeRange,
    ),
    simplifiedNumbers: repairField(
      preferencesSchema.shape.simplifiedNumbers,
      DEFAULT_PREFERENCES.simplifiedNumbers,
      source.simplifiedNumbers,
    ),
    feesInRisk: repairField(
      preferencesSchema.shape.feesInRisk,
      DEFAULT_PREFERENCES.feesInRisk,
      source.feesInRisk,
    ),
    language: repairField(
      preferencesSchema.shape.language,
      DEFAULT_PREFERENCES.language,
      source.language,
    ),
    priceProvider: repairField(
      preferencesSchema.shape.priceProvider,
      DEFAULT_PREFERENCES.priceProvider,
      source.priceProvider,
    ),
    autoCloseByDefault: repairField(
      preferencesSchema.shape.autoCloseByDefault,
      DEFAULT_PREFERENCES.autoCloseByDefault,
      source.autoCloseByDefault,
    ),
    notificationsEnabled: repairField(
      preferencesSchema.shape.notificationsEnabled,
      DEFAULT_PREFERENCES.notificationsEnabled,
      source.notificationsEnabled,
    ),
    backgroundMonitoring: repairField(
      preferencesSchema.shape.backgroundMonitoring,
      DEFAULT_PREFERENCES.backgroundMonitoring,
      source.backgroundMonitoring,
    ),
    windowsCloseBehavior: repairField(
      preferencesSchema.shape.windowsCloseBehavior,
      DEFAULT_PREFERENCES.windowsCloseBehavior,
      source.windowsCloseBehavior,
    ),
  }
}

function repairField<T>(schema: z.ZodType<T>, fallback: T, value: unknown): T {
  const result = schema.safeParse(value)
  return result.success ? result.data : fallback
}
