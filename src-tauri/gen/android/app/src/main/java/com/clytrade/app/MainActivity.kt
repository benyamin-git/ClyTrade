package com.clytrade.app

import android.content.Intent
import android.content.res.Configuration
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.WindowCompat

class MainActivity : TauriActivity() {
  @Volatile private var darkTheme = false
  private val routeLock = Any()
  private var pendingRoute: String? = null

  override fun onCreate(savedInstanceState: Bundle?) {
    darkTheme =
      (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
        Configuration.UI_MODE_NIGHT_YES
    routeFrom(intent)?.let(::setPendingRoute)
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    setIntent(intent)
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    routeFrom(intent)?.let(::setPendingRoute)
  }

  override fun onWebViewCreate(webView: WebView) {
    webView.addJavascriptInterface(
      object {
        @JavascriptInterface
        fun setDarkTheme(dark: Boolean) {
          runOnUiThread {
            darkTheme = dark
            applySystemBarAppearance()
          }
        }

        @JavascriptInterface
        fun setBackgroundMonitoring(enabled: Boolean) {
          MarketWorker.setMonitoring(applicationContext, enabled)
        }

        @JavascriptInterface
        fun writeBackgroundSnapshot(json: String) {
          MarketSnapshotStore.write(applicationContext, json)
        }

        @JavascriptInterface
        fun readBackgroundEvents(): String = MarketQueue.read(applicationContext)

        @JavascriptInterface
        fun clearBackgroundEvents() {
          MarketQueue.clear(applicationContext)
        }

        @JavascriptInterface
        fun ackBackgroundEvents(idsJson: String) {
          MarketQueue.ack(applicationContext, idsJson)
        }

        @JavascriptInterface
        fun resetBackgroundState() {
          MarketQueue.clear(applicationContext)
          MarketRuleState.path(applicationContext).delete()
          MarketQueue.path(applicationContext).delete()
        }

        @JavascriptInterface
        fun readBackgroundStatus(): String {
          val month = java.text.SimpleDateFormat("yyyy-MM", java.util.Locale.US).format(java.util.Date())
          return org.json.JSONObject()
            .put("month", month)
            .put("coingeckoRequests", 0)
            .put("limit", 10000)
            .toString()
        }

        @JavascriptInterface
        fun showAlertNotification(payloadJson: String) {
          MarketNotifications.showAlert(applicationContext, payloadJson)
        }

        @JavascriptInterface
        fun consumePendingRoute(): String = takePendingRoute()

        @JavascriptInterface
        fun openNotificationSettings() {
          runOnUiThread {
            try {
              startActivity(
                Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                  .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
              )
            } catch (_: Exception) {
              startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS)
                  .setData(Uri.parse("package:$packageName"))
              )
            }
          }
        }
      },
      "ClyTradeNative"
    )
  }

  override fun onResume() {
    super.onResume()
    applySystemBarAppearance()
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      applySystemBarAppearance()
    }
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    applySystemBarAppearance()
  }

  private fun routeFrom(intent: Intent?): String? {
    if (intent?.getBooleanExtra(MarketNotifications.EXTRA_OPEN_ALERTS, false) != true) return null
    intent.removeExtra(MarketNotifications.EXTRA_OPEN_ALERTS)
    return MarketNotifications.ALERTS_ROUTE
  }

  private fun setPendingRoute(route: String?) {
    synchronized(routeLock) {
      pendingRoute = route
    }
  }

  private fun takePendingRoute(): String =
    synchronized(routeLock) {
      val route = pendingRoute
      pendingRoute = null
      route ?: ""
    }

  private fun applySystemBarAppearance() {
    WindowCompat.getInsetsController(window, window.decorView).apply {
      isAppearanceLightStatusBars = !darkTheme
      isAppearanceLightNavigationBars = !darkTheme
    }
  }
}
