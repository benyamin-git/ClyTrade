import { describe, expect, it } from 'vitest'
import { en } from './en'
import { fa } from './fa'

function leaves(value: unknown, prefix = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[prefix, value]]
  if (!value || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, prefix === '' ? key : `${prefix}.${key}`),
  )
}

function keyPaths(value: unknown): string[] {
  return leaves(value).map(([key]) => key)
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1] ?? '').sort()
}

describe('dictionaries', () => {
  it('fa covers every en key and nothing more', () => {
    expect(keyPaths(fa).sort()).toEqual(keyPaths(en).sort())
  })

  it('keeps placeholders aligned between locales', () => {
    const faValues = new Map(leaves(fa))
    for (const [key, value] of leaves(en)) {
      expect(placeholders(faValues.get(key) ?? ''), key).toEqual(placeholders(value))
    }
  })

  it('keeps the reviewed Persian alert wording', () => {
    expect(fa.alerts.review.conflictDescription).toMatch(
      /^برخورد پس‌زمینه با این معامله دیگر هم‌خوان نیست\./,
    )
    expect(fa.preferences.notificationsHint).toContain('اجازه می‌خواهد')
    expect(fa.alerts.rules.lastFired).not.toMatch(/فعال/)
    expect(fa.alerts.rules.neverFired).not.toMatch(/فعال/)
  })

  it('uses a neutral Persian label for the Any tri-state filter', () => {
    expect(fa.filters.triState.any).toBe('همه')
    expect(fa.filters.triState.any).not.toBe('هیچ‌کدام')
  })

  it('does not advertise the removed filtering quick bar or deleted guides', () => {
    for (const dictionary of [en, fa]) {
      for (const key of [
        'getting-started',
        'position-calculator',
        'markets-and-symbols',
        'filtering-and-stats',
      ]) {
        expect(dictionary.docs.items).not.toHaveProperty(key)
      }
    }
    expect(en.docs.items.other.summary).not.toMatch(/quick bar/i)
    expect(fa.docs.items.other.summary).not.toMatch(/نوار سریع/)
  })

  it('removes retired meta guide keys', () => {
    for (const dictionary of [en, fa]) {
      expect(dictionary.docs.groups).not.toHaveProperty('basics')
      expect(dictionary.docs.groups).not.toHaveProperty('features')
      expect(dictionary.docs.groups).not.toHaveProperty('calculators')
      for (const key of [
        'design-philosophy',
        'ai-usage',
        'releases',
        'markets',
        'filtering',
        'themes',
        'language',
        'calculator-overview',
      ]) {
        expect(dictionary.docs.items).not.toHaveProperty(key)
      }
    }
  })
})
