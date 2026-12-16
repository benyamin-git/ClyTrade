import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildWebCsp, injectWebCsp, inlineScriptHashes } from './csp'
import { injectThemeInit } from '@/theme/themeInit'

const raw = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8')

describe('web CSP', () => {
  it('hashes the inline pre-paint script and allows only provider origins', () => {
    const html = injectThemeInit(raw)
    const hashes = inlineScriptHashes(html)
    expect(hashes.length).toBeGreaterThan(0)
    const csp = buildWebCsp(html)
    for (const hash of hashes) expect(csp).toContain(hash)
    expect(csp).toContain("connect-src 'self' https://api.binance.com https://api.coingecko.com")
    expect(csp).toContain("object-src 'none'")
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).not.toContain('ipc:')
  })

  it('adds the Vite HMR websocket only in dev and injects a meta tag once', () => {
    const html = injectThemeInit(raw)
    expect(buildWebCsp(html, { dev: true })).toContain('ws://localhost:*')
    const injected = injectWebCsp(html)
    expect(injected).toContain('http-equiv="Content-Security-Policy"')
    expect(injectWebCsp(injected)).toBe(injected)
  })

  it('keeps Tauri CSP IPC origins in tauri.conf.json', () => {
    const config = JSON.parse(
      readFileSync(resolve(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8'),
    ) as { app: { security: { csp: string } } }
    expect(config.app.security.csp).toContain('ipc:')
    expect(config.app.security.csp).toContain('http://ipc.localhost')
    expect(config.app.security.csp).toContain('https://api.binance.com')
    expect(config.app.security.csp).toContain("object-src 'none'")
  })
})
