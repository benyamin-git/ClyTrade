package com.clytrade.app

import android.graphics.Bitmap
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.ByteArrayInputStream
import java.net.URI

enum class NavigationDecision {
    ALLOW,
    OPEN_EXTERNAL,
    BLOCK,
}

fun isAllowedAppUrl(url: String, debug: Boolean): Boolean {
    val uri =
        try {
            URI(url)
        } catch (_: Exception) {
            return false
        }
    val scheme = uri.scheme?.lowercase() ?: return false
    val host = uri.host?.lowercase() ?: return false
    if (scheme == "tauri" && host == "localhost") return true
    if ((scheme == "http" || scheme == "https") && host == "tauri.localhost") return true
    return debug && scheme == "http" && host == "localhost" && uri.port == 5173
}

fun isExternalHttpUrl(url: String): Boolean {
    val uri =
        try {
            URI(url)
        } catch (_: Exception) {
            return false
        }
    val scheme = uri.scheme?.lowercase() ?: return false
    return scheme == "http" || scheme == "https"
}

fun navigationDecision(url: String, debug: Boolean): NavigationDecision {
    if (isAllowedAppUrl(url, debug)) return NavigationDecision.ALLOW
    if (isExternalHttpUrl(url)) return NavigationDecision.OPEN_EXTERNAL
    return NavigationDecision.BLOCK
}

internal class GuardedWebViewClient(
    private val delegate: WebViewClient,
    private val debug: Boolean,
    private val openExternal: (String) -> Unit,
    private val onTrustedOrigin: (Boolean) -> Unit,
) : WebViewClient() {
    private fun decide(view: WebView, url: String): Boolean =
        when (navigationDecision(url, debug)) {
            NavigationDecision.ALLOW -> {
                onTrustedOrigin(true)
                false
            }
            NavigationDecision.OPEN_EXTERNAL -> {
                openExternal(url)
                true
            }
            NavigationDecision.BLOCK -> {
                onTrustedOrigin(false)
                true
            }
        }

    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
        val url = request.url.toString()
        if (url == "about:blank") return delegate.shouldOverrideUrlLoading(view, request)
        return decide(view, url) || delegate.shouldOverrideUrlLoading(view, request)
    }

    @Deprecated("Deprecated in Java")
    override fun shouldOverrideUrlLoading(view: WebView, url: String): Boolean {
        if (url == "about:blank") return delegate.shouldOverrideUrlLoading(view, url)
        return decide(view, url) || delegate.shouldOverrideUrlLoading(view, url)
    }

    override fun shouldInterceptRequest(
        view: WebView,
        request: WebResourceRequest,
    ): WebResourceResponse? {
        val url = request.url.toString()
        if (request.isForMainFrame &&
            url != "about:blank" &&
            !isAllowedAppUrl(url, debug)
        ) {
            return WebResourceResponse(
                "text/plain",
                "utf-8",
                403,
                "Blocked",
                emptyMap(),
                ByteArrayInputStream(ByteArray(0)),
            )
        }
        return delegate.shouldInterceptRequest(view, request)
    }

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        onTrustedOrigin(isAllowedAppUrl(url, debug))
        delegate.onPageStarted(view, url, favicon)
    }

    override fun onPageFinished(view: WebView, url: String) {
        delegate.onPageFinished(view, url)
    }

    override fun onReceivedError(
        view: WebView,
        request: WebResourceRequest,
        error: WebResourceError,
    ) {
        delegate.onReceivedError(view, request, error)
    }
}
