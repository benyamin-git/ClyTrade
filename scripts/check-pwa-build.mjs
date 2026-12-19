import { createHash } from 'node:crypto'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const INLINE_SCRIPT = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi
const CSP_META =
  /<meta\s+http-equiv=["']Content-Security-Policy["']\s+content=(["'])([\s\S]*?)\1[^>]*>/i

function inlineHashes(html) {
  const hashes = []
  for (const match of html.matchAll(INLINE_SCRIPT)) {
    const content = match[2] ?? ''
    hashes.push(`'sha256-${createHash('sha256').update(content).digest('base64')}'`)
  }
  return hashes
}

export function verifyPwaBuild(distDir) {
  const swPath = resolve(distDir, 'sw.js')
  if (!existsSync(swPath)) throw new Error(`missing built service worker: ${swPath}`)
  const sw = readFileSync(swPath, 'utf8')
  if (!/\burl\s*:\s*["']third-party-notices\.txt["']/.test(sw)) {
    throw new Error('built service worker does not precache third-party-notices.txt')
  }
  const noticesPath = resolve(distDir, 'third-party-notices.txt')
  if (!existsSync(noticesPath) || statSync(noticesPath).size === 0) {
    throw new Error('built third-party-notices.txt is missing or empty')
  }
  const htmlPath = resolve(distDir, 'index.html')
  if (!existsSync(htmlPath)) throw new Error(`missing built index.html: ${htmlPath}`)
  const html = readFileSync(htmlPath, 'utf8')
  const csp = html.match(CSP_META)?.[2]
  if (!csp) throw new Error('built index.html is missing the Content-Security-Policy meta tag')
  const scriptSrc = csp
    .split(';')
    .map((directive) => directive.trim())
    .find((directive) => directive.startsWith('script-src '))
  if (!scriptSrc) throw new Error('built CSP is missing script-src')
  if (scriptSrc.includes("'unsafe-inline'")) {
    throw new Error('built CSP script-src still allows unsafe-inline')
  }
  const hashes = inlineHashes(html)
  if (hashes.length === 0) throw new Error('built index.html has no inline script to verify')
  for (const hash of hashes) {
    if (!scriptSrc.includes(hash)) {
      throw new Error(`built CSP is missing inline script hash ${hash}`)
    }
  }
  return { precachedNotices: true, inlineHashes: hashes }
}

export function verifyTauriIndex(distDir) {
  const htmlPath = resolve(distDir, 'index.html')
  if (!existsSync(htmlPath)) throw new Error(`missing built index.html: ${htmlPath}`)
  const html = readFileSync(htmlPath, 'utf8')
  const scripts = [...html.matchAll(INLINE_SCRIPT)]
  if (scripts.length === 0) throw new Error('native index.html is missing the inline script')
  return { inlineScripts: scripts.length }
}

const isMain = (() => {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return resolve(entry) === fileURLToPath(import.meta.url)
  } catch {
    return false
  }
})()

if (isMain) {
  try {
    const distDir = resolve(process.cwd(), 'dist')
    if (process.env.TAURI_ENV_PLATFORM) {
      const result = verifyTauriIndex(distDir)
      console.log(
        `Native build check passed: ${result.inlineScripts} inline script(s) stay available for Tauri CSP hashing.`,
      )
    } else {
      const result = verifyPwaBuild(distDir)
      console.log(
        `PWA build check passed: third-party-notices.txt precached; ${result.inlineHashes.length} inline script hash(es) in CSP.`,
      )
    }
  } catch (error) {
    console.error(`Build check failed: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
