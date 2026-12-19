package com.clytrade.app

import android.content.Context
import android.util.Log
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ProcessLifecycleOwner
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import java.util.concurrent.TimeUnit

class MarketWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val snapshot = MarketSnapshotStore.read(applicationContext) ?: return Result.success()
        if (!snapshot.backgroundMonitoring) return Result.success()
        if (shouldSkipForForeground(ProcessLifecycleOwner.get().lifecycle.currentState)) {
            return Result.success()
        }

        val refs = marketRefs(snapshot)
        if (refs.isEmpty()) return finish(Result.success(), ok = true)

        val now = System.currentTimeMillis()
        val usageFile = MarketQuota.path(applicationContext)
        val usage = MarketQuota.read(usageFile, now)
        val keyed = !snapshot.coingeckoKey.isNullOrBlank()
        val allowCoinGecko = MarketQuota.shouldFetchCoinGecko(snapshot, usage, now, keyed)
        val outcome =
            try {
                MarketApi().fetchPrices(snapshot, refs, now, allowCoinGecko)
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                Log.w(TAG, "background fetch failed", error)
                return finish(Result.retry(), ok = false, error = "fetch-failed")
            }

        if (outcome.coingeckoRequests > 0) {
            MarketQuota.increment(applicationContext, now, outcome.coingeckoRequests.toLong())
        }

        if (isStopped) throw CancellationException("worker stopped")
        currentCoroutineContext().ensureActive()
        if (shouldSkipForForeground(ProcessLifecycleOwner.get().lifecycle.currentState)) {
            return Result.success()
        }

        if (outcome.prices.isEmpty()) {
            return if (outcome.transientFailure) {
                finish(Result.retry(), ok = false, error = "no-prices")
            } else {
                finish(Result.success(), ok = true)
            }
        }

        val ruleFile = MarketRuleStateStore.path(applicationContext)
        val tradeFile = MarketTradeStateStore.path(applicationContext)
        MarketRuleStateStore.resetIfStale(ruleFile, snapshot)
        MarketTradeStateStore.resetIfStale(tradeFile, snapshot)
        val cache = RuleStateCache()
        val tradeKeys = MarketTradeStateStore.read(tradeFile, snapshot)
        val loadedTradeKeys = tradeKeys.toSet()
        var run: SnapshotRun? = null
        var queueWriteFailed = false
        var ruleStateChanged = false
        var foregroundSkip = false

        MarketQueue.withLock {
            if (shouldSkipForForeground(ProcessLifecycleOwner.get().lifecycle.currentState)) {
                foregroundSkip = true
                return@withLock
            }
            val existing = MarketQueue.read(applicationContext)
            ruleStateChanged =
                MarketRuleStateStore.seed(applicationContext, snapshot, cache, existing)
            val result = runSnapshot(snapshot, outcome.prices, existing, now, cache, tradeKeys)
            if (result.queued.isNotEmpty() &&
                !MarketQueue.writeUnlocked(applicationContext, result.queueJson)
            ) {
                queueWriteFailed = true
            } else {
                run = result
            }
        }

        if (foregroundSkip) return Result.success()
        if (queueWriteFailed) {
            Log.w(TAG, "failed to write background events")
            return finish(Result.retry(), ok = false, error = "queue-write-failed")
        }
        val result = run ?: return finish(Result.retry(), ok = false, error = "queue-write-failed")

        val foregroundAfterLock =
            shouldSkipForForeground(ProcessLifecycleOwner.get().lifecycle.currentState)
        if (result.queued.isNotEmpty() && !foregroundAfterLock) {
            if (!MarketNotifications.show(applicationContext, snapshot, result.queued)) {
                Log.i(TAG, "background notification not shown")
            }
        }

        if (tradeKeys != loadedTradeKeys) {
            val savedAt = System.currentTimeMillis()
            if (!MarketTradeStateStore.write(tradeFile, snapshot, tradeKeys, savedAt)) {
                Log.w(TAG, "failed to write background trade state")
                return finish(Result.retry(), ok = false, error = "trade-state-write-failed")
            }
        }

        if (result.ruleUpdates.isNotEmpty() || ruleStateChanged) {
            val savedAt = System.currentTimeMillis()
            if (!MarketRuleStateStore.write(ruleFile, snapshot, cache, savedAt)) {
                Log.w(TAG, "failed to write background rule state")
                return finish(Result.retry(), ok = false, error = "rule-state-write-failed")
            }
        }

        return finish(Result.success(), ok = true)
    }

    private fun finish(
        result: Result,
        ok: Boolean,
        error: String? = null,
    ): Result {
        MarketRunStatus.record(applicationContext, ok = ok, error = error)
        return result
    }

    companion object {
        const val WORK_NAME = "clytrade-market-poll"
        const val INTERVAL_MINUTES = 15L
        private const val TAG = "MarketWorker"

        internal fun shouldSkipForForeground(state: Lifecycle.State): Boolean =
            state.isAtLeast(Lifecycle.State.STARTED)

        fun setMonitoring(
            context: Context,
            enabled: Boolean,
        ): Boolean =
            try {
                val workManager = WorkManager.getInstance(context)
                if (!enabled) {
                    workManager.cancelUniqueWork(WORK_NAME)
                    true
                } else {
                    val request =
                        PeriodicWorkRequestBuilder<MarketWorker>(INTERVAL_MINUTES, TimeUnit.MINUTES)
                            .setConstraints(
                                Constraints
                                    .Builder()
                                    .setRequiredNetworkType(NetworkType.CONNECTED)
                                    .build(),
                            )
                            .build()
                    workManager.enqueueUniquePeriodicWork(
                        WORK_NAME,
                        ExistingPeriodicWorkPolicy.UPDATE,
                        request,
                    )
                    true
                }
            } catch (_: Exception) {
                false
            }
    }
}
