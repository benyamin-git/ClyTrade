import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import {
  clearDatabaseBlockState,
  getDatabaseBlockState,
  subscribeDatabaseBlockState,
} from './dbBlock'

function versionEvent(): IDBVersionChangeEvent {
  return { newVersion: 40, oldVersion: 30 } as IDBVersionChangeEvent
}

describe('database upgrade coordination', () => {
  beforeEach(() => {
    clearDatabaseBlockState()
  })

  afterEach(() => {
    clearDatabaseBlockState()
    vi.restoreAllMocks()
  })

  it('surfaces a blocked upgrade and clears it once the database is ready', async () => {
    await db.open()
    const listener = vi.fn()
    const unsubscribe = subscribeDatabaseBlockState(listener)
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    db.on('blocked').fire(versionEvent())

    expect(getDatabaseBlockState()).toBe('blocked')
    expect(listener).toHaveBeenCalledOnce()
    unsubscribe()

    db.close()
    await db.open()
    expect(getDatabaseBlockState()).toBeNull()
    warn.mockRestore()
  })

  it('closes on versionchange so another tab can upgrade', async () => {
    await db.open()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    db.on('versionchange').fire(versionEvent())

    expect(getDatabaseBlockState()).toBe('versionchange')
    expect(db.isOpen()).toBe(false)

    await db.open()
    expect(getDatabaseBlockState()).toBeNull()
    warn.mockRestore()
  })
})
