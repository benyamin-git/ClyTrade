import { createHash } from 'node:crypto'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { verifyPwaBuild, verifyTauriIndex } from './check-pwa-build.mjs'

const dirs = []

function fixture({
  sw = 'precacheAndRoute([{url:"index.html",revision:"abc"},{url:"third-party-notices.txt",revision:"def"}]);',
  html = null,
  notices = 'ClyTrade third-party notices',
} = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'clytrade-pwa-'))
  dirs.push(dir)
  writeFileSync(join(dir, 'sw.js'), sw)
  if (notices !== null) writeFileSync(join(dir, 'third-party-notices.txt'), notices)
  const script = 'console.log("theme")'
  const hash = createHash('sha256').update(script).digest('base64')
  const defaultHtml = `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'sha256-${hash}'; style-src 'self' 'unsafe-inline'" /><script>${script}</script></head></html>`
  writeFileSync(join(dir, 'index.html'), html ?? defaultHtml)
  return dir
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('verifyPwaBuild', () => {
  it('accepts a build that precaches the notices and hashes inline scripts', () => {
    const call = verifyPwaBuild(fixture())

    expect(call.precachedNotices).toBe(true)
    expect(call.inlineHashes).toHaveLength(1)
  })

  it('rejects a service worker that does not precache third-party notices', () => {
    const dir = fixture({
      sw: 'precacheAndRoute([{url:"index.html",revision:"abc"}]);',
    })

    expect(() => verifyPwaBuild(dir)).toThrow(/third-party-notices\.txt/)
  })

  it('rejects a missing notices asset', () => {
    const dir = fixture({ notices: null })

    expect(() => verifyPwaBuild(dir)).toThrow(/third-party-notices\.txt/)
  })

  it('rejects built inline scripts missing from the CSP hash list', () => {
    const script = 'console.log("theme")'
    const hash = createHash('sha256').update(script).digest('base64')
    const dir = fixture({
      html: `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'" /><script>${script}</script></head></html>`,
    })
    expect(hash.length).toBeGreaterThan(0)

    expect(() => verifyPwaBuild(dir)).toThrow(/inline script hash/)
  })

  it('rejects unsafe-inline script-src in the built CSP', () => {
    const script = 'console.log("theme")'
    const hash = createHash('sha256').update(script).digest('base64')
    const dir = fixture({
      html: `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' 'sha256-${hash}'" /><script>${script}</script></head></html>`,
    })

    expect(() => verifyPwaBuild(dir)).toThrow(/unsafe-inline/)
  })
})

describe('verifyTauriIndex', () => {
  it('accepts a native index with the pre-paint inline script', () => {
    const dir = fixture()
    const call = verifyTauriIndex(dir)

    expect(call.inlineScripts).toBe(1)
  })

  it('rejects a native index without the pre-paint inline script', () => {
    const dir = fixture({
      html: '<!doctype html><html><head><script src="/assets/index.js"></script></head></html>',
    })

    expect(() => verifyTauriIndex(dir)).toThrow(/inline script/)
  })
})
