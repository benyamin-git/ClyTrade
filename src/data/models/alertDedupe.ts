import { z } from 'zod'
import { alertEventKindSchema } from './price'

export const alertDedupeRowSchema = z.object({
  key: z.string().min(1).max(512),
  kind: alertEventKindSchema,
  ownerId: z.string().max(128).nullable(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
  configKey: z.string().max(512).nullable(),
})

export type AlertDedupeRow = z.infer<typeof alertDedupeRowSchema>
