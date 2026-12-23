import { z } from 'zod'
import { timestampSchema } from './timestamp'

const positivePrice = z.number().finite().positive()

export const priceProviderSchema = z.enum(['binance', 'coingecko'])
export type PriceProviderId = z.infer<typeof priceProviderSchema>

export const priceProviderChoiceSchema = z.enum(['auto', 'binance', 'coingecko'])
export type PriceProviderChoice = z.infer<typeof priceProviderChoiceSchema>

export const priceCacheEntrySchema = z.object({
  key: z.string(),
  symbol: z.string(),
  provider: priceProviderSchema,
  price: positivePrice,
  fetchedAt: timestampSchema,
  sourceTimestamp: timestampSchema.nullable(),
})
export type PriceCacheEntry = z.infer<typeof priceCacheEntrySchema>

export const marketSymbolSchema = z.object({
  id: z.string(),
  provider: priceProviderSchema,
  priceId: z.string(),
  symbol: z.string(),
  name: z.string().nullable(),
  quote: z.string().nullable(),
  rank: z.number().int().nullable(),
  updatedAt: timestampSchema,
})
export type MarketSymbol = z.infer<typeof marketSymbolSchema>

export const alertRepeatSchema = z.enum(['once', 'cross-back', 'cooldown'])
export type AlertRepeat = z.infer<typeof alertRepeatSchema>

export const alertPriceModeSchema = z.enum(['above', 'below', 'crossing', 'range'])
export type AlertPriceMode = z.infer<typeof alertPriceModeSchema>

export const alertPercentDirectionSchema = z.enum(['up', 'down', 'both'])
export type AlertPercentDirection = z.infer<typeof alertPercentDirectionSchema>

const priceAlertBase = z.object({
  id: z.string().min(1).max(128),
  kind: z.enum(['price', 'percent']),
  symbol: z.string().min(1).max(64),
  binanceSymbol: z.string().max(128).nullable(),
  coingeckoId: z.string().max(128).nullable(),
  priceMode: alertPriceModeSchema.nullable(),
  level: positivePrice.nullable(),
  rangeLow: positivePrice.nullable(),
  rangeHigh: positivePrice.nullable(),
  percent: positivePrice.max(1000).nullable(),
  percentDirection: alertPercentDirectionSchema.nullable(),
  repeat: alertRepeatSchema,
  cooldownMinutes: z.number().int().min(15).max(1440),
  referencePrice: positivePrice.nullable(),
  lastPrice: positivePrice.nullable(),
  armed: z.boolean(),
  enabled: z.boolean(),
  note: z.string().max(2000).nullable(),
  lastFiredAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
})

export const priceAlertSchema = priceAlertBase.superRefine((alert, ctx) => {
  if (alert.kind === 'price') {
    if (alert.percent !== null) {
      ctx.addIssue({ code: 'custom', path: ['percent'], message: 'Price rule cannot set percent' })
    }
    if (alert.percentDirection !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['percentDirection'],
        message: 'Price rule cannot set percent direction',
      })
    }
    if (alert.priceMode === null) {
      ctx.addIssue({ code: 'custom', path: ['priceMode'], message: 'Price rule needs a mode' })
      return
    }
    if (alert.priceMode === 'range') {
      if (alert.level !== null) {
        ctx.addIssue({ code: 'custom', path: ['level'], message: 'Range rule cannot set level' })
      }
      if (alert.rangeLow === null) {
        ctx.addIssue({ code: 'custom', path: ['rangeLow'], message: 'Range rule needs rangeLow' })
      }
      if (alert.rangeHigh === null) {
        ctx.addIssue({ code: 'custom', path: ['rangeHigh'], message: 'Range rule needs rangeHigh' })
      }
      if (
        alert.rangeLow !== null &&
        alert.rangeHigh !== null &&
        alert.rangeLow >= alert.rangeHigh
      ) {
        ctx.addIssue({ code: 'custom', path: ['rangeHigh'], message: 'Range must be ordered' })
      }
    } else {
      if (alert.level === null) {
        ctx.addIssue({ code: 'custom', path: ['level'], message: 'Price rule needs a level' })
      }
      if (alert.rangeLow !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['rangeLow'],
          message: 'Level rule cannot set rangeLow',
        })
      }
      if (alert.rangeHigh !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['rangeHigh'],
          message: 'Level rule cannot set rangeHigh',
        })
      }
    }
    return
  }
  if (alert.priceMode !== null) {
    ctx.addIssue({ code: 'custom', path: ['priceMode'], message: 'Percent rule cannot set mode' })
  }
  if (alert.level !== null) {
    ctx.addIssue({ code: 'custom', path: ['level'], message: 'Percent rule cannot set level' })
  }
  if (alert.rangeLow !== null || alert.rangeHigh !== null) {
    ctx.addIssue({ code: 'custom', path: ['rangeLow'], message: 'Percent rule cannot set range' })
  }
  if (alert.percent === null) {
    ctx.addIssue({ code: 'custom', path: ['percent'], message: 'Percent rule needs percent' })
  }
  if (alert.percentDirection === null) {
    ctx.addIssue({
      code: 'custom',
      path: ['percentDirection'],
      message: 'Percent rule needs direction',
    })
  } else if (
    (alert.percentDirection === 'down' || alert.percentDirection === 'both') &&
    alert.percent !== null &&
    alert.percent >= 100
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['percent'],
      message: 'Down/both percent must be below 100',
    })
  }
})
export type PriceAlert = z.infer<typeof priceAlertSchema>
export type PriceAlertDraft = Omit<PriceAlert, 'id' | 'createdAt' | 'updatedAt'>

export const alertEventKindSchema = z.enum([
  'target',
  'stop',
  'level',
  'percent',
  'gap',
  'stale',
  'conflict',
])
export type AlertEventKind = z.infer<typeof alertEventKindSchema>

export const alertEventStatusSchema = z.enum(['unread', 'read', 'resolved', 'dismissed'])
export type AlertEventStatus = z.infer<typeof alertEventStatusSchema>

export const alertResolutionSchema = z.enum(['target', 'stop', 'edit', 'dismiss', 'refresh'])
export type AlertResolution = z.infer<typeof alertResolutionSchema>

export const alertEventSchema = z.object({
  id: z.string().min(1).max(128),
  kind: alertEventKindSchema,
  tradeId: z.string().max(128).nullable(),
  ruleId: z.string().max(128).nullable(),
  symbol: z.string().max(64),
  price: positivePrice,
  level: positivePrice.nullable(),
  targetPrice: positivePrice.nullable(),
  stopPrice: positivePrice.nullable(),
  at: timestampSchema,
  provider: priceProviderSchema.nullable(),
  status: alertEventStatusSchema,
  resolution: alertResolutionSchema.nullable(),
  readAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  note: z.string().max(2000).nullable().optional(),
  direction: z.enum(['long', 'short']).optional(),
  dedupeKey: z.string().max(512).nullable().optional(),
  configKey: z.string().max(512).nullable().optional(),
  ruleUpdatedAt: timestampSchema.nullable().optional(),
})
export type AlertEvent = z.infer<typeof alertEventSchema>
export type AlertEventDraft = Omit<AlertEvent, 'id' | 'createdAt'>
