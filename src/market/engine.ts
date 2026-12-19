import type { AlertEventDraft } from '@/data/models/price'
import { alertDedupeRowSchema, type AlertDedupeRow } from '@/data/models/alertDedupe'
import { getDataGeneration } from '@/data/coordinator'
import { db } from '@/data/db'
import {
  createAlertEvent,
  listAlertEvents,
  listAlerts,
  pruneAlertDedupe,
  pruneAlertEvents,
  updateAlertState,
} from '@/data/repositories/alerts.repo'
import { listPriceCache } from '@/data/repositories/prices.repo'
import { applyAutoClose, listTrades } from '@/data/repositories/trades.repo'
import { evaluatePrices } from './evaluate'
import { STALE_MS, type ProviderPrice } from './types'

export interface EngineOptions {
  now?: number
  generation?: number
  note: (input: {
    symbol: string
    level: number
    reason: 'target' | 'stop'
    at: number
    price: number
  }) => string
}

export interface EvaluationSummary {
  events: number
  closes: number
  reviews: number
}

const HISTORY_LIMIT = 500

let inFlight: Promise<EvaluationSummary> | null = null

function isUnresolved(status: AlertEventDraft['status']): boolean {
  return status === 'unread' || status === 'read'
}

function fallbackDedupeKey(event: {
  kind: AlertEventDraft['kind']
  tradeId: string | null
  ruleId: string | null
  level: number | null
  targetPrice: number | null
  stopPrice: number | null
  price: number
  direction?: 'long' | 'short'
  configKey?: string | null
  ruleUpdatedAt?: number | null
}): string | null {
  const owner = event.tradeId ?? event.ruleId ?? ''
  if (event.kind === 'level' || event.kind === 'percent') return null
  if (event.kind === 'gap') {
    return `gap|${owner}|${event.targetPrice ?? ''}|${event.stopPrice ?? ''}`
  }
  if (event.kind === 'stale') return `stale|${owner}|${event.price}`
  return `${event.kind}|${owner}|${event.level ?? ''}`
}

function dedupeKey(event: AlertEventDraft): string | null {
  if (event.dedupeKey !== undefined && event.dedupeKey !== null) return event.dedupeKey
  return fallbackDedupeKey(event)
}

function addKey(set: Set<string>, event: AlertEventDraft): void {
  const key = dedupeKey(event)
  if (key !== null) set.add(key)
}

function shouldSuppressHistory(
  event: AlertEventDraft,
  unresolved: ReadonlySet<string>,
  dismissedReviews: ReadonlySet<string>,
): boolean {
  const fallback = fallbackDedupeKey(event)
  const key = dedupeKey(event)
  if (key !== null && unresolved.has(key)) return true
  if (fallback !== null && unresolved.has(fallback)) return true
  if (event.kind !== 'gap' && event.kind !== 'stale') return false
  return (
    (key !== null && dismissedReviews.has(key)) ||
    (fallback !== null && dismissedReviews.has(fallback))
  )
}

async function evaluateAndPersist(options: EngineOptions): Promise<EvaluationSummary> {
  const now = options.now ?? Date.now()
  return db.transaction(
    'rw',
    [db.trades, db.priceAlerts, db.alertEvents, db.alertDedupe, db.settings, db.priceCache],
    async () => {
      if (options.generation !== undefined && (await getDataGeneration()) !== options.generation) {
        return { events: 0, closes: 0, reviews: 0 }
      }
      await pruneAlertDedupe(now)
      const [trades, rules, cache, history, claims] = await Promise.all([
        listTrades(),
        listAlerts(),
        listPriceCache(),
        listAlertEvents(HISTORY_LIMIT),
        db.alertDedupe.toArray(),
      ])

      const openTrades = trades.filter(
        (trade) => trade.status === 'open' && trade.isSample !== true,
      )
      const openById = new Map(openTrades.map((trade) => [trade.id, trade]))
      const activeRules = rules.filter((rule) => rule.enabled)
      const prices = new Map<string, ProviderPrice>(
        cache.map((entry): [string, ProviderPrice] => [entry.key, entry]),
      )

      const result = evaluatePrices({
        now,
        prices,
        trades: openTrades,
        rules: activeRules,
        staleMs: STALE_MS,
      })

      const unresolved = new Set<string>()
      const dismissedReviews = new Set<string>()
      for (const event of history) {
        if (isUnresolved(event.status)) addKey(unresolved, event)
        else if (event.status === 'dismissed' && (event.kind === 'gap' || event.kind === 'stale')) {
          addKey(dismissedReviews, event)
        }
      }
      const claimed = new Set(claims.map((row) => row.key))
      const claimRows: AlertDedupeRow[] = []
      let events = 0
      let reviews = 0

      function addClaim(draft: AlertEventDraft, key: string): void {
        if (claimed.has(key)) return
        claimed.add(key)
        claimRows.push(
          alertDedupeRowSchema.parse({
            key,
            kind: draft.kind,
            ownerId: draft.tradeId ?? draft.ruleId ?? null,
            createdAt: now,
            updatedAt: now,
            configKey: draft.configKey ?? null,
          }),
        )
      }

      async function record(draft: AlertEventDraft, type: 'event' | 'review'): Promise<boolean> {
        const key = dedupeKey(draft)
        if (shouldSuppressHistory(draft, unresolved, dismissedReviews)) {
          if (key !== null) addClaim(draft, key)
          return false
        }
        if (key !== null && claimed.has(key)) return false
        if (key !== null) addClaim(draft, key)
        await createAlertEvent(draft)
        addKey(unresolved, draft)
        if (type === 'event') events += 1
        else reviews += 1
        return true
      }

      for (const draft of result.events) {
        await record(draft, 'event')
      }
      for (const draft of result.reviews) {
        await record(draft, 'review')
      }

      let closes = 0
      for (const close of result.closes) {
        const trade = openById.get(close.tradeId)
        if (!trade) continue
        const applied = await applyAutoClose(close.tradeId, {
          level: close.level,
          at: close.at,
          direction: trade.direction,
          targetPrice: trade.targetPrice,
          stopPrice: trade.stopPrice,
          note: options.note({
            symbol: trade.symbol,
            level: close.level,
            reason: close.reason,
            at: close.at,
            price: close.price,
          }),
        })
        if (applied) closes += 1
      }

      for (const update of result.ruleUpdates) {
        await updateAlertState(update.id, update.patch)
      }

      if (claimRows.length > 0) await db.alertDedupe.bulkPut(claimRows)
      await pruneAlertDedupe(
        now,
        claimRows.map((row) => row.key),
      )
      await pruneAlertEvents(HISTORY_LIMIT)
      return { events, closes, reviews }
    },
  )
}

export function runAlertEvaluation(options: EngineOptions): Promise<EvaluationSummary> {
  if (inFlight) return inFlight
  const run = evaluateAndPersist(options)
  inFlight = run
  run.then(
    () => {
      if (inFlight === run) inFlight = null
    },
    () => {
      if (inFlight === run) inFlight = null
    },
  )
  return run
}
