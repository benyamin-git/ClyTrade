import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { bumpVersion } from './bump-version.mjs'

const roots = []

function fixture({
  packageVersion = '1.0.0',
  lockVersion = packageVersion,
  lockRootVersion = packageVersion,
  cargoVersion = packageVersion,
  cargoLockVersion = packageVersion,
  omitCargo = false,
  omitCargoLock = false,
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

  it('supports a non-mutating dry run', () => {
    const root = fixture({ packageVersion: '0.12.0' })

    const result = bumpVersion({ projectRoot: root, version: '1.0.0', dryRun: true })

    expect(result.dryRun).toBe(true)
    expect(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version).toBe('0.12.0')
    expect(readFileSync(join(root, 'src-tauri', 'Cargo.toml'), 'utf8')).toContain(
      'version = "0.12.0"',
    )
  })

  it('fails when a manifest pattern is missing or mismatched', () => {
    const missingCargo = fixture({ omitCargo: true })
    expect(() => bumpVersion({ projectRoot: missingCargo, version: '1.0.0' })).toThrow('Cargo.toml')

    const missingLock = fixture({ omitCargoLock: true })
    expect(() => bumpVersion({ projectRoot: missingLock, version: '1.0.0' })).toThrow('Cargo.lock')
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
