package com.clytrade.app

import android.content.Context
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

data class BackgroundUsage(
    val month: String = "",
    val nativeCoingeckoRequests: Long = 0L,
)

data class BackgroundStatus(
    val month: String,
    val coingeckoRequests: Long,
    val limit: Long,
)

object MarketQuota {
    const val USAGE_FILE = "background-usage.json"
    const val MONTHLY_LIMIT = 10_000L
    private const val VERSION = 1

    fun path(context: Context): File = File(context.filesDir, USAGE_FILE)

    fun monthKey(now: Long): String =
        SimpleDateFormat("yyyy-MM", Locale.US)
            .apply { timeZone = TimeZone.getTimeZone("UTC") }
            .format(Date(now))

    fun read(file: File, now: Long): BackgroundUsage {
        val month = monthKey(now)
        if (!file.exists()) return BackgroundUsage(month, 0L)
        val root =
            try {
                JSONObject(file.readText())
            } catch (_: IOException) {
                return BackgroundUsage(month, 0L)
            } catch (_: JSONException) {
                return BackgroundUsage(month, 0L)
            }
        val storedMonth =
            try {
                root.stringField("month")
            } catch (_: JSONException) {
                return BackgroundUsage(month, 0L)
            }
        val count =
            try {
                root.longValue("nativeCoingeckoRequests", 0L)
            } catch (_: JSONException) {
                return BackgroundUsage(month, 0L)
            }
        if (storedMonth != month || count < 0L) return BackgroundUsage(month, 0L)
        return BackgroundUsage(month, count)
    }

    fun read(context: Context, now: Long = System.currentTimeMillis()): BackgroundUsage =
        read(path(context), now)

    fun write(file: File, usage: BackgroundUsage): Boolean {
        val root =
            JSONObject().apply {
                put("version", VERSION)
                put("month", usage.month)
                put("nativeCoingeckoRequests", usage.nativeCoingeckoRequests.coerceAtLeast(0L))
            }
        return writeAtomicFile(file, root.toString())
    }

    fun increment(file: File, now: Long, count: Long = 1L): BackgroundUsage {
        val current = read(file, now)
        val next =
            current.copy(
                nativeCoingeckoRequests =
                    current.nativeCoingeckoRequests + count.coerceAtLeast(0L),
            )
        write(file, next)
        return next
    }

    fun increment(context: Context, now: Long, count: Long = 1L): BackgroundUsage =
        increment(path(context), now, count)

    fun status(file: File, now: Long): BackgroundStatus {
        val usage = read(file, now)
        return BackgroundStatus(
            month = usage.month,
            coingeckoRequests = usage.nativeCoingeckoRequests,
            limit = MONTHLY_LIMIT,
        )
    }

    fun statusJson(file: File, now: Long = System.currentTimeMillis()): String {
        val status = status(file, now)
        return JSONObject()
            .put("month", status.month)
            .put("coingeckoRequests", status.coingeckoRequests)
            .put("limit", status.limit)
            .toString()
    }

    fun statusJson(context: Context): String = statusJson(path(context))

    fun combinedUsage(snapshot: Snapshot, usage: BackgroundUsage, now: Long): Long {
        val month = monthKey(now)
        val web =
            if (snapshot.quota.month == month) {
                snapshot.quota.webCoingeckoRequests.coerceAtLeast(0L)
            } else {
                0L
            }
        val native =
            if (usage.month == month) usage.nativeCoingeckoRequests.coerceAtLeast(0L) else 0L
        return web + native
    }

    fun shouldFetchCoinGecko(
        snapshot: Snapshot,
        usage: BackgroundUsage,
        now: Long,
        keyed: Boolean,
        plannedRequests: Long = 1L,
    ): Boolean {
        if (!keyed) return true
        val limit = if (snapshot.quota.limit > 0L) snapshot.quota.limit else MONTHLY_LIMIT
        return combinedUsage(snapshot, usage, now) + plannedRequests.coerceAtLeast(1L) <= limit
    }

    fun reset(context: Context) {
        path(context).delete()
    }

    fun reset(file: File) {
        if (file.exists()) file.delete()
    }
}
