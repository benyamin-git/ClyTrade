import type { Locale } from '@/i18n/locales'
import type { Translator } from '@/i18n/translate'
import type { TranslationKey } from '@/i18n/types'

const enBodies = import.meta.glob('./en/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const localizedBodies = import.meta.glob('./fa/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

function slugFromPath(path: string): string {
  return (path.split('/').pop() ?? path).replace(/\.md$/, '')
}

function indexBodies(modules: Record<string, string>): Record<string, string> {
  const index: Record<string, string> = {}
  for (const [path, body] of Object.entries(modules)) {
    index[slugFromPath(path)] = body
  }
  return index
}

const EN_BODIES = indexBodies(enBodies)
const FA_BODIES = indexBodies(localizedBodies)

export function pickBody(
  slug: string,
  locale: Locale,
  faBodies: Record<string, string> = FA_BODIES,
  enBodies: Record<string, string> = EN_BODIES,
): string {
  return (locale === 'fa' ? faBodies[slug] : enBodies[slug]) ?? enBodies[slug] ?? ''
}

export interface DocMeta {
  slug: string
  groupKey: TranslationKey
  titleKey: TranslationKey
  summaryKey: TranslationKey
}

export interface DocEntry {
  slug: string
  group: string
  title: string
  summary: string
  body: string
}

export interface DocGroup {
  name: string
  docs: DocEntry[]
}

export const DOCS: readonly DocMeta[] = [
  {
    slug: 'getting-started',
    groupKey: 'docs.groups.start',
    titleKey: 'docs.items.getting-started.title',
    summaryKey: 'docs.items.getting-started.summary',
  },
  {
    slug: 'trading-concepts-and-terminology',
    groupKey: 'docs.groups.start',
    titleKey: 'docs.items.trading-concepts-and-terminology.title',
    summaryKey: 'docs.items.trading-concepts-and-terminology.summary',
  },
  {
    slug: 'position-calculator',
    groupKey: 'docs.groups.trading',
    titleKey: 'docs.items.position-calculator.title',
    summaryKey: 'docs.items.position-calculator.summary',
  },
  {
    slug: 'journal',
    groupKey: 'docs.groups.trading',
    titleKey: 'docs.items.journal.title',
    summaryKey: 'docs.items.journal.summary',
  },
  {
    slug: 'portfolio',
    groupKey: 'docs.groups.trading',
    titleKey: 'docs.items.portfolio.title',
    summaryKey: 'docs.items.portfolio.summary',
  },
  {
    slug: 'alerts',
    groupKey: 'docs.groups.trading',
    titleKey: 'docs.items.alerts.title',
    summaryKey: 'docs.items.alerts.summary',
  },
  {
    slug: 'markets-and-symbols',
    groupKey: 'docs.groups.reference',
    titleKey: 'docs.items.markets-and-symbols.title',
    summaryKey: 'docs.items.markets-and-symbols.summary',
  },
  {
    slug: 'filtering-and-stats',
    groupKey: 'docs.groups.reference',
    titleKey: 'docs.items.filtering-and-stats.title',
    summaryKey: 'docs.items.filtering-and-stats.summary',
  },
  {
    slug: 'data-and-backups',
    groupKey: 'docs.groups.reference',
    titleKey: 'docs.items.data-and-backups.title',
    summaryKey: 'docs.items.data-and-backups.summary',
  },
]

function resolveDoc(meta: DocMeta, locale: Locale, t: Translator): DocEntry {
  return {
    slug: meta.slug,
    group: t(meta.groupKey),
    title: t(meta.titleKey),
    summary: t(meta.summaryKey),
    body: pickBody(meta.slug, locale),
  }
}

export function getDocGroups(locale: Locale, t: Translator): DocGroup[] {
  const groups: DocGroup[] = []
  for (const meta of DOCS) {
    const entry = resolveDoc(meta, locale, t)
    const existing = groups.find((group) => group.name === entry.group)
    if (existing) {
      existing.docs.push(entry)
    } else {
      groups.push({ name: entry.group, docs: [entry] })
    }
  }
  return groups
}

export function getDoc(slug: string, locale: Locale, t: Translator): DocEntry | undefined {
  const meta = DOCS.find((doc) => doc.slug === slug)
  return meta ? resolveDoc(meta, locale, t) : undefined
}
