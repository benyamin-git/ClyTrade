import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function read(relative: string): string {
  return readFileSync(resolve(process.cwd(), relative), 'utf8')
}

describe('release hygiene', () => {
  it('ships font and dependency notices from the repository and PWA', () => {
    for (const file of ['THIRD_PARTY_NOTICES.md', 'public/third-party-notices.txt']) {
      const notices = read(file)
      expect(notices).toContain('JetBrains Mono')
      expect(notices).toContain('Vazirmatn')
      expect(notices).toContain('SIL OPEN FONT LICENSE Version 1.1')
      expect(notices).toContain('Version 1.1 - 26 February 2007')
      expect(notices).toContain('react')
      expect(notices).toContain('19.3.0')
      expect(notices).toContain('dexie')
      expect(notices).toContain('4.4.6')
      expect(notices).toContain('zod')
      expect(notices).toContain('4.6.7')
      expect(notices).toContain('katex')
      expect(notices).toContain('0.19.1')
      expect(notices).toContain('remark-math')
      expect(notices).toContain('6.0.0')
      expect(notices).toContain('rehype-katex')
      expect(notices).toContain('7.0.1')
    }
    expect(read('README.md')).toContain('THIRD_PARTY_NOTICES.md')
    expect(read('src/features/settings/pages/DataControlsPage.tsx')).toContain(
      'third-party-notices.txt',
    )
  })

  it('requires explicit opt-in for debug-signed Android release builds', () => {
    const gradle = read('src-tauri/gen/android/app/build.gradle.kts')
    expect(gradle).toContain('ALLOW_DEBUG_SIGNING')
    expect(gradle).toContain('allowDebugSigning')
    expect(gradle).toContain('Release signing environment variables are required')
    expect(gradle).toContain('signingConfigs.getByName("release")')
    expect(gradle).toContain('signingConfigs.getByName("debug")')
    expect(read('src-tauri/gen/android/app/src/main/AndroidManifest.xml')).not.toContain(
      'RECEIVE_BOOT_COMPLETED',
    )
  })

  it('keeps splash images out of precache and sets manifest id and language', () => {
    const vite = read('vite.config.ts')
    expect(vite).toContain("id: '.'")
    expect(vite).toContain("lang: 'en'")
    expect(vite).toContain("globIgnores: ['splash/**']")
    expect(vite).toContain('includeManifestIcons: false')
    expect(vite).not.toContain('includeAssets:')
    expect(vite).toContain("importScripts: ['notification-click.js']")
    expect(read('public/notification-click.js')).toContain("addEventListener('notificationclick'")
  })
})
