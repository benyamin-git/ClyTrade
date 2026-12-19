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
    expect(csp).not.toContain('frame-ancestors')
    expect(csp).not.toContain('ipc:')
  })

  it('adds the Vite HMR websocket in dev for localhost and LAN hosts', () => {
    const html = injectThemeInit(raw)
    const devCsp = buildWebCsp(html, { dev: true })
    for (const source of [
      'ws://localhost:*',
      'ws://127.0.0.1:*',
      'wss://localhost:*',
      'ws:',
      'wss:',
    ]) {
      expect(devCsp).toContain(source)
    }
    expect(buildWebCsp(html)).not.toContain('ws:')
  })

  it('injects the CSP meta once, immediately after <head> before scripts and tags', () => {
    const html = injectThemeInit(raw).replace(
      '    <title>',
      '    <script type="module" crossorigin src="/assets/index-test.js"></script>\n    <title>',
    )
    const injected = injectWebCsp(html)
    expect(injected).toMatch(
      /<head>\n {4}<meta http-equiv="Content-Security-Policy" content="[^"]+" \/>/,
    )
    const cspIndex = injected.indexOf('http-equiv="Content-Security-Policy"')
    expect(cspIndex).toBeGreaterThan(injected.indexOf('<head>'))
    expect(cspIndex).toBeLessThan(injected.indexOf('<script'))
    expect(cspIndex).toBeLessThan(injected.indexOf('src="/assets/index-test.js"'))
    const content =
      injected.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)" \/>/)?.[1] ?? ''
    for (const hash of inlineScriptHashes(html)) expect(content).toContain(hash)
    expect(injectWebCsp(injected)).toBe(injected)
  })

  it('keeps Tauri CSP frame-ancestors and IPC origins in tauri.conf.json', () => {
    const config = JSON.parse(
      readFileSync(resolve(process.cwd(), 'src-tauri/tauri.conf.json'), 'utf8'),
    ) as {
      app: { security: { csp: string; devCsp?: string } }
    }
    const csp = config.app.security.csp
    expect(csp).toContain('ipc:')
    expect(csp).toContain('http://ipc.localhost')
    expect(csp).toContain("frame-ancestors 'none'")
    expect(csp).toContain('https://api.binance.com')
    expect(csp).toContain("object-src 'none'")
    const directives = new Map(
      csp.split(';').map((directive) => {
        const [name = '', ...sources] = directive.trim().split(/\s+/)
        return [name, sources] as const
      }),
    )
    expect(directives.get('script-src')).toEqual(["'self'"])
    expect(directives.get('style-src')).toContain("'unsafe-inline'")
    expect(config.app.security.devCsp).toContain("script-src 'self' 'unsafe-inline'")
  })
})
