package com.clytrade.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class MarketTradeStateTest {
    @get:Rule
    val temporaryFolder = TemporaryFolder()

    @Test
    fun keys_round_trip_for_the_same_generation() {
        val file = File(temporaryFolder.root, MarketTradeStateStore.STATE_FILE)
        val snapshot = Snapshot(generation = 4)
        val keys = setOf("t1|long|100|90|target|100", "t2|short|10|20|stop|20")
        assertTrue(MarketTradeStateStore.write(file, snapshot, keys, 1_000))
        assertEquals(keys, MarketTradeStateStore.read(file, snapshot))
    }

    @Test
    fun generation_mismatch_ignores_and_resets_state() {
        val file = File(temporaryFolder.root, MarketTradeStateStore.STATE_FILE)
        val snapshot = Snapshot(generation = 4)
        assertTrue(MarketTradeStateStore.write(file, snapshot, setOf("t1|long|100|90|target|100"), 1_000))

        val nextSnapshot = snapshot.copy(generation = 5)
        assertTrue(MarketTradeStateStore.read(file, nextSnapshot).isEmpty())
        MarketTradeStateStore.resetIfStale(file, nextSnapshot)
        assertFalse(file.exists())
    }

    @Test
    fun missing_and_corrupt_files_read_as_empty() {
        val missing = File(temporaryFolder.root, "missing.json")
        assertTrue(MarketTradeStateStore.read(missing, Snapshot()).isEmpty())

        val corrupt = File(temporaryFolder.root, "corrupt.json")
        corrupt.writeText("not json")
        assertTrue(MarketTradeStateStore.read(corrupt, Snapshot()).isEmpty())
    }
}
