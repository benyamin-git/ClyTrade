import { createHash } from 'node:crypto'

export interface WebCspOptions {
  dev?: boolean
}

const CONNECT_SOURCES = ["'self'", 'https://api.binance.com', 'https://api.coingecko.com']

export function inlineScriptHashes(html: string): string[] {
  const hashes: string[] = []
  const pattern = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi
  for (const match of html.matchAll(pattern)) {
    const content = match[2] ?? ''
    const digest = createHash('sha256').update(content).digest('base64')
    hashes.push(`'sha256-${digest}'`)
  }
  return hashes
}

export function buildWebCsp(html: string, options: WebCspOptions = {}): string {
  const hashes = inlineScriptHashes(html)
  const connect = [...CONNECT_SOURCES]
  if (options.dev) {
    connect.push('ws://localhost:*', 'ws://127.0.0.1:*', 'wss://localhost:*', 'ws:', 'wss:')
  }
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ')
}

export function injectWebCsp(html: string, options: WebCspOptions = {}): string {
  if (/http-equiv=["']Content-Security-Policy["']/i.test(html)) return html
  const csp = buildWebCsp(html, options)
  const meta = `    <meta http-equiv="Content-Security-Policy" content="${csp.replace(/"/g, '&quot;')}" />`
  return html.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}\n${meta}`)
}
