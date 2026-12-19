import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { generateChecksums } from './generate-checksums.mjs'

const roots = []

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'clytrade-checksums-'))
  roots.push(root)
  const releaseDir = join(root, 'release')
  mkdirSync(releaseDir, { recursive: true })
  writeFileSync(join(releaseDir, 'ClyTrade-v1.2.3-windows-x64.exe'), 'windows-portable')
  writeFileSync(join(releaseDir, 'ClyTrade-v1.2.3-windows-x64-setup.exe'), 'windows-setup')
  writeFileSync(join(releaseDir, 'ClyTrade-v1.2.3-android-universal.apk'), 'android-apk')
  return { root, releaseDir }
}

function sha256(text) {
  return createHash('sha256').update(text).digest('hex')
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('generate-checksums', () => {
  it('writes sorted SHA-256 sums for every artifact in the release directory', () => {
    const { root, releaseDir } = fixture()
    const result = generateChecksums({ projectRoot: root })

    expect(result.entries).toEqual([
      'ClyTrade-v1.2.3-android-universal.apk',
      'ClyTrade-v1.2.3-windows-x64-setup.exe',
      'ClyTrade-v1.2.3-windows-x64.exe',
    ])
    const contents = readFileSync(join(releaseDir, 'SHA256SUMS'), 'utf8')
    expect(contents).toBe(
      [
        `${sha256('android-apk')}  ClyTrade-v1.2.3-android-universal.apk`,
        `${sha256('windows-setup')}  ClyTrade-v1.2.3-windows-x64-setup.exe`,
        `${sha256('windows-portable')}  ClyTrade-v1.2.3-windows-x64.exe`,
      ].join('\n') + '\n',
    )
  })

  it('does not include an existing checksum file and supports a custom output', () => {
    const { root, releaseDir } = fixture()
    writeFileSync(join(releaseDir, 'SHA256SUMS'), 'stale')
    const output = join(root, 'custom-checksums.txt')
    generateChecksums({ projectRoot: root, releaseDir, output })

    expect(readFileSync(output, 'utf8')).not.toContain('SHA256SUMS')
    expect(readFileSync(output, 'utf8').trim().split('\n')).toHaveLength(3)
  })

  it('fails when the release directory is missing or empty', () => {
    const root = mkdtempSync(join(tmpdir(), 'clytrade-checksums-empty-'))
    roots.push(root)
    expect(() => generateChecksums({ projectRoot: root })).toThrow('missing release directory')

    const { root: emptyRoot } = fixture()
    const releaseDir = join(emptyRoot, 'release')
    for (const name of [
      'ClyTrade-v1.2.3-windows-x64.exe',
      'ClyTrade-v1.2.3-windows-x64-setup.exe',
      'ClyTrade-v1.2.3-android-universal.apk',
    ]) {
      rmSync(join(releaseDir, name))
    }
    expect(() => generateChecksums({ projectRoot: emptyRoot })).toThrow('no release artifacts')
  })
})
