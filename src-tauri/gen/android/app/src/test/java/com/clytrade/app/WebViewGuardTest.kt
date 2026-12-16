package com.clytrade.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WebViewGuardTest {
    @Test
    fun allows_only_trusted_app_origins() {
        assertTrue(isAllowedAppUrl("https://tauri.localhost/", false))
        assertTrue(isAllowedAppUrl("http://tauri.localhost/index.html", false))
        assertTrue(isAllowedAppUrl("tauri://localhost/", false))
        assertFalse(isAllowedAppUrl("http://localhost:5173/", false))
        assertTrue(isAllowedAppUrl("http://localhost:5173/", true))
        assertFalse(isAllowedAppUrl("http://localhost:5174/", true))
        assertFalse(isAllowedAppUrl("https://tauri.localhost.evil.test/", false))
        assertFalse(isAllowedAppUrl("javascript:alert(1)", true))
        assertFalse(isAllowedAppUrl("file:///etc/passwd", true))
        assertFalse(isAllowedAppUrl("not a url", false))
    }

    @Test
    fun classifies_navigation_targets() {
        assertEquals(
            NavigationDecision.ALLOW,
            navigationDecision("https://tauri.localhost/", false),
        )
        assertEquals(
            NavigationDecision.OPEN_EXTERNAL,
            navigationDecision("https://example.com/path", false),
        )
        assertEquals(
            NavigationDecision.OPEN_EXTERNAL,
            navigationDecision("http://example.com", false),
        )
        assertEquals(
            NavigationDecision.BLOCK,
            navigationDecision("intent://example.com", false),
        )
        assertEquals(
            NavigationDecision.BLOCK,
            navigationDecision("javascript:alert(1)", false),
        )
        assertTrue(isExternalHttpUrl("https://example.com"))
        assertFalse(isExternalHttpUrl("tauri://localhost"))
    }
}
