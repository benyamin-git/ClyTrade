import { z } from 'zod'
import { alertDedupeRowSchema } from './alertDedupe'

export const settingRowSchema = z.object({
  key: z.string(),
  value: z.unknown(),
  updatedAt: z.number(),
})

export const alertDedupeListSchema = z.array(alertDedupeRowSchema).max(1000)
