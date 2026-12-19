import { z } from 'zod'
import { MAX_ALERT_DEDUPE_ROWS, alertDedupeRowSchema } from './alertDedupe'
import { timestampSchema } from './timestamp'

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
  updatedAt: timestampSchema,
})

export const alertDedupeListSchema = z.array(alertDedupeRowSchema).max(MAX_ALERT_DEDUPE_ROWS)
