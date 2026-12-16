import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { collectArtifacts } from './collect-artifacts.mjs'

const roots = []

function fixture(version = '1.2.3') {
  const root = mkdtempSync(join(tmpdir(), 'clytrade-artifacts-'))
  roots.push(root)
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'clytrade', version }))
  return root
}

function write(path, content = 'binary') {
  mkdirSync(join(path, '..'), { recursive: true })
  writeFileSync(path, content)
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('collect-artifacts', () => {
  it('collects exact Windows portable and setup names from the tag', () => {
    const root = fixture()
    write(join(root, 'src-tauri', 'target', 'release', 'ClyTrade.exe'))
    write(
      join(
        root,
        'src-tauri',
        'target',
        'release',
        'bundle',
        'nsis',
        'ClyTrade_1.2.3_x64-setup.exe',
      ),
    )

    const names = collectArtifacts({ projectRoot: root, platform: 'windows', tag: 'v1.2.3' })

    expect(names.sort()).toEqual([
      'release/ClyTrade-v1.2.3-windows-x64-setup.exe',
      'release/ClyTrade-v1.2.3-windows-x64.exe',
    ])
    expect(readdirSync(join(root, 'release')).sort()).toEqual([
      'ClyTrade-v1.2.3-windows-x64-setup.exe',
      'ClyTrade-v1.2.3-windows-x64.exe',
    ])
  })

  it('fails on missing, stale or multiple Windows setup files', () => {
    const root = fixture()
    write(join(root, 'src-tauri', 'target', 'release', 'ClyTrade.exe'))
    const nsis = join(root, 'src-tauri', 'target', 'release', 'bundle', 'nsis')
    expect(() => collectArtifacts({ projectRoot: root, platform: 'windows' })).toThrow(
      'no NSIS setup executable',
    )

    write(join(nsis, 'ClyTrade_1.1.0_x64-setup.exe'))
    expect(() => collectArtifacts({ projectRoot: root, platform: 'windows' })).toThrow(
      'expected NSIS setup ClyTrade_1.2.3_x64-setup.exe',
    )

    rmSync(join(nsis, 'ClyTrade_1.1.0_x64-setup.exe'))
    write(join(nsis, 'ClyTrade_1.2.3_x64-setup.exe'))
    write(join(nsis, 'nested', 'ClyTrade_1.2.3_x64-setup.exe'))
    expect(() => collectArtifacts({ projectRoot: root, platform: 'windows' })).toThrow(
      'expected one NSIS setup executable',
    )
  })

  it('fails when the Windows portable executable is missing', () => {
    const root = fixture()
    write(
      join(
        root,
        'src-tauri',
        'target',
        'release',
        'bundle',
        'nsis',
        'ClyTrade_1.2.3_x64-setup.exe',
      ),
    )

    expect(() => collectArtifacts({ projectRoot: root, platform: 'windows' })).toThrow('missing')
  })

  it('collects only the release universal Android APK and ignores debug and split APKs', () => {
    const root = fixture()
    const output = join(root, 'src-tauri', 'gen', 'android', 'app', 'build', 'outputs', 'apk')
    write(join(output, 'debug', 'app-universal-debug.apk'))
    write(join(output, 'arm64', 'release', 'app-arm64-release.apk'))
    write(join(output, 'universal', 'release', 'app-universal-release.apk'))

    const names = collectArtifacts({ projectRoot: root, platform: 'android' })

    expect(names).toEqual(['release/ClyTrade-v1.2.3-android-universal.apk'])
    expect(readdirSync(join(root, 'release'))).toEqual(['ClyTrade-v1.2.3-android-universal.apk'])
  })

  it('fails when the Android universal release APK is missing or duplicated', () => {
    const root = fixture()
    const output = join(root, 'src-tauri', 'gen', 'android', 'app', 'build', 'outputs', 'apk')
    write(join(output, 'debug', 'app-universal-debug.apk'))
    expect(() => collectArtifacts({ projectRoot: root, platform: 'android' })).toThrow(
      'no release universal APK',
    )

    write(join(output, 'universal', 'release', 'app-universal-release.apk'))
    write(join(output, 'other', 'release', 'app-universal-release.apk'))
    expect(() => collectArtifacts({ projectRoot: root, platform: 'android' })).toThrow(
      'expected one release universal APK',
    )
  })

  it('ignores ambient release tag environment for fixture project roots', () => {
    const root = fixture()
    const output = join(root, 'src-tauri', 'gen', 'android', 'app', 'build', 'outputs', 'apk')
    write(join(output, 'universal', 'release', 'app-universal-release.apk'))
    const previousRef = process.env.GITHUB_REF_NAME
    const previousTag = process.env.RELEASE_TAG
    process.env.GITHUB_REF_NAME = 'v1.0.0'
    process.env.RELEASE_TAG = 'v1.0.0'
    try {
      expect(collectArtifacts({ projectRoot: root, platform: 'android' })).toEqual([
        'release/ClyTrade-v1.2.3-android-universal.apk',
      ])
    } finally {
      if (previousRef === undefined) delete process.env.GITHUB_REF_NAME
      else process.env.GITHUB_REF_NAME = previousRef
      if (previousTag === undefined) delete process.env.RELEASE_TAG
      else process.env.RELEASE_TAG = previousTag
    }
  })

  it('rejects a tag that does not match package.json', () => {
    const root = fixture()
    expect(() =>
      collectArtifacts({ projectRoot: root, platform: 'android', tag: 'v9.9.9' }),
    ).toThrow('expected tag v1.2.3')
  })

  it('returns the destination path when collecting into a custom outDir', () => {
    const root = fixture()
    const output = join(root, 'src-tauri', 'gen', 'android', 'app', 'build', 'outputs', 'apk')
    write(join(output, 'universal', 'release', 'app-universal-release.apk'))
    const outDir = join(root, 'collected')

    const names = collectArtifacts({ projectRoot: root, platform: 'android', outDir })

    expect(names).toEqual([join(outDir, 'ClyTrade-v1.2.3-android-universal.apk')])
    expect(readdirSync(outDir)).toEqual(['ClyTrade-v1.2.3-android-universal.apk'])
  })
})
