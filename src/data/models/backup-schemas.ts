import { z } from 'zod'
import { alertDedupeRowSchema } from './alertDedupe'

export const MAX_SETTING_VALUE_CHARS = 100_000

export const settingRowSchema = z.object({
  key: z.string().min(1).max(128),
  value: z.unknown().refine(
    (value) => {
      try {
        return JSON.stringify(value).length <= MAX_SETTING_VALUE_CHARS
      } catch {
        return false
      }
    },
    { message: 'setting value is too large' },
  ),
  updatedAt: z.number().finite(),
})

export const alertDedupeListSchema = z.array(alertDedupeRowSchema).max(1000)
