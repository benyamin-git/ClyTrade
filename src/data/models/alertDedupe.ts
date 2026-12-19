import { z } from 'zod'
import { alertEventKindSchema } from './price'
import { timestampSchema } from './timestamp'

export const MAX_ALERT_DEDUPE_ROWS = 1000
export const ALERT_DEDUPE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000

export const alertDedupeRowSchema = z.object({
  key: z.string().min(1).max(512),
  kind: alertEventKindSchema,
  ownerId: z.string().max(128).nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  configKey: z.string().max(512).nullable(),
})

export type AlertDedupeRow = z.infer<typeof alertDedupeRowSchema>

export interface AlertDedupePruneOptions {
  now: number
  maxRows?: number
  maxAgeMs?: number
  newestKeys?: readonly string[]
}

function compareNewestFirst(
  left: AlertDedupeRow,
  right: AlertDedupeRow,
  ranks: ReadonlyMap<string, number>,
): number {
  if (left.updatedAt !== right.updatedAt) return right.updatedAt - left.updatedAt
  const leftRank = ranks.get(left.key) ?? -1
  const rightRank = ranks.get(right.key) ?? -1
  if (leftRank !== rightRank) return rightRank - leftRank
  if (left.createdAt !== right.createdAt) return right.createdAt - left.createdAt
  return left.key.localeCompare(right.key)
}

export function pruneAlertDedupeRows(
  rows: readonly AlertDedupeRow[],
  options: AlertDedupePruneOptions,
): AlertDedupeRow[] {
  const maxRows = Math.max(0, Math.floor(options.maxRows ?? MAX_ALERT_DEDUPE_ROWS))
  const maxAgeMs = options.maxAgeMs ?? ALERT_DEDUPE_MAX_AGE_MS
  const ranks = new Map<string, number>()
  options.newestKeys?.forEach((key, index) => ranks.set(key, index))
  const fresh = rows.filter(
    (row) => maxAgeMs === Number.POSITIVE_INFINITY || options.now - row.updatedAt <= maxAgeMs,
  )
  const latestRuleClaims = new Map<string, AlertDedupeRow>()
  const kept: AlertDedupeRow[] = []
  for (const row of fresh) {
    if (!row.key.startsWith('rule:')) {
      kept.push(row)
      continue
    }
    const family = `${row.ownerId ?? ''}:${row.kind}`
    const existing = latestRuleClaims.get(family)
    if (!existing || compareNewestFirst(row, existing, ranks) < 0) {
      latestRuleClaims.set(family, row)
    }
  }
  kept.push(...latestRuleClaims.values())
  kept.sort((left, right) => compareNewestFirst(left, right, ranks))
  return kept.slice(0, maxRows)
}
