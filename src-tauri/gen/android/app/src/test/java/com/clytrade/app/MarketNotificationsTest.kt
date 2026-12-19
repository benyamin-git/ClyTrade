package com.clytrade.app

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class MarketNotificationsTest {
    private fun event(
        symbol: String,
        level: Double? = 100.0,
        price: Double = 100.0,
    ): QueueEvent = QueueEvent(symbol = symbol, level = level, price = price)

    private fun template(
        title: String = "ClyTrade alerts",
        body: String = "Background hit",
        more: String = "+{{count}} more",
    ): NotificationTemplate =
        NotificationTemplate(
            title = title,
            body = body,
            more = more,
        )

    private fun v2Template(): NotificationTemplate =
        NotificationTemplate(
            title = "ClyTrade alerts",
            fallbackTitle = "Fallback title",
            body = "Background hit",
            item = "{{symbol}} · {{kind}} · {{level}}",
            itemNote = "{{item}} · {{note}}",
            more = "+{{count}} more",
            kinds = mapOf("target" to "Target hit"),
        )

    @Test
    fun v2_template_formats_kind_note_and_fallback_title() {
        val events =
            listOf(
                QueueEvent(
                    symbol = "BTC",
                    kind = "target",
                    level = 70_000.0,
                    price = 70_000.0,
                    note = "Watch breakout",
                ),
            )
        assertEquals(
            "Background hit\nBTC · Target hit · 70000 · Watch breakout",
            MarketNotifications.buildBody(v2Template(), events),
        )
        val spec =
            MarketNotifications.notificationSpec(
                v2Template().copy(title = "   "),
                events,
                "ClyTrade",
            )
        assertEquals("Fallback title", spec.title)
    }

    @Test
    fun foreground_payload_uses_same_id_channel_and_validates_route() {
        val spec =
            MarketNotifications.alertPayloadSpec(
                """{"title":"ClyTrade alerts","body":"BTC · Target hit · 70000","route":"/alerts/overview"}""",
                "ClyTrade",
            )!!
        assertEquals(MarketNotifications.NOTIFICATION_ID, spec.id)
        assertEquals(MarketNotifications.CHANNEL_ID, spec.channelId)
        assertEquals("ClyTrade alerts", spec.title)
        assertNull(
            MarketNotifications.alertPayloadSpec(
                """{"title":"x","body":"y","route":"/settings"}""",
                "ClyTrade",
            ),
        )
        assertNull(MarketNotifications.alertPayloadSpec("not json", "ClyTrade"))
    }

    @Test
    fun pins_the_notification_contract_constants() {
        assertEquals("clytrade_alerts", MarketNotifications.CHANNEL_ID)
        assertEquals(1, MarketNotifications.NOTIFICATION_ID)
        assertEquals("open_alerts", MarketNotifications.EXTRA_OPEN_ALERTS)
        assertEquals("/alerts/overview", MarketNotifications.ALERTS_ROUTE)
        assertEquals("clytrade:notification-route", MarketNotifications.ROUTE_EVENT)
        assertEquals(5, MarketNotifications.MAX_ITEMS)
        assertEquals("clytrade_alerts", MarketNotifications.GROUP_KEY)
        assertEquals(R.drawable.ic_stat_clytrade, MarketNotifications.SMALL_ICON)
        assertEquals(
            Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP,
            MarketNotifications.ALERT_INTENT_FLAGS,
        )
        assertEquals(
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            MarketNotifications.PENDING_INTENT_FLAGS,
        )
    }

    @Test
    fun channel_spec_pins_the_channel_contract() {
        val spec = MarketNotifications.channelSpec("ClyTrade")

        assertEquals("clytrade_alerts", spec.id)
        assertEquals("ClyTrade", spec.name)
        assertEquals(NotificationManager.IMPORTANCE_DEFAULT, spec.importance)
        assertEquals("ClyTrade alerts", spec.description)
    }

    @Test
    fun foreground_payload_uses_the_stable_channel_spec() {
        val channel = MarketNotifications.channelSpec("ClyTrade")
        val payload =
            MarketNotifications.alertPayloadSpec(
                """{"title":"Custom title","body":"Body","route":"/alerts/overview"}""",
                "ClyTrade",
            )!!

        assertEquals(channel.id, payload.channelId)
        assertEquals("Custom title", payload.title)
    }

    @Test
    fun foreground_payload_falls_back_to_the_app_name_when_title_is_blank() {
        val payload =
            MarketNotifications.alertPayloadSpec(
                """{"title":"   ","body":"Body","route":"/alerts/overview"}""",
                "ClyTrade",
            )!!

        assertEquals("ClyTrade", payload.title)
        assertEquals(MarketNotifications.CHANNEL_ID, payload.channelId)
    }

    @Test
    fun route_event_script_quotes_the_allowlisted_route() {
        assertEquals(
            """window.dispatchEvent(new CustomEvent("clytrade:notification-route",{detail:"/alerts/overview"}))""",
            MarketNotifications.routeEventScript("/alerts/overview"),
        )
        assertTrue(
            MarketNotifications.routeEventScript("/alerts\";alert(1)//")
                .contains("detail:\"/alerts\\\";alert(1)//\""),
        )
    }

    @Test
    fun alert_intent_spec_pins_the_tap_contract() {
        val spec = MarketNotifications.alertIntentSpec()

        assertEquals("com.clytrade.app.MainActivity", spec.target.name)
        assertEquals("open_alerts", spec.extraKey)
        assertTrue(spec.extraValue)
        assertEquals(
            Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP,
            spec.flags,
        )
        assertEquals(
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            spec.pendingFlags,
        )
    }

    @Test
    fun notification_spec_pins_id_icon_title_body_count_and_intent() {
        val events = (0 until 7).map { event("S$it", 100.0 + it) }

        val spec = MarketNotifications.notificationSpec(template(), events, "ClyTrade")

        assertEquals(1, spec.id)
        assertEquals("clytrade_alerts", spec.channelId)
        assertEquals(R.drawable.ic_stat_clytrade, spec.smallIcon)
        assertEquals("ClyTrade alerts", spec.title)
        assertEquals(
            "Background hit\nS0 · 100\nS1 · 101\nS2 · 102\nS3 · 103\nS4 · 104\n+2 more",
            spec.body,
        )
        assertEquals(7, spec.number)
        assertTrue(spec.autoCancel)
        assertEquals("com.clytrade.app.MainActivity", spec.intent.target.name)
    }

    @Test
    fun notification_spec_falls_back_to_the_app_name() {
        val spec = MarketNotifications.notificationSpec(template(title = ""), listOf(event("BTC")), "ClyTrade")

        assertEquals("ClyTrade", spec.title)
    }

    @Test
    fun notification_failure_is_caught_and_reported() {
        var reported: Exception? = null

        val shown =
            MarketNotifications.attemptNotification(
                onError = { reported = it },
            ) {
                throw IllegalStateException("boom")
            }

        assertFalse(shown)
        assertEquals("boom", reported?.message)
    }

    @Test
    fun notification_success_returns_true() {
        var reported: Exception? = null

        val shown =
            MarketNotifications.attemptNotification(
                onError = { reported = it },
            ) {}

        assertTrue(shown)
        assertNull(reported)
    }

    @Test
    fun groups_five_items_and_counts_the_rest() {
        val events = (0 until 7).map { event("S$it", 100.0 + it) }

        assertEquals(
            "Background hit\nS0 · 100\nS1 · 101\nS2 · 102\nS3 · 103\nS4 · 104\n+2 more",
            MarketNotifications.buildBody(template(), events),
        )
    }

    @Test
    fun does_not_add_a_more_line_for_five_or_fewer_events() {
        val events = (0 until 5).map { event("S$it", 100.0 + it) }

        assertEquals(
            "Background hit\nS0 · 100\nS1 · 101\nS2 · 102\nS3 · 103\nS4 · 104",
            MarketNotifications.buildBody(template(), events),
        )
    }

    @Test
    fun uses_the_localized_more_template() {
        val events = (0 until 7).map { event("S$it", 100.0 + it) }

        assertEquals(
            "Background hit\nS0 · 100\nS1 · 101\nS2 · 102\nS3 · 103\nS4 · 104\n+2 مورد دیگر",
            MarketNotifications.buildBody(template(more = "+{{count}} مورد دیگر"), events),
        )
    }

    @Test
    fun falls_back_to_english_more_when_the_template_is_missing() {
        val events = (0 until 6).map { event("S$it", 100.0 + it) }

        assertEquals(
            "Background hit\nS0 · 100\nS1 · 101\nS2 · 102\nS3 · 103\nS4 · 104\n+1 more",
            MarketNotifications.buildBody(template(more = ""), events),
        )
    }

    @Test
    fun omits_the_body_prefix_when_the_body_is_blank() {
        val events = listOf(event("BTC", 120.0))

        assertEquals(
            "BTC · 120",
            MarketNotifications.buildBody(template(body = ""), events),
        )
    }

    @Test
    fun falls_back_to_the_event_price_when_the_level_is_missing() {
        val events = listOf(event("BTC", level = null, price = 250.0))

        assertEquals(
            "Background hit\nBTC · 250",
            MarketNotifications.buildBody(template(), events),
        )
    }

    @Test
    fun keeps_latin_digits_and_removes_trailing_zeroes() {
        assertEquals("100", MarketNotifications.formatPrice(100.0))
        assertEquals("101.5", MarketNotifications.formatPrice(101.5))
        assertEquals("0.0000001", MarketNotifications.formatPrice(0.0000001))
    }

    @Test
    fun denied_permission_blocks_posting() {
        assertFalse(MarketNotifications.shouldPost(permissionGranted = false, notificationsEnabled = true))
        assertFalse(MarketNotifications.shouldPost(permissionGranted = true, notificationsEnabled = false))
        assertTrue(MarketNotifications.shouldPost(permissionGranted = true, notificationsEnabled = true))
    }

    @Test
    fun skips_notification_without_events_or_permission() {
        val events = listOf(event("BTC", 120.0))

        assertFalse(MarketNotifications.shouldNotify(emptyList(), allowed = true))
        assertFalse(MarketNotifications.shouldNotify(events, allowed = false))
        assertTrue(MarketNotifications.shouldNotify(events, allowed = true))
    }
}
