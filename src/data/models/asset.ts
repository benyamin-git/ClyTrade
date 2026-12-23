import { z } from 'zod'
import { DEFAULT_MARKET, marketSchema } from './market'
import { timestampSchema } from './timestamp'

const finiteNumber = z.number().finite()

const assetBase = z.object({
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
  mappingOptOut: z.boolean().optional(),
  priceUpdatedAt: timestampSchema.nullable().optional(),
  isSample: z.boolean().optional(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
})

function refineAsset(
  value: {
    quantity: number
    averageCost: number
    currentPrice: number | null
  },
  ctx: z.RefinementCtx,
): void {
  if (!Number.isFinite(value.quantity * value.averageCost)) {
    ctx.addIssue({
      code: 'custom',
      path: ['averageCost'],
      message: 'Cost overflows finite range',
    })
  }
  if (value.currentPrice !== null) {
    if (!Number.isFinite(value.quantity * value.currentPrice)) {
      ctx.addIssue({
        code: 'custom',
        path: ['currentPrice'],
        message: 'Value overflows finite range',
      })
    }
    if (!Number.isFinite((value.currentPrice - value.averageCost) * value.quantity)) {
      ctx.addIssue({
        code: 'custom',
        path: ['currentPrice'],
        message: 'PnL overflows finite range',
      })
    }
  }
}

export const assetSchema = assetBase.superRefine(refineAsset)

export type Asset = z.infer<typeof assetSchema>

export const assetDraftSchema = assetBase
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
  })
  .superRefine(refineAsset)

export type AssetDraft = z.input<typeof assetDraftSchema>
