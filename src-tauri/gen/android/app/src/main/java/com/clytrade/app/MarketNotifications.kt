package com.clytrade.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import org.json.JSONException
import org.json.JSONObject
import java.math.BigDecimal

internal data class ChannelSpec(
    val id: String,
    val name: String,
    val importance: Int,
    val description: String,
)

internal data class AlertIntentSpec(
    val target: Class<*>,
    val extraKey: String,
    val extraValue: Boolean,
    val flags: Int,
    val pendingFlags: Int,
)

internal data class NotificationSpec(
    val id: Int,
    val channelId: String,
    val smallIcon: Int,
    val title: String,
    val body: String,
    val number: Int,
    val autoCancel: Boolean,
    val intent: AlertIntentSpec,
)

object MarketNotifications {
    const val CHANNEL_ID = "clytrade_alerts"
    const val GROUP_KEY = "clytrade_alerts"
    const val NOTIFICATION_ID = 1
    const val EXTRA_OPEN_ALERTS = "open_alerts"
    const val ALERTS_ROUTE = "/alerts/overview"
    const val ROUTE_EVENT = "clytrade:notification-route"
    const val MAX_ITEMS = 5
    private const val TAG = "MarketNotifications"

    internal val SMALL_ICON = R.drawable.ic_stat_clytrade
    internal val ALERT_INTENT_FLAGS =
        Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    internal val PENDING_INTENT_FLAGS =
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE

    fun showAlert(context: Context, payloadJson: String): Boolean {
        if (!canPost(context)) return false
        val appName = context.getString(R.string.app_name)
        val spec = alertPayloadSpec(payloadJson, appName) ?: return false
        val manager = context.getSystemService(NotificationManager::class.java) ?: return false
        return attemptNotification(
            onError = { error -> Log.w(TAG, "foreground notification failed", error) },
        ) {
            ensureChannel(manager, channelSpec(appName))
            val notification =
                NotificationCompat.Builder(context, CHANNEL_ID)
                    .setSmallIcon(spec.smallIcon)
                    .setContentTitle(spec.title)
                    .setContentText(spec.body.lineSequence().firstOrNull().orEmpty())
                    .setStyle(NotificationCompat.BigTextStyle().bigText(spec.body))
                    .setContentIntent(alertsIntent(context, spec.intent))
                    .setAutoCancel(true)
                    .setNumber(spec.number)
                    .setGroup(GROUP_KEY)
                    .build()
            manager.notify(spec.id, notification)
        }
    }

    fun show(
        context: Context,
        snapshot: Snapshot,
        events: List<QueueEvent>,
    ): Boolean {
        if (!shouldNotify(events, canPost(context))) return false
        val manager = context.getSystemService(NotificationManager::class.java) ?: return false
        val template = snapshot.notification
        val appName = context.getString(R.string.app_name)
        val channel = channelSpec(appName)
        val spec = notificationSpec(template, events, appName)
        return attemptNotification(
            onError = { error -> Log.w(TAG, "background notification failed", error) },
        ) {
            ensureChannel(manager, channel)
            val notification =
                NotificationCompat.Builder(context, spec.channelId)
                    .setSmallIcon(spec.smallIcon)
                    .setContentTitle(spec.title)
                    .setContentText(spec.body.lineSequence().firstOrNull().orEmpty())
                    .setStyle(NotificationCompat.BigTextStyle().bigText(spec.body))
                    .setContentIntent(alertsIntent(context, spec.intent))
                    .setAutoCancel(spec.autoCancel)
                    .setNumber(spec.number)
                    .setGroup(GROUP_KEY)
                    .build()
            manager.notify(spec.id, notification)
        }
    }

    private fun ensureChannel(manager: NotificationManager, channel: ChannelSpec) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            manager.createNotificationChannel(
                NotificationChannel(channel.id, channel.name, channel.importance).apply {
                    description = channel.description
                },
            )
        }
    }

    internal fun channelSpec(appName: String): ChannelSpec =
        ChannelSpec(
            id = CHANNEL_ID,
            name = appName,
            importance = NotificationManager.IMPORTANCE_DEFAULT,
            description = "$appName alerts",
        )

    internal fun alertIntentSpec(): AlertIntentSpec =
        AlertIntentSpec(
            target = MainActivity::class.java,
            extraKey = EXTRA_OPEN_ALERTS,
            extraValue = true,
            flags = ALERT_INTENT_FLAGS,
            pendingFlags = PENDING_INTENT_FLAGS,
        )

    internal fun alertPayloadSpec(payloadJson: String, appName: String): NotificationSpec? {
        val json =
            try {
                JSONObject(payloadJson)
            } catch (_: JSONException) {
                return null
            }
        val route = json.optString("route")
        if (route.isNotEmpty() && route != ALERTS_ROUTE) return null
        val title = json.optString("title").trim().ifBlank { appName }
        val body = json.optString("body")
        return NotificationSpec(
            id = NOTIFICATION_ID,
            channelId = CHANNEL_ID,
            smallIcon = SMALL_ICON,
            title = title,
            body = body,
            number = 1,
            autoCancel = true,
            intent = alertIntentSpec(),
        )
    }

    internal fun notificationSpec(
        template: NotificationTemplate,
        events: List<QueueEvent>,
        appName: String,
    ): NotificationSpec =
        NotificationSpec(
            id = NOTIFICATION_ID,
            channelId = CHANNEL_ID,
            smallIcon = SMALL_ICON,
            title = templateTitle(template, appName),
            body = buildBody(template, events),
            number = events.size,
            autoCancel = true,
            intent = alertIntentSpec(),
        )

    internal fun templateTitle(template: NotificationTemplate, appName: String): String {
        val title = template.title.trim()
        if (title.isNotEmpty()) return title
        val fallback = template.fallbackTitle.trim()
        if (fallback.isNotEmpty()) return fallback
        return appName
    }

    internal fun attemptNotification(
        onError: (Exception) -> Unit,
        block: () -> Unit,
    ): Boolean =
        try {
            block()
            true
        } catch (error: Exception) {
            onError(error)
            false
        }

    internal fun buildBody(
        template: NotificationTemplate,
        events: List<QueueEvent>,
    ): String {
        if (events.isEmpty()) return template.body
        val items =
            events
                .take(MAX_ITEMS)
                .map { event -> itemLine(template, event) }
                .toMutableList()
        val remaining = events.size - MAX_ITEMS
        if (remaining > 0) items.add(moreLine(template, remaining))
        val lines = items.joinToString("\n")
        return if (template.body.isBlank()) lines else "${template.body}\n$lines"
    }

    internal fun itemLine(template: NotificationTemplate, event: QueueEvent): String {
        val pattern = template.item.trim().ifEmpty { "{{symbol}} · {{level}}" }
        val kind =
            template.kinds[event.kind]?.trim()?.takeIf { it.isNotEmpty() }
                ?: event.kind
        val level = formatPrice(event.level ?: event.price)
        val item =
            pattern
                .replace("{{symbol}}", event.symbol)
                .replace("{{kind}}", kind)
                .replace("{{level}}", level)
        val note = event.note?.trim().orEmpty()
        if (note.isEmpty()) return item
        val notePattern = template.itemNote.trim().ifEmpty { "{{item}} · {{note}}" }
        return notePattern.replace("{{item}}", item).replace("{{note}}", note)
    }

    internal fun moreLine(
        template: NotificationTemplate,
        remaining: Int,
    ): String {
        val pattern = template.more.ifBlank { "+{{count}} more" }
        return pattern.replace("{{count}}", remaining.toString())
    }

    internal fun formatPrice(value: Double): String {
        if (!value.isFinite()) return value.toString()
        return BigDecimal.valueOf(value).stripTrailingZeros().toPlainString()
    }

    internal fun shouldPost(
        permissionGranted: Boolean,
        notificationsEnabled: Boolean,
    ): Boolean = permissionGranted && notificationsEnabled

    internal fun shouldNotify(
        events: List<QueueEvent>,
        allowed: Boolean,
    ): Boolean = events.isNotEmpty() && allowed

    internal fun routeEventScript(route: String): String {
        val event = JSONObject.quote(ROUTE_EVENT)
        val detail = JSONObject.quote(route)
        return "window.dispatchEvent(new CustomEvent($event,{detail:$detail}))"
    }

    private fun canPost(context: Context): Boolean {
        val permissionGranted =
            Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
                context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) ==
                PackageManager.PERMISSION_GRANTED
        val manager = context.getSystemService(NotificationManager::class.java)
        return shouldPost(permissionGranted, manager?.areNotificationsEnabled() == true)
    }

    private fun alertsIntent(
        context: Context,
        spec: AlertIntentSpec,
    ): PendingIntent {
        val intent =
            Intent(context, spec.target).apply {
                putExtra(spec.extraKey, spec.extraValue)
                flags = spec.flags
            }
        return PendingIntent.getActivity(
            context,
            0,
            intent,
            spec.pendingFlags,
        )
    }
}
