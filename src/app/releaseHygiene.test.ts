import { existsSync, readFileSync } from 'node:fs'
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
      expect(notices).toContain('scheduler')
      expect(notices).toContain('unified')
      expect(notices).toContain('Permission is hereby granted, free of charge')
      expect(notices).toContain('Apache License')
      expect(notices).toContain('TERMS AND CONDITIONS')
      expect(notices).toContain('reqwest')
      expect(notices).toContain('tokio')
      expect(notices).toContain('androidx.webkit')
      expect(notices).toContain('okhttp')
      expect(notices).not.toContain(
        'Full license texts for the dependencies above are available in each package in `node_modules`',
      )
      expect(notices).not.toContain('License metadata not available offline')
      expect(notices).toMatch(/link-section[^\n]*(Apache-2\.0 OR MIT)/)
      expect(notices).toContain(
        'Android transitive dependency versions are resolved by Gradle at build time and are not individually enumerated above.',
      )
      const blocks = file.endsWith('.md')
        ? notices.split(/^### License text \d+\n/m).slice(1)
        : notices.split(/^===== License text \d+ =====\n/m).slice(1)
      const rehypeBlocks = blocks.filter((block) =>
        (block.match(/Applies to: ([^\n]+)/)?.[1] ?? '').includes('rehype-katex@7.0.1'),
      )
      expect(rehypeBlocks.length).toBeGreaterThan(0)
      for (const block of rehypeBlocks) {
        expect(block).toMatch(/copy\s+of this software/)
        expect(block).not.toContain('Font Software')
      }
    }
    const readme = read('README.md')
    expect(readme).toContain('THIRD_PARTY_NOTICES.md')
    expect(readme).not.toContain(
      'including full bundled license texts and native dependency information',
    )
    expect(readme).toContain('Android transitive')
    expect(read('src/features/settings/pages/DataControlsPage.tsx')).toContain(
      'third-party-notices.txt',
    )
  })

  it('keeps shipped notices in sync with installed npm packages in the lockfile', () => {
    const lock = JSON.parse(read('package-lock.json')) as {
      packages?: Record<string, { version?: string; dev?: boolean; link?: boolean }>
    }
    const markdown = read('THIRD_PARTY_NOTICES.md')
    const plain = read('public/third-party-notices.txt')
    const rows = Object.entries(lock.packages ?? {})
      .filter(
        ([path, meta]) =>
          path.startsWith('node_modules/') && meta.dev !== true && meta.link !== true,
      )
      .map(([path, meta]) => ({
        name: path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length),
        version: meta.version ?? '',
      }))
    expect(rows.length).toBeGreaterThan(0)
    expect(rows).toContainEqual({ name: 'es-toolkit', version: '1.54.0' })
    for (const { name, version } of rows) {
      const escapedName = name.replace(/\|/g, '\\|')
      expect(markdown, `THIRD_PARTY_NOTICES.md should list ${name}@${version}`).toContain(
        `| ${escapedName} | ${version} |`,
      )
      expect(plain, `public/third-party-notices.txt should list ${name}@${version}`).toContain(
        `- ${name} ${version} (`,
      )
    }
  })

  it('pins Tauri crates and declares the stack MSRV', () => {
    const cargo = read('src-tauri/Cargo.toml')
    expect(cargo).toContain('rust-version = "1.90"')
    expect(cargo).toContain('tauri = { version = "=2.12.7", features = ["tray-icon"] }')
    expect(cargo).toContain('tauri-plugin-notification = "=2.8.1"')
  })

  it('narrows Tauri capabilities and registers Windows-only commands behind cfg', () => {
    const capability = JSON.parse(read('src-tauri/capabilities/default.json')) as {
      permissions: string[]
    }
    expect(capability.permissions).toEqual([
      'core:event:allow-listen',
      'core:event:allow-unlisten',
      'notification:allow-is-permission-granted',
      'notification:allow-request-permission',
      'notification:allow-notify',
      'notification:allow-register-listener',
      'notification:allow-remove-listener',
    ])
    expect(capability.permissions).not.toContain('core:default')
    expect(capability.permissions).not.toContain('notification:default')

    const lib = read('src-tauri/src/lib.rs')
    expect(lib).toMatch(
      /#\[cfg\(target_os = "windows"\)\]\s*#\[tauri::command\]\s*fn resolve_windows_close/,
    )
    const commands = [
      'resolve_windows_close',
      'background::write_background_snapshot',
      'background::read_background_events',
      'background::ack_background_events',
      'background::reset_background_state',
      'background::read_background_status',
      'notifications::show_foreground_notification',
      'notifications::notification_permission_state',
    ]
    for (const command of commands) {
      const escaped = command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      expect(lib).toMatch(
        new RegExp(`#\\[cfg\\(target_os = "windows"\\)\\]\\s*${escaped}(?:,|\\s*\\])`),
      )
    }
    const notifications = read('src-tauri/src/notifications.rs')
    for (const fn of ['show_foreground_notification', 'notification_permission_state']) {
      expect(notifications).toMatch(
        new RegExp(
          `#\\[cfg\\(target_os = "windows"\\)\\]\\s*#\\[tauri::command\\]\\s*pub fn ${fn}`,
        ),
      )
    }
  })

  it('resolves KaTeX through a single locked version override', () => {
    const pkg = JSON.parse(read('package.json')) as { overrides?: Record<string, string> }
    expect(pkg.overrides?.katex).toBe('^0.19.1')
    const lock = JSON.parse(read('package-lock.json')) as {
      packages?: Record<string, { version?: string }>
    }
    const entries = Object.entries(lock.packages ?? {}).filter(([path]) =>
      /(^|\/)node_modules\/katex$/.test(path),
    )
    expect(entries.map(([path]) => path)).toEqual(['node_modules/katex'])
    expect(entries.map(([, meta]) => meta.version)).toEqual(['0.19.1'])
    for (const file of ['THIRD_PARTY_NOTICES.md', 'public/third-party-notices.txt']) {
      expect(read(file)).not.toContain('katex@0.16.47')
    }
  })

  it('keeps generated Android launcher icons patched in both trees without template leftovers', () => {
    const root = process.cwd()
    for (const tree of ['src-tauri/gen/android/app/src/main/res', 'src-tauri/icons/android']) {
      const adaptive = read(`${tree}/mipmap-anydpi-v26/ic_launcher.xml`)
      expect(adaptive).toContain('@drawable/ic_launcher_foreground_inset')
      expect(adaptive).toContain('@color/ic_launcher_background')
      expect(read(`${tree}/drawable/ic_launcher_foreground_inset.xml`)).toContain(
        'android:inset="18dp"',
      )
      expect(read(`${tree}/values/ic_launcher_background.xml`)).toContain('#000000')
    }
    for (const removed of [
      'src-tauri/gen/android/app/src/main/res/drawable/ic_launcher_background.xml',
      'src-tauri/gen/android/app/src/main/res/drawable-v24/ic_launcher_foreground.xml',
      'src-tauri/gen/android/app/src/main/res/values/colors.xml',
    ]) {
      expect(existsSync(resolve(root, removed)), removed).toBe(false)
    }
  })

  it('documents checksums honestly in the release-facing docs', () => {
    expect(read('SECURITY.md')).toContain('SHA256SUMS')
    expect(read('README.md')).toContain('SHA256SUMS')
    expect(read('CONTRIBUTING.md')).not.toContain('language.md')
    expect(read('CONTRIBUTING.md')).not.toContain('pre-paint script')
    expect(read('CONTRIBUTING.md')).toContain('src/i18n/localeInit.ts')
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

  it('keeps splash images out of precache, precaches notices and checks built output', () => {
    const vite = read('vite.config.ts')
    expect(vite).toContain("id: '.'")
    expect(vite).toContain("lang: 'en'")
    expect(vite).toContain("globIgnores: ['splash/**']")
    expect(vite).toContain('includeManifestIcons: false')
    expect(vite).not.toContain('includeAssets:')
    expect(vite).toContain("importScripts: ['notification-click.js']")
    expect(read('public/notification-click.js')).toContain("addEventListener('notificationclick'")
    expect(vite).toContain("globPatterns: ['**/*.{js,css,html,svg,png,woff2,txt}']")
    const pkg = JSON.parse(read('package.json')) as { scripts?: Record<string, string> }
    expect(pkg.scripts?.build).toContain('node scripts/check-pwa-build.mjs')
  })
})
