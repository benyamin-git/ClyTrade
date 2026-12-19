import { z } from 'zod'
import { DEFAULT_MARKET, marketSchema } from './market'
import { timestampSchema } from './timestamp'

const finiteNumber = z.number().finite()

export const assetSchema = z.object({
  id: z.string().min(1).max(128),
  symbol: z.string().min(1).max(64),
  market: marketSchema.default(DEFAULT_MARKET),
  name: z.string().max(200).nullable(),
  quantity: finiteNumber.positive(),
  averageCost: finiteNumber.min(0),
  currentPrice: finiteNumber.positive().nullable(),
  notes: z.string().max(10_000).nullable(),
  autoPrice: z.boolean().default(false),
  binanceSymbol: z.string().max(128).nullable().default(null),
  coingeckoId: z.string().max(128).nullable().default(null),
  priceUpdatedAt: timestampSchema.nullable().optional(),
  isSample: z.boolean().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
})

export type Asset = z.infer<typeof assetSchema>

export const assetDraftSchema = assetSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
})

export type AssetDraft = z.input<typeof assetDraftSchema>
