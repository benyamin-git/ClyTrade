package com.clytrade.app

import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.concurrent.Callable
import java.util.concurrent.Executors

class MarketQueueTest {
    @get:Rule
    val temporaryFolder = TemporaryFolder()

    @Test
    fun queue_file_ack_removes_only_matching_ids_and_keeps_new_events() {
        val file = File(temporaryFolder.root, MarketQueue.EVENTS_FILE)
        MarketQueue.append(
            file,
            listOf(
                QueueEvent(id = "e1", kind = "level", ruleId = "r1", level = 100.0, at = 1_000),
                QueueEvent(id = "e2", kind = "level", ruleId = "r2", level = 110.0, at = 1_000),
            ),
            emptyList(),
        )
        MarketQueue.ack(file, """["e1"]""")
        assertEquals(listOf("e2"), MarketQueue.parseEvents(MarketQueue.read(file)).map { it.id })
        MarketQueue.ack(file, """["unknown"]""")
        assertEquals(listOf("e2"), MarketQueue.parseEvents(MarketQueue.read(file)).map { it.id })
    }

    @Test
    fun append_is_locked_and_preserves_concurrent_events() {
        val file = File(temporaryFolder.root, "concurrent-events.json")
        val executor = Executors.newFixedThreadPool(4)
        try {
            val tasks =
                (0 until 20).map { index ->
                    Callable {
                        MarketQueue.append(
                            file,
                            listOf(
                                QueueEvent(
                                    id = "e$index",
                                    kind = "level",
                                    ruleId = "r$index",
                                    level = 100.0,
                                    at = 1_000,
                                ),
                            ),
                            emptyList(),
                        )
                    }
                }
            executor.invokeAll(tasks).forEach { it.get() }
            val stored = MarketQueue.parseEvents(MarketQueue.read(file))
            assertEquals(20, stored.size)
            assertEquals(20, stored.map { it.id }.toSet().size)
        } finally {
            executor.shutdownNow()
        }
    }

    @Test
    fun queue_dedupes_a_rule_inside_its_cooldown() {
        val rules = listOf(Rule(id = "r1", repeatMode = "cooldown", cooldownMinutes = 60))
        val first = QueueEvent(kind = "level", ruleId = "r1", level = 100.0, at = 1_000)
        val second = first.copy(at = 1_000 + 30 * 60_000)
        val third = first.copy(at = 1_000 + 61 * 60_000)

        val firstAppend = MarketQueue.appendEvents("[]", listOf(first), rules)
        assertEquals(1, firstAppend.retained.size)
        val secondAppend = MarketQueue.appendEvents(firstAppend.json, listOf(second), rules)
        assertTrue(secondAppend.retained.isEmpty())
        assertEquals(1, MarketQueue.parseEvents(secondAppend.json).size)
        val thirdAppend = MarketQueue.appendEvents(secondAppend.json, listOf(third), rules)
        assertEquals(1, thirdAppend.retained.size)
    }

    @Test
    fun queue_keeps_a_trade_event_while_it_remains_queued() {
        val first =
            QueueEvent(
                id = "bg:1000:target:trade:t1:100",
                kind = "target",
                tradeId = "t1",
                level = 100.0,
                at = 1_000,
            )
        val later = first.copy(id = "bg:301001:target:trade:t1:100", at = 1_000 + 5 * 60_000 + 1_000)
        val (json, _) = MarketQueue.appendEvents("[]", listOf(first), emptyList())
        val second = MarketQueue.appendEvents(json, listOf(later), emptyList())
        assertTrue(second.retained.isEmpty())
    }

    @Test
    fun queue_allows_a_cross_back_rule_to_fire_again_while_the_old_event_is_queued() {
        val rule = Rule(id = "r1", repeatMode = "cross-back", cooldownMinutes = 60)
        val first =
            QueueEvent(
                id = "bg:1000:level:rule:r1:100",
                kind = "level",
                ruleId = "r1",
                level = 100.0,
                at = 1_000,
            )
        val second = first.copy(id = "bg:2000:level:rule:r1:100", at = 2_000)
        val firstAppend = MarketQueue.appendEvents("[]", listOf(first), listOf(rule))
        val secondAppend = MarketQueue.appendEvents(firstAppend.json, listOf(second), listOf(rule))
        assertEquals(1, secondAppend.retained.size)
    }

    @Test
    fun queue_keeps_valid_entries_when_one_entry_is_malformed() {
        val valid =
            QueueEvent(
                id = "valid",
                kind = "level",
                ruleId = "r1",
                level = 100.0,
                at = 1_000,
            )
        val rows = JSONArray().put(valid.toJson()).put("not-an-event")
        val result = MarketQueue.appendEvents(rows.toString(), emptyList(), emptyList())
        val stored = MarketQueue.parseEvents(result.json)
        assertEquals(1, stored.size)
        assertEquals("valid", stored[0].id)
    }

    @Test
    fun queue_keeps_different_levels_and_kinds_at_the_same_time() {
        val rule = Rule(id = "r1", repeatMode = "cooldown", cooldownMinutes = 60)
        val level =
            QueueEvent(
                kind = "level",
                ruleId = "r1",
                level = 100.0,
                at = 1_000,
            )
        val duplicate = level.copy(at = 1_500)
        val stale = level.copy(kind = "stale", level = null)
        val other = level.copy(level = 110.0)
        val result =
            MarketQueue.appendEvents(
                "[]",
                listOf(level, duplicate, stale, other),
                listOf(rule),
            )
        assertEquals(3, result.retained.size)
    }

    @Test
    fun queue_is_capped_at_two_hundred_and_drops_the_oldest() {
        val existing =
            (0 until 199).map { index ->
                QueueEvent(
                    kind = "level",
                    ruleId = "r$index",
                    level = index.toDouble() + 1.0,
                    at = 1_000,
                )
            }
        val existingJson = JSONArray(existing.map { it.toJson() }).toString()
        val fresh =
            (0 until 3).map { index ->
                QueueEvent(
                    kind = "level",
                    ruleId = "n$index",
                    level = index.toDouble() + 1.0,
                    at = 2_000,
                )
            }

        val result = MarketQueue.appendEvents(existingJson, fresh, emptyList())
        val stored = MarketQueue.parseEvents(result.json)
        assertEquals(QUEUE_CAP, stored.size)
        assertEquals(3, result.retained.size)
        assertEquals("r2", stored.first().ruleId)
        assertEquals("n2", stored.last().ruleId)
    }

    @Test
    fun queue_ignores_a_corrupt_existing_payload() {
        val event =
            QueueEvent(
                kind = "level",
                ruleId = "r1",
                level = 100.0,
                at = 1_000,
            )
        val result = MarketQueue.appendEvents("not json", listOf(event), emptyList())
        assertEquals(1, result.retained.size)
        assertEquals(1, MarketQueue.parseEvents(result.json).size)
    }

    @Test
    fun queue_round_trips_the_rule_state_wire_shape() {
        val event =
            QueueEvent(
                id = "bg:2000:percent:rule:r1:none",
                kind = "percent",
                ruleId = "r1",
                symbol = "BTC",
                price = 105.0,
                level = null,
                at = 2_000,
                provider = "binance",
                direction = "long",
                ruleState =
                    RuleState(
                        armed = false,
                        lastPrice = 105.0,
                        lastFiredAt = 2_000,
                        referencePrice = 105.0,
                        enabled = false,
                        ruleUpdatedAt = 1_000L,
                    ),
            )
        val parsed = MarketQueue.parseEvents(JSONArray().put(event.toJson()).toString())
        assertEquals(1, parsed.size)
        assertEquals(event, parsed[0])

        val json = event.toJson()
        assertTrue(json.has("level"))
        assertEquals(true, json.isNull("level"))
        assertTrue(json.has("ruleState"))
        assertEquals(false, json.getJSONObject("ruleState").getBoolean("enabled"))
        assertEquals(true, json.getJSONObject("ruleState").isNull("referencePrice").not())
        assertEquals(1_000L, json.getJSONObject("ruleState").getLong("ruleUpdatedAt"))
    }

    @Test
    fun queue_round_trips_mapping_identity() {
        val event =
            QueueEvent(
                id = "bg:2000:target:trade:t1:100",
                kind = "target",
                tradeId = "t1",
                symbol = "BTC",
                price = 105.0,
                level = 100.0,
                at = 2_000,
                provider = "binance",
                direction = "long",
                binanceSymbol = "BTCUSDT",
                coingeckoId = null,
            )
        val parsed = MarketQueue.parseEvents(JSONArray().put(event.toJson()).toString())
        assertEquals(1, parsed.size)
        assertEquals(event, parsed[0])
        assertEquals("BTCUSDT", parsed[0].binanceSymbol)
        assertEquals(null, parsed[0].coingeckoId)
        assertTrue(event.toJson().has("binanceSymbol"))
    }

    @Test
    fun queue_drops_events_with_invalid_rule_state() {
        val raw =
            JSONArray()
                .put(
                    QueueEvent(
                        id = "valid",
                        kind = "level",
                        ruleId = "r1",
                        level = 100.0,
                        at = 1_000,
                    ).toJson(),
                )
                .put(
                    org.json.JSONObject()
                        .put("id", "invalid")
                        .put("kind", "level")
                        .put("ruleId", "r1")
                        .put("level", 100.0)
                        .put("at", 1_000)
                        .put("ruleState", "not-an-object"),
                )
        val parsed = MarketQueue.parseEvents(raw.toString())
        assertEquals(1, parsed.size)
        assertEquals("valid", parsed[0].id)
    }

    @Test
    fun queue_does_not_dedupe_unknown_rules() {
        val first = QueueEvent(kind = "level", ruleId = "missing", level = 100.0, at = 1_000)
        val second = first.copy(at = 2_000)
        val result = MarketQueue.appendEvents("[]", listOf(first, second), emptyList())
        assertEquals(2, result.retained.size)
    }

    @Test
    fun queue_keeps_events_without_a_rule_or_trade() {
        val event = QueueEvent(kind = "conflict", symbol = "BTC", price = 100.0, at = 1_000)
        val result = MarketQueue.appendEvents("[]", listOf(event, event.copy(at = 2_000)), emptyList())
        assertEquals(2, result.retained.size)
    }

    @Test
    fun queue_event_defaults_match_the_native_contract() {
        val event = QueueEvent.fromJson(org.json.JSONObject())
        assertEquals("", event.id)
        assertEquals("", event.kind)
        assertEquals("long", event.direction)
        assertNull(event.ruleState)
    }
}
