import { describe, expect, it } from 'vitest'
import type { AlertDedupeRow } from '../models/alertDedupe'
import {
  claimAlertDedupeRow,
  clearAlertDedupe,
  listAlertDedupe,
  mergeAlertDedupe,
  replaceAllAlertDedupe,
} from './alerts.repo'

function row(key: string, overrides: Partial<AlertDedupeRow> = {}): AlertDedupeRow {
  return {
    key,
    kind: 'target',
    ownerId: 'trade-1',
    createdAt: 1,
    updatedAt: 1,
    configKey: 'long|120|90',
    ...overrides,
  }
}

describe('alert dedupe repository', () => {
  it('claims a key once and rejects a second claim', async () => {
    expect(await claimAlertDedupeRow(row('a'))).toBe(true)
    expect(await claimAlertDedupeRow(row('a', { updatedAt: 2 }))).toBe(false)
    expect((await listAlertDedupe()).map((entry) => entry.key)).toEqual(['a'])
  })

  it('merges by key and replaces atomically', async () => {
    await claimAlertDedupeRow(row('a'))
    await mergeAlertDedupe([row('a', { updatedAt: 5 }), row('b')])
    const merged = await listAlertDedupe()
    expect(merged).toHaveLength(2)
    expect(merged.find((entry) => entry.key === 'a')?.updatedAt).toBe(5)

    await replaceAllAlertDedupe([row('c')])
    expect((await listAlertDedupe()).map((entry) => entry.key)).toEqual(['c'])

    await clearAlertDedupe()
    expect(await listAlertDedupe()).toEqual([])
  })
})
