package com.clytrade.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class MarketQuotaTest {
    @get:Rule
    val temporaryFolder = TemporaryFolder()

    private val january = 1_735_689_600_000L
    private val february = 1_738_368_000_000L

    @Test
    fun usage_accumulates_and_rolls_over_by_utc_month() {
        val file = File(temporaryFolder.root, MarketQuota.USAGE_FILE)
        assertEquals("2025-01", MarketQuota.monthKey(january))
        assertEquals("2025-02", MarketQuota.monthKey(february))

        val first = MarketQuota.increment(file, january, 3)
        assertEquals(3L, first.nativeCoingeckoRequests)
        assertEquals(3L, MarketQuota.read(file, january).nativeCoingeckoRequests)

        val next = MarketQuota.increment(file, february, 1)
        assertEquals("2025-02", next.month)
        assertEquals(1L, next.nativeCoingeckoRequests)
        assertEquals(0L, MarketQuota.read(file, january).nativeCoingeckoRequests)
        val status = org.json.JSONObject(MarketQuota.statusJson(file, february))
        assertEquals("2025-02", status.getString("month"))
        assertEquals(1L, status.getLong("coingeckoRequests"))
        assertEquals(10_000L, status.getLong("limit"))
    }

    @Test
    fun missing_or_corrupt_usage_reads_as_zero() {
        val missing = File(temporaryFolder.root, "missing.json")
        assertEquals(0L, MarketQuota.read(missing, january).nativeCoingeckoRequests)

        val corrupt = File(temporaryFolder.root, "corrupt.json")
        corrupt.writeText("not json")
        assertEquals(0L, MarketQuota.read(corrupt, january).nativeCoingeckoRequests)

        corrupt.writeText("""{"month":"2025-01","nativeCoingeckoRequests":4}""")
        assertEquals(4L, MarketQuota.read(corrupt, january).nativeCoingeckoRequests)
    }

    @Test
    fun keyed_quota_uses_combined_web_and_native_counts() {
        val snapshot =
            Snapshot(
                quota = Quota(month = "2025-01", webCoingeckoRequests = 999, limit = 10_000),
            )
        val usage = BackgroundUsage(month = "2025-01", nativeCoingeckoRequests = 9_000)
        assertTrue(MarketQuota.shouldFetchCoinGecko(snapshot, usage, january, keyed = true))
        assertEquals(9_999L, MarketQuota.combinedUsage(snapshot, usage, january))

        val over = snapshot.copy(
            quota = snapshot.quota.copy(webCoingeckoRequests = 1_000),
        )
        assertFalse(MarketQuota.shouldFetchCoinGecko(over, usage, january, keyed = true))
        assertTrue(MarketQuota.shouldFetchCoinGecko(over, usage, january, keyed = false))

        val staleMonth = snapshot.copy(
            quota = snapshot.quota.copy(
                month = "2024-12",
                webCoingeckoRequests = 9_999,
            ),
        )
        val freshNative = BackgroundUsage(month = "2025-01", nativeCoingeckoRequests = 0)
        assertTrue(
            MarketQuota.shouldFetchCoinGecko(staleMonth, freshNative, january, keyed = true),
        )
    }
}
