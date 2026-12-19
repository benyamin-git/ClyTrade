import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { generateNotices } from './generate-notices.mjs'

const roots = []

const MIT_LICENSE = `MIT License

Copyright (c) 2026 Example Author

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`

const OFL_LICENSE = `SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007

Permission is hereby granted, free of charge, to any person obtaining a copy
of the Font Software, to use, study, copy, merge, embed, modify, redistribute,
and sell modified and unmodified copies of the Font Software, subject to the
following conditions.`

function cargoLock(...packages) {
  return [
    'version = 3',
    '',
    '[[package]]',
    'name = "clytrade"',
    'version = "1.0.0"',
    '',
    ...packages.flatMap(([name, version]) => [
      '[[package]]',
      `name = "${name}"`,
      `version = "${version}"`,
      'source = "registry+https://github.com/rust-lang/crates.io-index"',
      '',
    ]),
  ].join('\n')
}

function fixture({
  jsPackages = [],
  lock = cargoLock(),
  gradle = 'dependencies {\n    implementation("androidx.webkit:webkit:1.14.0")\n}\n',
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'clytrade-notices-'))
  roots.push(root)
  mkdirSync(join(root, 'public'), { recursive: true })
  mkdirSync(join(root, 'src-tauri', 'gen', 'android', 'app'), { recursive: true })
  const packages = { '': { name: 'fixture', version: '1.0.0' } }
  for (const pkg of jsPackages) {
    const path = `node_modules/${pkg.name}`
    packages[path] = { version: pkg.version, license: pkg.license, dev: pkg.dev ?? false }
    mkdirSync(join(root, path), { recursive: true })
    writeFileSync(
      join(root, path, 'package.json'),
      JSON.stringify({ name: pkg.name, version: pkg.version, license: pkg.license }),
    )
    if (pkg.licenseText) writeFileSync(join(root, path, 'LICENSE'), pkg.licenseText)
  }
  writeFileSync(join(root, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages }))
  writeFileSync(join(root, 'src-tauri', 'Cargo.lock'), lock)
  writeFileSync(join(root, 'src-tauri', 'gen', 'android', 'app', 'build.gradle.kts'), gradle)
  return root
}

function cargoHomeWithCrate(crate, version, license = 'MIT') {
  const cargoHome = mkdtempSync(join(tmpdir(), 'clytrade-cargo-'))
  roots.push(cargoHome)
  const dir = join(cargoHome, 'registry', 'src', 'index.crates.io-test', `${crate}-${version}`)
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, 'Cargo.toml'),
    `[package]\nname = "${crate}"\nversion = "${version}"\nlicense = "${license}"\nrepository = "https://example.test/${crate}"\n`,
  )
  writeFileSync(join(dir, 'LICENSE'), MIT_LICENSE)
  return cargoHome
}

function licenseBlocks(markdown) {
  return markdown.split(/^### License text \d+\n/m).slice(1)
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('generate-notices', () => {
  it('fails loudly when the exact Cargo crate source is absent', () => {
    const root = fixture({ lock: cargoLock(['demo', '1.0.0']) })
    const cargoHome = mkdtempSync(join(tmpdir(), 'clytrade-cargo-empty-'))
    roots.push(cargoHome)

    expect(() => generateNotices({ projectRoot: root, cargoHome })).toThrow(
      /Missing exact Cargo source or license metadata for 1 crate\(s\): demo@1\.0\.0/,
    )
    expect(existsSync(join(root, 'THIRD_PARTY_NOTICES.md'))).toBe(false)
  })

  it('does not borrow metadata from a different cached crate version', () => {
    const root = fixture({ lock: cargoLock(['demo', '1.0.0']) })
    const cargoHome = cargoHomeWithCrate('demo', '0.9.0')

    expect(() => generateNotices({ projectRoot: root, cargoHome })).toThrow(/demo@1\.0\.0/)
  })

  it('uses curated metadata overrides without requiring a local crate cache', () => {
    const root = fixture({
      jsPackages: [{ name: 'mit-dep', version: '1.0.0', license: 'MIT' }],
      lock: cargoLock(['link-section', '0.19.4']),
    })
    const cargoHome = mkdtempSync(join(tmpdir(), 'clytrade-cargo-empty-'))
    roots.push(cargoHome)

    const result = generateNotices({ projectRoot: root, cargoHome })
    expect(result.rustPackages).toBe(1)
    expect(readFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8')).toContain(
      '| link-section | 0.19.4 | Apache-2.0 OR MIT | https://github.com/mmastrac/linktime |',
    )
  })

  it('fails loudly for an Android dependency without curated metadata', () => {
    const root = fixture({
      jsPackages: [{ name: 'mit-dep', version: '1.0.0', license: 'MIT', licenseText: MIT_LICENSE }],
      gradle: 'dependencies {\n    implementation("com.example:unknown:1.0.0")\n}\n',
    })

    expect(() => generateNotices({ projectRoot: root })).toThrow(
      /Missing curated Android license metadata for com\.example:unknown:1\.0\.0/,
    )
  })

  it('selects a real MIT text instead of the OFL font license for missing MIT files', () => {
    const root = fixture({
      jsPackages: [
        { name: 'font-dep', version: '1.0.0', license: 'OFL-1.1', licenseText: OFL_LICENSE },
        { name: 'real-mit', version: '1.0.0', license: 'MIT', licenseText: MIT_LICENSE },
        { name: 'mit-pkg', version: '1.0.0', license: 'MIT' },
      ],
    })

    generateNotices({ projectRoot: root })
    const markdown = readFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8')
    const block = licenseBlocks(markdown).find((entry) => entry.includes('mit-pkg@1.0.0'))
    expect(block).toMatch(/copy\s+of this software/)
    expect(block).not.toContain('Font Software')
  })

  it('writes Rust and Android metadata with the transitive Android limitation', () => {
    const root = fixture({
      jsPackages: [{ name: 'mit-dep', version: '1.0.0', license: 'MIT', licenseText: MIT_LICENSE }],
      lock: cargoLock(['demo', '1.0.0']),
    })
    const cargoHome = cargoHomeWithCrate('demo', '1.0.0')

    const result = generateNotices({ projectRoot: root, cargoHome })
    expect(result.rustPackages).toBe(1)
    expect(result.androidPackages).toBe(1)
    const markdown = readFileSync(join(root, 'THIRD_PARTY_NOTICES.md'), 'utf8')
    expect(markdown).toContain('| demo | 1.0.0 | MIT | https://example.test/demo |')
    expect(markdown).toContain(
      '| androidx.webkit:webkit | 1.14.0 | Apache-2.0 | https://developer.android.com/jetpack/androidx/releases/webkit |',
    )
    expect(markdown).toContain(
      'Android transitive dependency versions are resolved by Gradle at build time and are not individually enumerated above.',
    )
  })
})
