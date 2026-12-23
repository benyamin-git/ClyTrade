import { z } from 'zod'
import { DEFAULT_MARKET, marketSchema } from './market'
import { timestampSchema } from './timestamp'

export const directionSchema = z.enum(['long', 'short'])
export type Direction = z.infer<typeof directionSchema>

export const tradeStatusSchema = z.enum(['open', 'closed'])
export type TradeStatus = z.infer<typeof tradeStatusSchema>

function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of tags) {
    const tag = raw.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(tag)
  }
  return result
}

const finiteNumber = z.number().finite()

const tradeBase = z.object({
  id: z.string().min(1).max(128),
  symbol: z.string().min(1).max(64),
  market: marketSchema.default(DEFAULT_MARKET),
  direction: directionSchema,
  status: tradeStatusSchema,
  entryPrice: finiteNumber.positive(),
  exitPrice: finiteNumber.positive().nullable(),
  size: finiteNumber.positive(),
  leverage: finiteNumber.min(1),
  stopPrice: finiteNumber.positive().nullable(),
  targetPrice: finiteNumber.positive().nullable(),
  fees: finiteNumber.min(0),
  openedAt: timestampSchema,
  closedAt: timestampSchema.nullable(),
  strategy: z.string().max(2000).nullable(),
  notes: z.string().max(10_000).nullable(),
  tags: z.array(z.string().max(64)).max(100).transform(normalizeTags),
  autoClose: z.boolean().default(false),
  binanceSymbol: z.string().max(128).nullable().default(null),
  coingeckoId: z.string().max(128).nullable().default(null),
  mappingOptOut: z.boolean().optional(),
  isSample: z.boolean().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
})

function refineTrade(
  value: {
    direction: 'long' | 'short'
    status: 'open' | 'closed'
    entryPrice: number
    exitPrice: number | null
    size: number
    stopPrice: number | null
    targetPrice: number | null
    fees: number
    openedAt: number
    closedAt: number | null
  },
  ctx: z.RefinementCtx,
): void {
  const notional = value.entryPrice * value.size
  if (!Number.isFinite(notional)) {
    ctx.addIssue({ code: 'custom', path: ['size'], message: 'Entry value overflows finite range' })
  } else if (!Number.isFinite(notional + value.fees)) {
    ctx.addIssue({ code: 'custom', path: ['fees'], message: 'Entry value plus fees overflows' })
  }
  if (value.exitPrice !== null) {
    const grossPnl = (value.exitPrice - value.entryPrice) * value.size
    if (!Number.isFinite(grossPnl)) {
      ctx.addIssue({ code: 'custom', path: ['exitPrice'], message: 'PnL overflows finite range' })
    } else if (!Number.isFinite(grossPnl - value.fees)) {
      ctx.addIssue({ code: 'custom', path: ['fees'], message: 'Net PnL overflows finite range' })
    }
  }
  if (value.direction === 'long') {
    if (value.stopPrice !== null && value.stopPrice >= value.entryPrice) {
      ctx.addIssue({
        code: 'custom',
        path: ['stopPrice'],
        message: 'Long stop must be below entry',
      })
    }
    if (value.targetPrice !== null && value.targetPrice <= value.entryPrice) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetPrice'],
        message: 'Long target must be above entry',
      })
    }
  } else {
    if (value.stopPrice !== null && value.stopPrice <= value.entryPrice) {
      ctx.addIssue({
        code: 'custom',
        path: ['stopPrice'],
        message: 'Short stop must be above entry',
      })
    }
    if (value.targetPrice !== null && value.targetPrice >= value.entryPrice) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetPrice'],
        message: 'Short target must be below entry',
      })
    }
  }
  if (value.status === 'open') {
    if (value.exitPrice !== null) {
      ctx.addIssue({ code: 'custom', path: ['exitPrice'], message: 'Open trade cannot have exit' })
    }
    if (value.closedAt !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['closedAt'],
        message: 'Open trade cannot have close time',
      })
    }
  } else {
    if (value.exitPrice === null) {
      ctx.addIssue({ code: 'custom', path: ['exitPrice'], message: 'Closed trade needs exit' })
    }
    if (value.closedAt === null) {
      ctx.addIssue({ code: 'custom', path: ['closedAt'], message: 'Closed trade needs close time' })
    } else if (value.closedAt < value.openedAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['closedAt'],
        message: 'Closed time cannot precede open time',
      })
    }
  }
}

export const tradeSchema = tradeBase.superRefine(refineTrade)

export type Trade = z.infer<typeof tradeSchema>

export const tradeDraftSchema = tradeBase
  .omit({ id: true, createdAt: true, updatedAt: true })
  .superRefine(refineTrade)

export type TradeDraft = z.input<typeof tradeDraftSchema>
