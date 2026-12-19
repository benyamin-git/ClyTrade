import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { bumpVersion } from './bump-version.mjs'

const roots = []

function defaultChangelog(current, next) {
  const sections = ['# Changelog', '']
  sections.push('## [Unreleased]', '')
  if (next && next !== current)
    sections.push(`## [${next}] - 2026-02-01`, '', '- Next release.', '')
  sections.push(`## [${current}] - 2026-01-01`, '', '- Current release.', '')
  sections.push('')
  for (const version of next && next !== current ? [next, current] : [current]) {
    sections.push(`[${version}]: https://github.com/benyamin-git/ClyTrade/releases/tag/v${version}`)
  }
  sections.splice(
    sections.length - (next && next !== current ? 2 : 1),
    0,
    `[Unreleased]: https://github.com/benyamin-git/ClyTrade/compare/v${next ?? current}...HEAD`,
  )
  return `${sections.join('\n')}\n`
}

function defaultReadme(version) {
  return [
    '# ClyTrade',
    '',
    `> **Status:** ClyTrade **${version}** is the current release.`,
    '',
    '| Platform | Download |',
    '| --- | --- |',
    `| Windows | [Download](https://github.com/benyamin-git/ClyTrade/releases/download/v${version}/ClyTrade-v${version}-windows-x64.exe) |`,
    `| Windows setup | ClyTrade-v${version}-windows-x64-setup.exe |`,
    `| Android | [Download](https://github.com/benyamin-git/ClyTrade/releases/download/v${version}/ClyTrade-v${version}-android-universal.apk) |`,
    '',
  ].join('\n')
}

function fixture({
  packageVersion = '1.0.0',
  lockVersion = packageVersion,
  lockRootVersion = packageVersion,
  cargoVersion = packageVersion,
  cargoLockVersion = packageVersion,
  omitCargo = false,
  omitCargoLock = false,
  changelog,
  readme,
  readmeFa,
  omitChangelog = false,
  omitReadme = false,
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'clytrade-bump-'))
  roots.push(root)
  mkdirSync(join(root, 'src-tauri'), { recursive: true })
  writeFileSync(
    join(root, 'package.json'),
    `${JSON.stringify({ name: 'clytrade', version: packageVersion }, null, 2)}\n`,
  )
  writeFileSync(
    join(root, 'package-lock.json'),
    `${JSON.stringify(
      {
        name: 'clytrade',
        version: lockVersion,
        lockfileVersion: 3,
        packages: { '': { name: 'clytrade', version: lockRootVersion } },
      },
      null,
      2,
    )}\n`,
  )
  writeFileSync(
    join(root, 'src-tauri', 'Cargo.toml'),
    omitCargo
      ? '[workspace]\nmembers = []\n'
      : `[package]\nname = "clytrade"\nversion = "${cargoVersion}"\nedition = "2021"\n\n[dependencies]\n`,
  )
  writeFileSync(
    join(root, 'src-tauri', 'Cargo.lock'),
    omitCargoLock
      ? 'version = 4\n'
      : `version = 4\n\n[[package]]\nname = "serde"\nversion = "1.0.0"\n\n[[package]]\nname = "clytrade"\nversion = "${cargoLockVersion}"\n`,
  )
  if (!omitReadme) writeFileSync(join(root, 'README.md'), readme ?? defaultReadme(packageVersion))
  if (readmeFa !== undefined) writeFileSync(join(root, 'README.fa.md'), readmeFa)
  if (!omitChangelog) {
    writeFileSync(
      join(root, 'CHANGELOG.md'),
      changelog ?? defaultChangelog(packageVersion, packageVersion === '0.12.0' ? '1.0.0' : null),
    )
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('bump-version', () => {
  it('updates every manifest and verifies --check', () => {
    const root = fixture({ packageVersion: '0.12.0' })

    bumpVersion({ projectRoot: root, version: '1.0.0' })

    expect(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version).toBe('1.0.0')
    const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'))
    expect(lock.version).toBe('1.0.0')
    expect(lock.packages[''].version).toBe('1.0.0')
    expect(readFileSync(join(root, 'src-tauri', 'Cargo.toml'), 'utf8')).toContain(
      'version = "1.0.0"',
    )
    expect(readFileSync(join(root, 'src-tauri', 'Cargo.lock'), 'utf8')).toContain(
      'name = "clytrade"\nversion = "1.0.0"',
    )
    expect(bumpVersion({ projectRoot: root, version: '1.0.0', check: true }).check).toBe(true)
    expect(() => bumpVersion({ projectRoot: root, version: '2.0.0', check: true })).toThrow(
      'Version mismatch',
    )
  })

  it('updates README version references and CHANGELOG links for the new release', () => {
    const root = fixture({
      packageVersion: '0.12.0',
      changelog: [
        '# Changelog',
        '',
        '## [Unreleased]',
        '',
        '## [1.0.0] - 2026-02-01',
        '',
        '- Big release.',
        '',
        '## [0.12.0] - 2026-01-01',
        '',
        '- Old.',
        '',
        '[Unreleased]: https://github.com/benyamin-git/ClyTrade/compare/v0.12.0...HEAD',
        '[0.12.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.12.0',
      ].join('\n'),
    })

    bumpVersion({ projectRoot: root, version: '1.0.0' })

    const readme = readFileSync(join(root, 'README.md'), 'utf8')
    expect(readme).toContain('ClyTrade **1.0.0**')
    expect(readme).toContain('ClyTrade-v1.0.0-windows-x64.exe')
    expect(readme).toContain('ClyTrade-v1.0.0-windows-x64-setup.exe')
    expect(readme).toContain('ClyTrade-v1.0.0-android-universal.apk')
    expect(readme).not.toContain('0.12.0')
    const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
    expect(changelog).toContain(
      '[Unreleased]: https://github.com/benyamin-git/ClyTrade/compare/v1.0.0...HEAD',
    )
    expect(changelog).toContain(
      '[1.0.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v1.0.0',
    )
    expect(changelog).not.toContain('compare/v0.12.0')
    expect(changelog).toContain('## [0.12.0]')
  })

  it('updates README.fa version references when present', () => {
    const root = fixture({ packageVersion: '0.12.0', readmeFa: defaultReadme('0.12.0') })

    bumpVersion({ projectRoot: root, version: '1.0.0' })

    const readmeFa = readFileSync(join(root, 'README.fa.md'), 'utf8')
    expect(readmeFa).toContain('ClyTrade-v1.0.0-windows-x64.exe')
    expect(readmeFa).not.toContain('0.12.0')
    expect(bumpVersion({ projectRoot: root, version: '1.0.0', check: true }).check).toBe(true)

    writeFileSync(join(root, 'README.fa.md'), defaultReadme('0.12.0'))
    expect(() => bumpVersion({ projectRoot: root, version: '1.0.0', check: true })).toThrow(
      'README.fa.md',
    )
  })

  it('adds the new CHANGELOG release link when only the section is present', () => {
    const root = fixture({
      packageVersion: '0.12.0',
      changelog: [
        '# Changelog',
        '',
        '## [Unreleased]',
        '',
        '## [1.0.0]',
        '',
        '- Ready.',
        '',
        '## [0.12.0]',
        '',
        '- Old.',
        '',
        '[Unreleased]: https://github.com/benyamin-git/ClyTrade/compare/v0.12.0...HEAD',
        '[0.12.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v0.12.0',
      ].join('\n'),
    })

    bumpVersion({ projectRoot: root, version: '1.0.0' })

    const changelog = readFileSync(join(root, 'CHANGELOG.md'), 'utf8')
    expect(changelog).toContain(
      '[Unreleased]: https://github.com/benyamin-git/ClyTrade/compare/v1.0.0...HEAD\n[1.0.0]: https://github.com/benyamin-git/ClyTrade/releases/tag/v1.0.0\n[0.12.0]:',
    )
  })

  it('fails before writing when CHANGELOG lacks a non-empty section for the new version', () => {
    const root = fixture({
      packageVersion: '0.12.0',
      changelog: '# Changelog\n\n## [Unreleased]\n\n## [0.12.0]\n\n- Old.\n',
    })

    expect(() => bumpVersion({ projectRoot: root, version: '1.0.0' })).toThrow(
      'CHANGELOG.md is missing a non-empty ## [1.0.0] section',
    )
    expect(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version).toBe('0.12.0')
    expect(readFileSync(join(root, 'README.md'), 'utf8')).toContain('0.12.0')
  })

  it('keeps --check honest about README and CHANGELOG drift', () => {
    const root = fixture({ packageVersion: '1.0.0' })
    bumpVersion({ projectRoot: root, version: '1.0.0' })

    writeFileSync(join(root, 'README.md'), defaultReadme('0.12.0'))
    expect(() => bumpVersion({ projectRoot: root, version: '1.0.0', check: true })).toThrow(
      'README.md',
    )

    writeFileSync(join(root, 'README.md'), defaultReadme('1.0.0'))
    writeFileSync(join(root, 'CHANGELOG.md'), '# Changelog\n\n## [1.0.0]\n\n')
    expect(() => bumpVersion({ projectRoot: root, version: '1.0.0', check: true })).toThrow(
      'CHANGELOG.md is missing a non-empty ## [1.0.0] section',
    )
  })

  it('supports a non-mutating dry run', () => {
    const root = fixture({ packageVersion: '0.12.0' })

    const result = bumpVersion({ projectRoot: root, version: '1.0.0', dryRun: true })

    expect(result.dryRun).toBe(true)
    expect(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version).toBe('0.12.0')
    expect(readFileSync(join(root, 'src-tauri', 'Cargo.toml'), 'utf8')).toContain(
      'version = "0.12.0"',
    )
    expect(readFileSync(join(root, 'README.md'), 'utf8')).toContain('0.12.0')
  })

  it('fails when a manifest pattern is missing or mismatched', () => {
    const missingCargo = fixture({ omitCargo: true })
    expect(() => bumpVersion({ projectRoot: missingCargo, version: '1.0.0' })).toThrow('Cargo.toml')

    const missingLock = fixture({ omitCargoLock: true })
    expect(() => bumpVersion({ projectRoot: missingLock, version: '1.0.0' })).toThrow('Cargo.lock')
  })

  it('fails when README or CHANGELOG is missing', () => {
    const missingReadme = fixture({ packageVersion: '0.12.0', omitReadme: true })
    expect(() => bumpVersion({ projectRoot: missingReadme, version: '1.0.0' })).toThrow('README.md')

    const missingChangelog = fixture({ packageVersion: '0.12.0', omitChangelog: true })
    expect(() => bumpVersion({ projectRoot: missingChangelog, version: '1.0.0' })).toThrow(
      'CHANGELOG.md',
    )
  })

  it('normalizes mismatched manifests to the requested version', () => {
    const mismatchedLock = fixture({ packageVersion: '0.12.0', lockVersion: '0.11.0' })
    bumpVersion({ projectRoot: mismatchedLock, version: '1.0.0' })
    expect(
      JSON.parse(readFileSync(join(mismatchedLock, 'package-lock.json'), 'utf8')).version,
    ).toBe('1.0.0')
  })

  it('rejects a dirty git tree unless --allow-dirty is passed', () => {
    const root = fixture({ packageVersion: '0.12.0' })
    execFileSync('git', ['init', '-q'], { cwd: root })
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root })
    execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root })
    execFileSync('git', ['add', '.'], { cwd: root })
    execFileSync('git', ['commit', '-qm', 'init'], { cwd: root })
    writeFileSync(join(root, 'notes.txt'), 'dirty')
    execFileSync('git', ['add', 'notes.txt'], { cwd: root })

    expect(() => bumpVersion({ projectRoot: root, version: '1.0.0' })).toThrow(
      'uncommitted changes',
    )
    expect(bumpVersion({ projectRoot: root, version: '1.0.0', allowDirty: true }).version).toBe(
      '1.0.0',
    )
  })
})
