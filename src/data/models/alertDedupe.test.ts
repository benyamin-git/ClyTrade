import { describe, expect, it } from 'vitest'
import {
  ALERT_DEDUPE_MAX_AGE_MS,
  MAX_ALERT_DEDUPE_ROWS,
  alertDedupeRowSchema,
  pruneAlertDedupeRows,
  type AlertDedupeRow,
} from './alertDedupe'

const validRow: AlertDedupeRow = {
  key: 'trade:trade-1:target:long:long|120|90',
  kind: 'target',
  ownerId: 'trade-1',
  createdAt: 1,
  updatedAt: 1,
  configKey: 'long|120|90',
}

function claim(key: string, overrides: Partial<AlertDedupeRow> = {}): AlertDedupeRow {
  return {
    ...validRow,
    key,
    ...overrides,
  }
}

describe('alertDedupeRowSchema', () => {
  it('accepts a valid dedupe row', () => {
    expect(alertDedupeRowSchema.safeParse(validRow).success).toBe(true)
  })

  it('accepts null owner and config keys', () => {
    expect(
      alertDedupeRowSchema.safeParse({ ...validRow, ownerId: null, configKey: null }).success,
    ).toBe(true)
  })

  it.each([
    ['empty key', { key: '' }],
    ['oversized key', { key: 'x'.repeat(513) }],
    ['unknown kind', { kind: 'bogus' }],
    ['non-finite timestamp', { createdAt: Number.NaN }],
    ['oversized config key', { configKey: 'x'.repeat(513) }],
  ])('rejects %s', (_name, overrides) => {
    expect(alertDedupeRowSchema.safeParse({ ...validRow, ...overrides }).success).toBe(false)
  })
})

describe('pruneAlertDedupeRows', () => {
  it('drops superseded rule claims while keeping the newest claim per rule and kind', () => {
    const rows = [
      claim('rule:r1:level:100:cfg|null|true', {
        kind: 'level',
        ownerId: 'r1',
        updatedAt: 1,
        createdAt: 1,
      }),
      claim('rule:r1:level:100:cfg|1000|true', {
        kind: 'level',
        ownerId: 'r1',
        updatedAt: 2,
        createdAt: 2,
      }),
      claim('rule:r1:stale::cfg|1000|true', {
        kind: 'stale',
        ownerId: 'r1',
        updatedAt: 3,
        createdAt: 3,
      }),
      claim('trade:t1:target:120:long|120|90', { updatedAt: 1, createdAt: 1 }),
    ]

    const kept = pruneAlertDedupeRows(rows, { now: 10 })

    expect(kept.map((row) => row.key).sort()).toEqual(
      [
        'rule:r1:level:100:cfg|1000|true',
        'rule:r1:stale::cfg|1000|true',
        'trade:t1:target:120:long|120|90',
      ].sort(),
    )
  })

  it('keeps a preferred newest claim when rule timestamps tie', () => {
    const rows = [
      claim('rule:r1:level:100:cfg|a|true', {
        kind: 'level',
        ownerId: 'r1',
        updatedAt: 5,
        createdAt: 5,
      }),
      claim('rule:r1:level:100:cfg|b|true', {
        kind: 'level',
        ownerId: 'r1',
        updatedAt: 5,
        createdAt: 5,
      }),
    ]

    const kept = pruneAlertDedupeRows(rows, {
      now: 10,
      newestKeys: ['rule:r1:level:100:cfg|a|true', 'rule:r1:level:100:cfg|b|true'],
    })

    expect(kept.map((row) => row.key)).toEqual(['rule:r1:level:100:cfg|b|true'])
  })

  it('drops claims older than the age cap and keeps the boundary age', () => {
    const now = 10_000_000_000
    const rows = [
      claim('boundary', { updatedAt: now - ALERT_DEDUPE_MAX_AGE_MS }),
      claim('expired', { updatedAt: now - ALERT_DEDUPE_MAX_AGE_MS - 1 }),
    ]

    const kept = pruneAlertDedupeRows(rows, { now })

    expect(kept.map((row) => row.key)).toEqual(['boundary'])
  })

  it('caps the total number of claims and keeps the newest rows', () => {
    const now = MAX_ALERT_DEDUPE_ROWS + 10
    const rows = Array.from({ length: MAX_ALERT_DEDUPE_ROWS + 5 }, (_, index) =>
      claim(`trade:t${index}:target:120:long|120|90`, { updatedAt: index + 1 }),
    )

    const kept = pruneAlertDedupeRows(rows, { now })

    expect(kept).toHaveLength(MAX_ALERT_DEDUPE_ROWS)
    expect(kept.some((row) => row.key === 'trade:t0:target:120:long|120|90')).toBe(false)
    expect(
      kept.some((row) => row.key === `trade:t${MAX_ALERT_DEDUPE_ROWS + 4}:target:120:long|120|90`),
    ).toBe(true)
  })
})
