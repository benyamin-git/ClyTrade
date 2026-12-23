import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Plus } from 'lucide-react'
import type { AlertEvent, PriceAlert } from '@/data/models/price'
import type { Trade } from '@/data/models/trade'
import {
  clearAlertEvents,
  closeTradeAtReviewLevel,
  deleteAlert,
  deleteAlertEvent,
  dismissAlertEvent,
  getAlertEvent,
  listAlertEvents,
  listAlerts,
  markAllAlertEventsRead,
  resolveAlertEvent,
  updateAlert,
} from '@/data/repositories/alerts.repo'
import { getPriceCache } from '@/data/repositories/prices.repo'
import { listTrades, updateTrade } from '@/data/repositories/trades.repo'
import { TradeFormSheet } from '@/features/journal/components/TradeFormSheet'
import { useI18n } from '@/i18n/I18nContext'
import { formatDateTime } from '@/lib/dates'
import { isWatchableTrade } from '@/market/tradeEligibility'
import { priceKeyFor, STALE_MS, type MarketRef } from '@/market/types'
import { usePrices } from '@/market/usePrices'
import { Button } from '@/ui/components/Button'
import { Sheet } from '@/ui/components/Sheet'
import { ViewportPage } from '@/ui/layout/ViewportPage'
import { AlertActivity } from '../components/AlertActivity'
import { AlertNotificationsCard } from '../components/AlertNotificationsCard'
import { AlertRuleFormSheet } from '../components/AlertRuleFormSheet'
import { AlertRuleList } from '../components/AlertRuleList'
import { AlertStatusLine } from '../components/AlertStatusLine'
import { AlertStatusStrip } from '../components/AlertStatusStrip'
import { BackgroundMonitoringCard } from '../components/BackgroundMonitoringCard'
import { SymbolMappingNotice } from '../components/SymbolMappingNotice'
import { isReviewEvent } from '../logic/alertActivity'
import { statusError } from '../logic/status'
import { useCooldownActive } from '../logic/useCooldownActive'

function mergeRef(byKey: Map<string, MarketRef>, ref: MarketRef): void {
  const existing = byKey.get(ref.key)
  if (!existing) {
    byKey.set(ref.key, ref)
    return
  }
  byKey.set(ref.key, {
    ...existing,
    binanceSymbol: existing.binanceSymbol ?? ref.binanceSymbol,
    coingeckoId: existing.coingeckoId ?? ref.coingeckoId,
  })
}

function eventPriceKeys(
  event: AlertEvent,
  rules: readonly PriceAlert[],
  trades: readonly Trade[],
  refs: readonly MarketRef[],
): string[] {
  const keys = new Set<string>()
  if (event.tradeId !== null) {
    const trade = trades.find((entry) => entry.id === event.tradeId)
    if (trade) keys.add(priceKeyFor(trade))
  }
  if (event.ruleId !== null) {
    const rule = rules.find((entry) => entry.id === event.ruleId)
    if (rule) keys.add(priceKeyFor(rule))
  }
  if (keys.size === 0) {
    const symbol = event.symbol.trim().toUpperCase()
    for (const ref of refs) {
      if (ref.symbol.trim().toUpperCase() === symbol) keys.add(ref.key)
    }
  }
  return [...keys]
}

async function hasFreshPrice(keys: readonly string[]): Promise<boolean> {
  for (const key of keys) {
    const entry = await getPriceCache(key)
    if (entry !== undefined && Date.now() - entry.fetchedAt < STALE_MS) return true
  }
  return false
}

function LoadingState() {
  const { t } = useI18n()
  return (
    <p role="status" className="px-4 py-6 text-sm text-on-surface-variant">
      {t('common.loading')}
    </p>
  )
}

export function AlertsPage() {
  const { t } = useI18n()
  const alerts = useLiveQuery(() => listAlerts(), [], undefined)
  const trades = useLiveQuery(() => listTrades(), [], undefined)
  const events = useLiveQuery(() => listAlertEvents(500), [], undefined)
  const [statusOpen, setStatusOpen] = useState(false)
  const [ruleForm, setRuleForm] = useState<{
    alert: PriceAlert | null
    reviewEventId?: string
  } | null>(null)
  const [tradeForm, setTradeForm] = useState<{ trade: Trade; reviewEventId?: string } | null>(null)
  const [deleting, setDeleting] = useState<PriceAlert | null>(null)
  const [deletingTradeAlert, setDeletingTradeAlert] = useState<Trade | null>(null)
  const [clearingHistory, setClearingHistory] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)
  const [reviewNotice, setReviewNotice] = useState<{
    tone: 'status' | 'alert'
    text: string
  } | null>(null)
  const [refreshingReviewId, setRefreshingReviewId] = useState<string | null>(null)
  const [closingReviewId, setClosingReviewId] = useState<string | null>(null)
  const closingReviewRef = useRef<string | null>(null)
  const [deletingEvent, setDeletingEvent] = useState<AlertEvent | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [ruleDeleteBusy, setRuleDeleteBusy] = useState(false)
  const [ruleDeleteError, setRuleDeleteError] = useState<string | null>(null)
  const [tradeDeleteBusy, setTradeDeleteBusy] = useState(false)
  const [tradeDeleteError, setTradeDeleteError] = useState<string | null>(null)
  const [clearBusy, setClearBusy] = useState(false)
  const [clearError, setClearError] = useState<string | null>(null)
  const [eventDeleteBusy, setEventDeleteBusy] = useState(false)
  const [eventDeleteError, setEventDeleteError] = useState<string | null>(null)

  const refs = useMemo<MarketRef[]>(() => {
    const byKey = new Map<string, MarketRef>()
    for (const rule of alerts ?? []) {
      if (!rule.enabled) continue
      if (rule.binanceSymbol === null && rule.coingeckoId === null) continue
      mergeRef(byKey, {
        key: priceKeyFor(rule),
        symbol: rule.symbol,
        binanceSymbol: rule.binanceSymbol,
        coingeckoId: rule.coingeckoId,
      })
    }
    for (const trade of trades ?? []) {
      if (!isWatchableTrade(trade)) continue
      mergeRef(byKey, {
        key: priceKeyFor(trade),
        symbol: trade.symbol,
        binanceSymbol: trade.binanceSymbol,
        coingeckoId: trade.coingeckoId,
      })
    }
    return [...byKey.values()]
  }, [alerts, trades])

  const { prices, status, refresh } = usePrices(refs, 'alerts')
  const statusRef = useRef(status)
  useEffect(() => {
    statusRef.current = status
  }, [status])
  const cooldownActive = useCooldownActive(status.nextAllowedAt)
  const refreshDisabled = refreshing || cooldownActive
  const reviewEvents = useMemo(() => (events ?? []).filter(isReviewEvent), [events])
  const unreadCount = (events ?? []).filter((event) => event.status === 'unread').length
  const statusLabel = t('alerts.sections.status')
  const rulesLabel = t('alerts.sections.rules')
  const activityLabel = t('alerts.sections.activity')

  async function runRefresh(): Promise<boolean> {
    setRefreshing(true)
    try {
      await refresh()
      return true
    } catch {
      return false
    } finally {
      setRefreshing(false)
    }
  }

  async function handleRefreshReview(event: AlertEvent) {
    setReviewError(null)
    setReviewNotice(null)
    setRefreshingReviewId(event.id)
    try {
      if (!(await runRefresh())) {
        setReviewNotice({ tone: 'alert', text: t('alerts.review.refreshFailed') })
        return
      }
      const keys = eventPriceKeys(event, alerts ?? [], trades ?? [], refs)
      const fresh = await hasFreshPrice(keys).catch(() => false)
      if (fresh) {
        await resolveAlertEvent(event.id, 'refresh')
        setReviewNotice({ tone: 'status', text: t('alerts.review.refreshSuccess') })
        return
      }
      await new Promise((resolve) => setTimeout(resolve, 0))
      const latest = statusRef.current
      const latestError = statusError(latest)
      if (latestError === 'manual-cooldown') {
        setReviewNotice({ tone: 'alert', text: t('alerts.status.errors.manualCooldown') })
      } else if (latestError !== null) {
        setReviewNotice({ tone: 'alert', text: t('alerts.review.refreshFailed') })
      } else if (latest.nextAllowedAt !== null && latest.nextAllowedAt > Date.now()) {
        setReviewNotice({
          tone: 'status',
          text: t('alerts.review.cooldown', { time: formatDateTime(latest.nextAllowedAt) }),
        })
      } else {
        setReviewNotice({ tone: 'alert', text: t('alerts.review.stillStale') })
      }
    } catch {
      setReviewNotice({ tone: 'alert', text: t('alerts.review.refreshFailed') })
    } finally {
      setRefreshingReviewId(null)
    }
  }

  async function handleToggle(rule: PriceAlert) {
    setActionError(null)
    try {
      await updateAlert(rule.id, { enabled: !rule.enabled })
    } catch {
      setActionError(t('alerts.rules.toggleFailed'))
    }
  }

  async function handleCloseAt(event: AlertEvent, level: 'target' | 'stop') {
    const tradeId = event.tradeId
    const price = level === 'target' ? event.targetPrice : event.stopPrice
    if (tradeId === null || price === null) return
    if (closingReviewRef.current !== null) return
    closingReviewRef.current = event.id
    setClosingReviewId(event.id)
    setActionError(null)
    try {
      const result = await closeTradeAtReviewLevel(event, level)
      if (result === 'changed') {
        const latest = await getAlertEvent(event.id)
        if (latest && latest.status !== 'resolved' && latest.status !== 'dismissed') {
          await dismissAlertEvent(event.id)
        }
        setReviewError(t('alerts.review.tradeChanged'))
        return
      }
      setReviewError(null)
    } catch {
      setActionError(t('alerts.review.actionFailed'))
    } finally {
      closingReviewRef.current = null
      setClosingReviewId(null)
    }
  }

  function handleEditReview(event: AlertEvent) {
    if (event.tradeId !== null) {
      const trade = trades?.find((entry) => entry.id === event.tradeId)
      if (trade) setTradeForm({ trade, reviewEventId: event.id })
      return
    }
    if (event.ruleId !== null) {
      const rule = alerts?.find((entry) => entry.id === event.ruleId)
      if (rule) setRuleForm({ alert: rule, reviewEventId: event.id })
    }
  }

  async function handleDismiss(event: AlertEvent) {
    setReviewError(null)
    setActionError(null)
    try {
      await dismissAlertEvent(event.id)
    } catch {
      setActionError(t('alerts.review.actionFailed'))
    }
  }

  async function resolveEditedReview(reviewEventId: string | undefined) {
    if (reviewEventId === undefined) return
    setActionError(null)
    try {
      await resolveAlertEvent(reviewEventId, 'edit')
    } catch {
      setActionError(t('alerts.review.actionFailed'))
    }
  }

  async function handleMarkAllRead() {
    setActionError(null)
    try {
      await markAllAlertEventsRead()
    } catch {
      setActionError(t('alerts.history.markReadFailed'))
    }
  }

  function handleDeleteEvent(event: AlertEvent) {
    setEventDeleteError(null)
    setDeletingEvent(event)
  }

  function closeDeleteEvent() {
    if (eventDeleteBusy) return
    setDeletingEvent(null)
    setEventDeleteError(null)
  }

  async function confirmDeleteEvent() {
    const event = deletingEvent
    if (!event || eventDeleteBusy) return
    setEventDeleteBusy(true)
    setEventDeleteError(null)
    try {
      await deleteAlertEvent(event.id)
      setDeletingEvent(null)
      setReviewError(null)
    } catch {
      setEventDeleteError(t('alerts.history.deleteFailed'))
    } finally {
      setEventDeleteBusy(false)
    }
  }

  function openClearHistory() {
    setClearError(null)
    setClearingHistory(true)
  }

  function closeClearHistory() {
    if (clearBusy) return
    setClearingHistory(false)
    setClearError(null)
  }

  async function handleClearHistory() {
    if (clearBusy) return
    setClearBusy(true)
    setClearError(null)
    try {
      await clearAlertEvents()
      setClearingHistory(false)
    } catch {
      setClearError(t('alerts.history.clearFailed'))
    } finally {
      setClearBusy(false)
    }
  }

  function openRuleDelete(rule: PriceAlert | null) {
    if (!rule) return
    setRuleDeleteError(null)
    setDeleting(rule)
  }

  function closeRuleDelete() {
    if (ruleDeleteBusy) return
    setDeleting(null)
    setRuleDeleteError(null)
  }

  async function confirmDeleteRule() {
    const rule = deleting
    if (!rule || ruleDeleteBusy) return
    setRuleDeleteBusy(true)
    setRuleDeleteError(null)
    try {
      await deleteAlert(rule.id)
      setDeleting(null)
    } catch {
      setRuleDeleteError(t('alerts.rules.deleteFailed'))
    } finally {
      setRuleDeleteBusy(false)
    }
  }

  function openTradeDelete(trade: Trade) {
    setTradeDeleteError(null)
    setDeletingTradeAlert(trade)
  }

  function closeTradeDelete() {
    if (tradeDeleteBusy) return
    setDeletingTradeAlert(null)
    setTradeDeleteError(null)
  }

  async function confirmDeleteTradeAlert() {
    const trade = deletingTradeAlert
    if (!trade || tradeDeleteBusy) return
    setTradeDeleteBusy(true)
    setTradeDeleteError(null)
    try {
      await updateTrade(trade.id, { targetPrice: null, stopPrice: null })
      setDeletingTradeAlert(null)
    } catch {
      setTradeDeleteError(t('alerts.rules.tradeDeleteFailed'))
    } finally {
      setTradeDeleteBusy(false)
    }
  }

  return (
    <ViewportPage className="mx-auto w-full max-w-[1120px] gap-6 overflow-y-auto">
      <AlertStatusLine
        status={status}
        onOpen={() => setStatusOpen(true)}
        onRefresh={() => void runRefresh()}
        refreshDisabled={refreshDisabled}
        refreshing={refreshing}
        hasActiveChecks={refs.length > 0}
      />

      {actionError ? (
        <p role="alert" className="text-xs text-error">
          {actionError}
        </p>
      ) : null}

      <SymbolMappingNotice />

      {reviewEvents.length > 0 ? (
        <section className="glass-panel flex shrink-0 flex-col items-start gap-2 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
          <div>
            <p className="type-label text-primary">{t('alerts.sections.review')}</p>
            <p className="tabular text-2xl font-semibold text-primary">{reviewEvents.length}</p>
          </div>
          <p className="min-w-0 flex-1 text-sm text-on-surface-variant">
            {t('alerts.review.heroHint')}
          </p>
        </section>
      ) : null}

      <section aria-label={rulesLabel} data-testid="alerts-rules" className="flex flex-col gap-3">
        <header className="flex flex-wrap items-center gap-3">
          <h2 className="type-label min-w-0 truncate text-on-surface-variant">{rulesLabel}</h2>
          <Button
            size="sm"
            icon={<Plus />}
            className="ms-auto"
            onClick={() => setRuleForm({ alert: null })}
          >
            {t('alerts.form.add')}
          </Button>
        </header>
        {alerts === undefined || trades === undefined ? (
          <LoadingState />
        ) : (
          <AlertRuleList
            rules={alerts}
            trades={trades}
            prices={prices}
            onEdit={(rule) => setRuleForm({ alert: rule })}
            onDelete={(rule) => openRuleDelete(rule)}
            onDeleteTrade={openTradeDelete}
            onToggle={(rule) => void handleToggle(rule)}
            onEditTrade={(trade) => setTradeForm({ trade })}
          />
        )}
      </section>

      <section
        aria-label={activityLabel}
        data-testid="alerts-activity"
        className="flex flex-col gap-3"
      >
        <header className="flex flex-wrap items-center gap-3">
          <h2 className="type-label min-w-0 truncate text-on-surface-variant">{activityLabel}</h2>
          <div className="ms-auto flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outlined"
              onClick={() => void handleMarkAllRead()}
              disabled={unreadCount === 0}
            >
              {t('alerts.history.markAllRead')}
            </Button>
            <Button
              size="sm"
              variant="text"
              onClick={openClearHistory}
              disabled={(events ?? []).length === 0}
            >
              {t('alerts.history.clear')}
            </Button>
          </div>
        </header>
        {reviewError ? (
          <p role="alert" className="text-xs text-error">
            {reviewError}
          </p>
        ) : null}
        {reviewNotice ? (
          <p
            role={reviewNotice.tone === 'alert' ? 'alert' : 'status'}
            className={
              reviewNotice.tone === 'alert'
                ? 'text-xs text-error'
                : 'text-xs text-on-surface-variant'
            }
          >
            {reviewNotice.text}
          </p>
        ) : null}
        {events === undefined ? (
          <LoadingState />
        ) : (
          <AlertActivity
            events={events}
            trades={trades ?? []}
            refreshDisabled={refreshDisabled}
            refreshingEventId={refreshingReviewId}
            closingEventId={closingReviewId}
            onCloseAt={(event, level) => void handleCloseAt(event, level)}
            onEdit={handleEditReview}
            onDismiss={(event) => void handleDismiss(event)}
            onRefresh={(event) => void handleRefreshReview(event)}
            onDelete={handleDeleteEvent}
          />
        )}
      </section>

      <Sheet open={statusOpen} onClose={() => setStatusOpen(false)} title={statusLabel}>
        <div className="flex flex-col gap-5">
          <AlertStatusStrip status={status} hasActiveChecks={refs.length > 0} />
          <AlertNotificationsCard />
          <BackgroundMonitoringCard />
        </div>
      </Sheet>

      {ruleForm ? (
        <AlertRuleFormSheet
          alert={ruleForm.alert}
          onClose={() => setRuleForm(null)}
          onSaved={() => void resolveEditedReview(ruleForm.reviewEventId)}
          onDelete={(alert) => {
            setRuleForm(null)
            openRuleDelete(alert)
          }}
        />
      ) : null}

      {tradeForm ? (
        <TradeFormSheet
          trade={tradeForm.trade}
          onClose={() => setTradeForm(null)}
          onSaved={() => void resolveEditedReview(tradeForm.reviewEventId)}
        />
      ) : null}

      <Sheet
        open={deleting !== null}
        onClose={closeRuleDelete}
        title={t('alerts.rules.deleteTitle')}
        footer={
          <>
            <Button variant="text" onClick={closeRuleDelete} disabled={ruleDeleteBusy}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => void confirmDeleteRule()}
              disabled={ruleDeleteBusy}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {t('alerts.rules.deleteConfirm', { symbol: deleting?.symbol ?? '' })}
          </p>
          {ruleDeleteError ? (
            <p role="alert" className="text-sm text-error">
              {ruleDeleteError}
            </p>
          ) : null}
        </div>
      </Sheet>

      <Sheet
        open={deletingTradeAlert !== null}
        onClose={closeTradeDelete}
        title={t('alerts.rules.tradeDeleteTitle')}
        footer={
          <>
            <Button variant="text" onClick={closeTradeDelete} disabled={tradeDeleteBusy}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => void confirmDeleteTradeAlert()}
              disabled={tradeDeleteBusy}
            >
              {t('alerts.rules.tradeDeleteAction')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {t('alerts.rules.tradeDeleteConfirm', {
              symbol: deletingTradeAlert?.symbol ?? '',
            })}
          </p>
          {tradeDeleteError ? (
            <p role="alert" className="text-sm text-error">
              {tradeDeleteError}
            </p>
          ) : null}
        </div>
      </Sheet>

      <Sheet
        open={clearingHistory}
        onClose={closeClearHistory}
        title={t('alerts.history.clearTitle')}
        footer={
          <>
            <Button variant="text" onClick={closeClearHistory} disabled={clearBusy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" onClick={() => void handleClearHistory()} disabled={clearBusy}>
              {t('alerts.history.clear')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {t('alerts.history.clearConfirm', { count: events?.length ?? 0 })}
          </p>
          {clearError ? (
            <p role="alert" className="text-sm text-error">
              {clearError}
            </p>
          ) : null}
        </div>
      </Sheet>

      <Sheet
        open={deletingEvent !== null}
        onClose={closeDeleteEvent}
        title={t('alerts.history.deleteTitle')}
        footer={
          <>
            <Button variant="text" onClick={closeDeleteEvent} disabled={eventDeleteBusy}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => void confirmDeleteEvent()}
              disabled={eventDeleteBusy}
            >
              {t('common.delete')}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            {t('alerts.history.deleteConfirm', {
              symbol: deletingEvent?.symbol ?? '',
              kind: deletingEvent ? t(`alerts.kinds.${deletingEvent.kind}`) : '',
            })}
          </p>
          {eventDeleteError ? (
            <p role="alert" className="text-sm text-error">
              {eventDeleteError}
            </p>
          ) : null}
        </div>
      </Sheet>
    </ViewportPage>
  )
}
