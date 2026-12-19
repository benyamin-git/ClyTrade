import type { AlertEvent, AlertEventKind, PriceAlert } from '@/data/models/price'
import { alertDedupeRowSchema, type AlertDedupeRow } from '@/data/models/alertDedupe'
import type { Trade } from '@/data/models/trade'
import { getDataGeneration } from '@/data/coordinator'
import { db } from '@/data/db'
import {
  getAlert,
  getAlertEvent,
  importAlertEvent,
  listAlertEvents,
  pruneAlertDedupe,
  pruneAlertEvents,
  updateAlertState,
} from '@/data/repositories/alerts.repo'
import { applyAutoClose, getTrade } from '@/data/repositories/trades.repo'
import { backgroundEventSchema, type BackgroundEvent } from './background'
import {
  ruleConfigKey,
  ruleDedupeKey,
  ruleEventLevel,
  tradeConfigKey,
  tradeDedupeKey,
  type RuleAlertKind,
  type TradeAlertKind,
} from './dedupe'

export const QUEUED_EVENT_MAX_AGE_MS = 24 * 60 * 60_000

export interface BackgroundNoteInput {
  symbol: string
  level: number
  reason: 'target' | 'stop'
  at: number
  price: number
}

export type BackgroundNote = (input: BackgroundNoteInput) => string

export interface BackgroundImportSummary {
  imported: number
  closed: number
  reviews: number
}

const HISTORY_LIMIT = 500

function hashString(value: string): string {
  let hash = 0x811c9dc5
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function boundedEventId(value: string): string {
  if (value.length <= 128) return value
  return `bg:${hashString(value)}:${hashString([...value].reverse().join(''))}`
}

interface AlertEventMeta {
  dedupeKey?: string | null
  configKey?: string | null
  ruleUpdatedAt?: number | null
}

function toAlertEvent(
  event: BackgroundEvent,
  id: string,
  kind: AlertEventKind,
  note: string | null,
  meta: AlertEventMeta = {},
): AlertEvent {
  return {
    id,
    kind,
    tradeId: event.tradeId,
    ruleId: event.ruleId,
    symbol: event.symbol,
    price: event.price,
    level: event.level,
    targetPrice: event.targetPrice,
    stopPrice: event.stopPrice,
    at: event.at,
    provider: event.provider,
    status: 'unread',
    resolution: null,
    readAt: null,
    createdAt: Date.now(),
    note,
    direction: event.tradeId !== null ? event.direction : undefined,
    ...(meta.dedupeKey !== undefined ? { dedupeKey: meta.dedupeKey } : {}),
    ...(meta.configKey !== undefined ? { configKey: meta.configKey } : {}),
    ...(meta.ruleUpdatedAt !== undefined ? { ruleUpdatedAt: meta.ruleUpdatedAt } : {}),
  }
}

function validTradeGeometry(trade: Trade): boolean {
  if (trade.stopPrice !== null) {
    if (
      trade.direction === 'long'
        ? trade.stopPrice >= trade.entryPrice
        : trade.stopPrice <= trade.entryPrice
    ) {
      return false
    }
  }
  if (trade.targetPrice !== null) {
    if (
      trade.direction === 'long'
        ? trade.targetPrice <= trade.entryPrice
        : trade.targetPrice >= trade.entryPrice
    ) {
      return false
    }
  }
  return true
}

function isTradeContextMatch(event: BackgroundEvent, trade: Trade | undefined): trade is Trade {
  if (!trade || trade.isSample === true || trade.status !== 'open') return false
  if (!validTradeGeometry(trade)) return false
  if (trade.symbol !== event.symbol) return false
  if (event.binanceSymbol !== undefined && event.binanceSymbol !== trade.binanceSymbol) return false
  if (event.coingeckoId !== undefined && event.coingeckoId !== trade.coingeckoId) return false
  if (event.provider === 'binance' ? !trade.binanceSymbol : !trade.coingeckoId) return false
  if (trade.direction !== event.direction) return false
  if (trade.targetPrice !== event.targetPrice) return false
  if (trade.stopPrice !== event.stopPrice) return false
  return true
}

function isTradeHit(event: BackgroundEvent, trade: Trade | undefined): trade is Trade {
  if (!isTradeContextMatch(event, trade)) return false
  if (event.level === null) return false
  return event.kind === 'target'
    ? event.level === trade.targetPrice
    : event.kind === 'stop'
      ? event.level === trade.stopPrice
      : false
}

function positiveFinite(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value > 0
}

function ruleGeometryValid(rule: PriceAlert): boolean {
  if (rule.kind === 'percent') {
    if (
      rule.priceMode !== null ||
      rule.level !== null ||
      rule.rangeLow !== null ||
      rule.rangeHigh !== null ||
      !positiveFinite(rule.percent) ||
      rule.percentDirection === null ||
      !positiveFinite(rule.referencePrice)
    ) {
      return false
    }
    return !(
      (rule.percentDirection === 'down' || rule.percentDirection === 'both') &&
      rule.percent >= 100
    )
  }
  if (rule.percent !== null || rule.percentDirection !== null) return false
  if (rule.priceMode === 'range') {
    return (
      rule.level === null &&
      positiveFinite(rule.rangeLow) &&
      positiveFinite(rule.rangeHigh) &&
      rule.rangeLow < rule.rangeHigh
    )
  }
  if (rule.priceMode === 'above' || rule.priceMode === 'below' || rule.priceMode === 'crossing') {
    return rule.rangeLow === null && rule.rangeHigh === null && positiveFinite(rule.level)
  }
  return false
}

function ruleConditionActive(rule: PriceAlert, price: number): boolean {
  if (rule.kind === 'percent') {
    if (rule.referencePrice === null || rule.percent === null || rule.percentDirection === null) {
      return false
    }
    const change = ((price - rule.referencePrice) / rule.referencePrice) * 100
    if (rule.percentDirection === 'up') return change >= rule.percent
    if (rule.percentDirection === 'down') return change <= -rule.percent
    return Math.abs(change) >= rule.percent
  }
  if (rule.priceMode === 'range') {
    if (rule.rangeLow === null || rule.rangeHigh === null) return false
    return price < rule.rangeLow || price > rule.rangeHigh
  }
  if (rule.level === null) return false
  if (rule.priceMode === 'above') return price >= rule.level
  if (rule.priceMode === 'below') return price <= rule.level
  if (rule.priceMode === 'crossing') {
    if (rule.lastPrice === null) return false
    return (
      (rule.lastPrice < rule.level && price >= rule.level) ||
      (rule.lastPrice > rule.level && price <= rule.level)
    )
  }
  return false
}

function ruleMatchesEvent(rule: PriceAlert, event: BackgroundEvent): boolean {
  if (
    event.ruleState?.ruleUpdatedAt !== undefined &&
    event.ruleState.ruleUpdatedAt !== null &&
    event.ruleState.ruleUpdatedAt !== rule.updatedAt
  ) {
    return false
  }
  if (!ruleGeometryValid(rule)) return false
  if (event.binanceSymbol !== undefined && event.binanceSymbol !== rule.binanceSymbol) return false
  if (event.coingeckoId !== undefined && event.coingeckoId !== rule.coingeckoId) return false
  if (event.kind === 'stale') return ruleConditionActive(rule, event.price)
  if (event.kind === 'level') {
    if (rule.kind !== 'price') return false
    if (rule.priceMode === 'range') {
      if (event.level !== null) return false
      return ruleConditionActive(rule, event.price)
    }
    if (rule.level === null || event.level !== rule.level) return false
    if (
      (rule.priceMode === 'above' || rule.priceMode === 'below') &&
      event.ruleState === undefined
    ) {
      return true
    }
    return ruleConditionActive(rule, event.price)
  }
  if (event.kind === 'percent') {
    return rule.kind === 'percent' && event.level === null && ruleConditionActive(rule, event.price)
  }
  return false
}

interface AlertKeySource {
  kind: AlertEventKind
  tradeId: string | null
  ruleId: string | null
  level: number | null
  targetPrice: number | null
  stopPrice: number | null
  price: number
}

function fallbackDedupeKey(source: AlertKeySource): string | null {
  const owner = source.tradeId ?? source.ruleId ?? ''
  if (source.kind === 'level' || source.kind === 'percent') return null
  if (source.kind === 'gap') {
    return `gap|${owner}|${source.targetPrice ?? ''}|${source.stopPrice ?? ''}`
  }
  if (source.kind === 'stale') return `stale|${owner}|${source.price}`
  return `${source.kind}|${owner}|${source.level ?? ''}`
}

function addEventKeys(keys: Set<string>, event: AlertEvent): void {
  if (event.dedupeKey) keys.add(event.dedupeKey)
  const fallback = fallbackDedupeKey(event)
  if (fallback !== null) keys.add(fallback)
}

function isTradeAlertKind(kind: AlertEventKind): kind is TradeAlertKind {
  return (
    kind === 'target' ||
    kind === 'stop' ||
    kind === 'gap' ||
    kind === 'stale' ||
    kind === 'conflict'
  )
}

function isRuleAlertKind(kind: AlertEventKind): kind is RuleAlertKind {
  return kind === 'level' || kind === 'percent' || kind === 'stale'
}

function tradeEventDedupe(event: BackgroundEvent): {
  key: string
  configKey: string
} {
  const kind: TradeAlertKind = isTradeAlertKind(event.kind) ? event.kind : 'conflict'
  const source = {
    id: event.tradeId ?? '',
    direction: event.direction,
    targetPrice: event.targetPrice,
    stopPrice: event.stopPrice,
  }
  const level = kind === 'target' || kind === 'stop' ? event.level : null
  return {
    key: tradeDedupeKey(source, kind, level, event.price),
    configKey: tradeConfigKey(source),
  }
}

function ruleEventDedupe(
  rule: PriceAlert | undefined,
  event: BackgroundEvent,
): { key: string; configKey: string | null } {
  if (rule && isRuleAlertKind(event.kind)) {
    const level = event.kind === 'stale' ? null : ruleEventLevel(rule)
    return {
      key: ruleDedupeKey(rule, event.kind, level),
      configKey: ruleConfigKey(rule),
    }
  }
  const owner = event.ruleId ?? ''
  return {
    key: `rule:${owner}:${event.kind}:${event.level ?? ''}`,
    configKey: rule ? ruleConfigKey(rule) : null,
  }
}

function ruleStateMatchesCurrent(rule: PriceAlert, event: BackgroundEvent): boolean {
  const state = event.ruleState
  if (!state) return false
  if (
    state.ruleUpdatedAt !== undefined &&
    state.ruleUpdatedAt !== null &&
    state.ruleUpdatedAt !== rule.updatedAt
  ) {
    return false
  }
  return (
    state.armed === rule.armed &&
    state.enabled === rule.enabled &&
    state.lastPrice === rule.lastPrice &&
    state.lastFiredAt === rule.lastFiredAt &&
    state.referencePrice === rule.referencePrice
  )
}

function hasDuplicateRuleClaim(
  rule: PriceAlert | undefined,
  event: BackgroundEvent,
  dedupeKey: string,
  claims: readonly AlertDedupeRow[],
): boolean {
  if (!rule || !isRuleAlertKind(event.kind)) return false
  const configKey = ruleConfigKey(rule)
  const state = event.ruleState
  for (const row of claims) {
    if (!row.key.startsWith('rule:')) continue
    if (row.ownerId !== rule.id || row.kind !== event.kind) continue
    if (row.configKey !== configKey) continue
    if (row.key === dedupeKey) return true
    if (ruleStateMatchesCurrent(rule, event)) return true
    if (rule.repeat === 'once') {
      if (!rule.enabled && state?.enabled === false) return true
      continue
    }
    if (rule.repeat === 'cooldown') {
      const eventTime = state?.lastFiredAt ?? event.at
      const window = rule.cooldownMinutes * 60_000
      if (rule.lastFiredAt !== null) {
        if (Math.abs(eventTime - rule.lastFiredAt) < window) return true
      } else if (Math.abs(eventTime - row.updatedAt) < window) {
        return true
      }
    }
  }
  return false
}

function isClaimedOrHistoric(
  dedupeKey: string,
  fallback: string | null,
  kind: AlertEventKind,
  claimKeys: ReadonlySet<string>,
  unresolved: ReadonlySet<string>,
  dismissedReviews: ReadonlySet<string>,
): boolean {
  if (claimKeys.has(dedupeKey) || unresolved.has(dedupeKey)) return true
  if (fallback !== null && (claimKeys.has(fallback) || unresolved.has(fallback))) return true
  if (kind !== 'gap' && kind !== 'stale') return false
  return dismissedReviews.has(dedupeKey) || (fallback !== null && dismissedReviews.has(fallback))
}

export async function importBackgroundEvents(
  events: readonly BackgroundEvent[],
  now: number,
  note: BackgroundNote,
  generation?: number,
): Promise<BackgroundImportSummary> {
  return db.transaction(
    'rw',
    [db.trades, db.priceAlerts, db.alertEvents, db.alertDedupe, db.settings],
    async () => {
      if (generation !== undefined && (await getDataGeneration()) !== generation) {
        return { imported: 0, closed: 0, reviews: 0 }
      }
      let imported = 0
      let closed = 0
      let reviews = 0
      const recordedClaimKeys: string[] = []
      const claimRows = await db.alertDedupe.toArray()
      const claimKeys = new Set(claimRows.map((row) => row.key))
      const unresolved = new Set<string>()
      const dismissedReviews = new Set<string>()
      for (const event of await listAlertEvents(HISTORY_LIMIT)) {
        if (event.status === 'unread' || event.status === 'read') {
          addEventKeys(unresolved, event)
        } else if (
          event.status === 'dismissed' &&
          (event.kind === 'gap' || event.kind === 'stale')
        ) {
          addEventKeys(dismissedReviews, event)
        }
      }

      async function recordClaim(
        key: string,
        kind: AlertEventKind,
        ownerId: string | null,
        configKey: string | null,
      ): Promise<boolean> {
        if (claimKeys.has(key)) return false
        const existing = await db.alertDedupe.get(key)
        if (existing) {
          claimKeys.add(key)
          claimRows.push(existing)
          return false
        }
        const row = alertDedupeRowSchema.parse({
          key,
          kind,
          ownerId,
          createdAt: now,
          updatedAt: now,
          configKey,
        })
        await db.alertDedupe.add(row)
        claimKeys.add(key)
        claimRows.push(row)
        recordedClaimKeys.push(key)
        return true
      }

      async function recordConflict(
        event: BackgroundEvent,
        ruleNote: string | null,
        dedupeKey: string,
        ownerId: string | null,
        configKey: string | null,
      ) {
        const inserted = await importAlertEvent(
          toAlertEvent(
            event,
            boundedEventId(`conflict:${event.id}`),
            'conflict',
            event.note ?? ruleNote,
            { dedupeKey, configKey },
          ),
        )
        if (!inserted) return
        reviews += 1
        await recordClaim(dedupeKey, 'conflict', ownerId, configKey)
      }

      for (const candidate of events) {
        const parsed = backgroundEventSchema.safeParse(candidate)
        if (!parsed.success) continue
        const event = parsed.data
        const eventId = boundedEventId(event.id)

        if (await getAlertEvent(eventId)) continue

        if (event.kind === 'target' || event.kind === 'stop' || event.tradeId !== null) {
          const level = event.level
          const trade = event.tradeId === null ? undefined : await getTrade(event.tradeId)
          if (trade?.isSample === true) continue
          const dedupe = tradeEventDedupe(event)
          const fallback = fallbackDedupeKey(event)
          if (
            isClaimedOrHistoric(
              dedupe.key,
              fallback,
              event.kind,
              claimKeys,
              unresolved,
              dismissedReviews,
            )
          ) {
            continue
          }
          const fresh = now - event.at < QUEUED_EVENT_MAX_AGE_MS
          const isHit = event.kind === 'target' || event.kind === 'stop'
          const validKind = isHit || event.kind === 'gap' || event.kind === 'stale'

          if (
            !fresh ||
            !validKind ||
            !isTradeContextMatch(event, trade) ||
            (isHit ? !isTradeHit(event, trade) : level !== null)
          ) {
            await recordConflict(
              event,
              null,
              dedupe.key,
              trade?.id ?? event.tradeId ?? null,
              dedupe.configKey,
            )
            continue
          }

          const configKey = tradeConfigKey(trade)
          const tradeKind = event.kind as TradeAlertKind
          const hitKind = tradeKind === 'target' || tradeKind === 'stop'
          const dedupeKey = hitKind
            ? tradeDedupeKey(trade, tradeKind, level)
            : tradeDedupeKey(trade, tradeKind, null, event.price)
          const inserted = await importAlertEvent(
            toAlertEvent(event, eventId, tradeKind, event.note ?? null, {
              dedupeKey,
              configKey,
            }),
          )
          if (!inserted) continue
          await recordClaim(dedupeKey, tradeKind, trade.id, configKey)
          imported += 1

          if (!hitKind || level === null) continue
          if (!trade.autoClose) continue

          const applied = await applyAutoClose(trade.id, {
            level,
            at: event.at,
            direction: trade.direction,
            targetPrice: trade.targetPrice,
            stopPrice: trade.stopPrice,
            note: note({
              symbol: trade.symbol,
              level,
              reason: tradeKind,
              at: event.at,
              price: event.price,
            }),
          })
          if (applied) closed += 1
          continue
        }

        const fresh = now - event.at < QUEUED_EVENT_MAX_AGE_MS
        const rule = event.ruleId === null ? undefined : await getAlert(event.ruleId)
        const dedupe = ruleEventDedupe(rule, event)
        const fallback = fallbackDedupeKey(event)
        if (
          isClaimedOrHistoric(
            dedupe.key,
            fallback,
            event.kind,
            claimKeys,
            unresolved,
            dismissedReviews,
          ) ||
          hasDuplicateRuleClaim(rule, event, dedupe.key, claimRows)
        ) {
          continue
        }
        if (
          !fresh ||
          !rule ||
          !ruleMatchesEvent(rule, event) ||
          (event.kind !== 'level' && event.kind !== 'percent' && event.kind !== 'stale')
        ) {
          await recordConflict(
            event,
            rule?.note ?? null,
            dedupe.key,
            rule?.id ?? event.ruleId ?? null,
            dedupe.configKey,
          )
          continue
        }
        const ruleKind: RuleAlertKind = event.kind
        const level = ruleKind === 'stale' ? null : ruleEventLevel(rule)
        const configKey = ruleConfigKey(rule)
        const dedupeKey = ruleDedupeKey(rule, ruleKind, level)
        const inserted = await importAlertEvent(
          toAlertEvent(event, eventId, event.kind, event.note ?? rule.note, {
            dedupeKey,
            configKey,
            ruleUpdatedAt: rule.updatedAt,
          }),
        )
        if (!inserted) continue
        await recordClaim(dedupeKey, event.kind, rule.id, configKey)
        imported += 1
        if (event.ruleState !== undefined && event.ruleState.ruleUpdatedAt === rule.updatedAt) {
          await updateAlertState(rule.id, {
            armed: event.ruleState.armed,
            lastPrice: event.ruleState.lastPrice,
            lastFiredAt: event.ruleState.lastFiredAt,
            referencePrice: event.ruleState.referencePrice,
            enabled: event.ruleState.enabled,
          }).catch(() => undefined)
        }
      }

      await pruneAlertDedupe(now, recordedClaimKeys)
      await pruneAlertEvents(HISTORY_LIMIT)
      return { imported, closed, reviews }
    },
  )
}
