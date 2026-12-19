package com.clytrade.app

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class MarketRunStatusTest {
    @get:Rule
    val temporaryFolder = TemporaryFolder()

    @Test
    fun run_status_round_trips_and_resets() {
        val file = File(temporaryFolder.root, MarketRunStatus.STATUS_FILE)
        assertNull(MarketRunStatus.read(file))

        assertTrue(
            MarketRunStatus.write(
                file,
                BackgroundRunStatus(lastRunAt = 2_000L, lastRunOk = false, lastError = "fetch-failed"),
            ),
        )
        val loaded = MarketRunStatus.read(file)!!
        assertEquals(2_000L, loaded.lastRunAt)
        assertEquals(false, loaded.lastRunOk)
        assertEquals("fetch-failed", loaded.lastError)

        assertTrue(MarketRunStatus.write(file, BackgroundRunStatus(3_000L, true, null)))
        val ok = MarketRunStatus.read(file)!!
        assertEquals(3_000L, ok.lastRunAt)
        assertEquals(true, ok.lastRunOk)
        assertNull(ok.lastError)

        MarketRunStatus.reset(file)
        assertFalse(file.exists())
    }

    @Test
    fun corrupt_or_invalid_run_status_is_ignored_field_by_field() {
        val file = File(temporaryFolder.root, "background-status.json")
        file.writeText("not json")
        assertNull(MarketRunStatus.read(file))

        file.writeText("""{"lastRunAt":"soon","lastRunOk":"yes","lastError":42}""")
        val loaded = MarketRunStatus.read(file)!!
        assertNull(loaded.lastRunAt)
        assertNull(loaded.lastRunOk)
        assertNull(loaded.lastError)
    }

    @Test
    fun merged_status_exposes_quota_and_last_run_fields() {
        val quota = """{"month":"2026-01","coingeckoRequests":3,"limit":10000}"""
        val withRun =
            JSONObject(
                MarketRunStatus.mergeStatus(
                    quota,
                    BackgroundRunStatus(1_700_000_000_000L, true, null),
                ),
            )
        assertEquals("2026-01", withRun.getString("month"))
        assertEquals(3L, withRun.getLong("coingeckoRequests"))
        assertEquals(1_700_000_000_000L, withRun.getLong("lastRunAt"))
        assertEquals(true, withRun.getBoolean("lastRunOk"))
        assertTrue(withRun.isNull("lastError"))

        val withoutRun = JSONObject(MarketRunStatus.mergeStatus(quota, null))
        assertTrue(withoutRun.isNull("lastRunAt"))
        assertTrue(withoutRun.isNull("lastRunOk"))
        assertTrue(withoutRun.isNull("lastError"))
    }
}
