import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/i18n/translate'
import { en } from '@/i18n/en'
import { fa } from '@/i18n/fa'
import { DOCS, getDoc, getDocGroups, pickBody } from './registry'

const t = createTranslator(en)
const EXPECTED_SLUGS = [
  'trading-concepts-and-terminology',
  'calculations',
  'journal',
  'portfolio',
  'alerts',
  'other',
  'data-and-backups',
]

function countMatches(text: string, pattern: RegExp): number {
  return [...text.matchAll(pattern)].length
}

describe('docs registry', () => {
  it('registers the seven guides in order', () => {
    expect(DOCS.map((doc) => doc.slug)).toEqual(EXPECTED_SLUGS)
  })

  it('keeps the group order stable', () => {
    expect(getDocGroups('en', t).map((group) => group.name)).toEqual([
      'Start here',
      'Trading tools',
      'Reference',
    ])
  })

  it('resolves every registered doc', () => {
    const docs = getDocGroups('en', t).flatMap((group) => group.docs)
    expect(docs).toHaveLength(DOCS.length)
    for (const doc of docs) {
      expect(doc.title).not.toBe('')
      expect(doc.summary).not.toBe('')
      expect(doc.body).not.toBe('')
    }
  })

  it('translates metadata with the locale dictionary', () => {
    const doc = getDoc('calculations', 'fa', createTranslator(fa))
    expect(doc?.title).toBe('محاسبات')
    expect(doc?.summary).not.toBe('')
  })

  describe('pickBody', () => {
    it('prefers the localized body', () => {
      expect(pickBody('a', 'fa', { a: 'fa body' }, { a: 'en body' })).toBe('fa body')
    })

    it('falls back to the english body when the localized one is missing', () => {
      expect(pickBody('a', 'fa', {}, { a: 'en body' })).toBe('en body')
    })

    it('returns an empty string when no body exists', () => {
      expect(pickBody('a', 'fa', {}, {})).toBe('')
    })

    it('uses the english body for the english locale', () => {
      expect(pickBody('a', 'en', { a: 'fa body' }, { a: 'en body' })).toBe('en body')
    })
  })

  it('returns undefined for unknown slugs', () => {
    expect(getDoc('missing', 'en', t)).toBeUndefined()
  })

  it('returns undefined for retired or removed guide slugs', () => {
    for (const slug of [
      'getting-started',
      'position-calculator',
      'markets-and-symbols',
      'filtering-and-stats',
      'calculator-overview',
      'markets',
      'filtering',
      'themes',
      'language',
      'design-philosophy',
      'ai-usage',
      'releases',
    ]) {
      expect(getDoc(slug, 'en', t), slug).toBeUndefined()
    }
  })

  it('ships a persian body for every registered doc', () => {
    const faT = createTranslator(fa)
    for (const meta of DOCS) {
      const faDoc = getDoc(meta.slug, 'fa', faT)
      const enDoc = getDoc(meta.slug, 'en', t)
      expect(faDoc?.body, meta.slug).not.toBe('')
      expect(faDoc?.body, meta.slug).not.toBe(enDoc?.body)
    }
  })

  it('keeps heading and display-math counts aligned across locales', () => {
    const faT = createTranslator(fa)
    for (const slug of EXPECTED_SLUGS) {
      const enBody = getDoc(slug, 'en', t)?.body ?? ''
      const faBody = getDoc(slug, 'fa', faT)?.body ?? ''
      expect(enBody, slug).not.toBe('')
      expect(faBody, slug).not.toBe('')
      expect(faBody, slug).not.toBe(enBody)
      expect(countMatches(faBody, /^#{1,6}\s/gm), slug).toBe(countMatches(enBody, /^#{1,6}\s/gm))
      expect(countMatches(faBody, /\$\$/g), slug).toBe(countMatches(enBody, /\$\$/g))
    }
  })

  it('includes display math in every formula guide', () => {
    const faT = createTranslator(fa)
    for (const slug of ['calculations', 'journal', 'portfolio']) {
      for (const body of [getDoc(slug, 'en', t)?.body ?? '', getDoc(slug, 'fa', faT)?.body ?? '']) {
        expect(countMatches(body, /\$\$/g), slug).toBeGreaterThan(0)
      }
    }
  })

  it('links only to registered documentation slugs in guide bodies', () => {
    const slugs = new Set(EXPECTED_SLUGS)
    const faT = createTranslator(fa)
    for (const locale of ['en', 'fa'] as const) {
      const translator = locale === 'fa' ? faT : t
      for (const slug of EXPECTED_SLUGS) {
        const body = getDoc(slug, locale, translator)?.body ?? ''
        for (const match of body.matchAll(/\/documentation\/([a-z0-9-]+)/g)) {
          const target = match[1] ?? ''
          expect(slugs.has(target), `${locale}/${slug}: /documentation/${target}`).toBe(true)
        }
      }
    }
  })
})
