import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const LICENSE_FILE = /^(licen[cs]e|licence|copying)/i
const MIT_PATTERN =
  /Permission is hereby granted, free of charge,\s+to any\s+person obtaining a copy\s+of this software/i
const CARGO_OVERRIDES = {
  'dom_query@0.30.0': {
    license: 'MIT',
    source: 'https://github.com/niklak/dom_query',
  },
  'link-section@0.19.4': {
    license: 'Apache-2.0 OR MIT',
    source: 'https://github.com/mmastrac/linktime',
  },
  'swift-rs@1.0.9': {
    license: 'MIT OR Apache-2.0',
    source: 'https://github.com/Brendonovich/swift-rs',
  },
}
const ANDROID_METADATA = {
  'androidx.webkit:webkit': {
    license: 'Apache-2.0',
    source: 'https://developer.android.com/jetpack/androidx/releases/webkit',
  },
  'androidx.appcompat:appcompat': {
    license: 'Apache-2.0',
    source: 'https://developer.android.com/jetpack/androidx/releases/appcompat',
  },
  'androidx.activity:activity-ktx': {
    license: 'Apache-2.0',
    source: 'https://developer.android.com/jetpack/androidx/releases/activity',
  },
  'com.google.android.material:material': {
    license: 'Apache-2.0',
    source: 'https://github.com/material-components/material-components-android',
  },
  'androidx.lifecycle:lifecycle-process': {
    license: 'Apache-2.0',
    source: 'https://developer.android.com/jetpack/androidx/releases/lifecycle',
  },
  'androidx.work:work-runtime-ktx': {
    license: 'Apache-2.0',
    source: 'https://developer.android.com/jetpack/androidx/releases/work',
  },
  'com.squareup.okhttp3:okhttp': {
    license: 'Apache-2.0',
    source: 'https://square.github.io/okhttp/',
  },
}
const ANDROID_TRANSITIVE_NOTE =
  'Android transitive dependency versions are resolved by Gradle at build time and are not individually enumerated above. The declared dependencies and their transitive AndroidX, Material Components, Kotlin standard library, Kotlin coroutines and OkHttp/Okio libraries are Apache-2.0 licensed; the full Apache-2.0 text is included below.'

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

function walk(dir, depth = 0, limit = 3) {
  if (!existsSync(dir) || depth > limit) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return walk(full, depth + 1, limit)
    return [full]
  })
}

function licenseFiles(dir) {
  const top = readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && LICENSE_FILE.test(entry.name))
    .map((entry) => join(dir, entry.name))
  if (top.length > 0) return top
  return walk(dir, 0, 3).filter((path) => LICENSE_FILE.test(path.split('/').pop() ?? ''))
}

function normalizeText(text) {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim()
}

function sourceUrl(meta, pkg, npmName) {
  const repository = pkg.repository ?? meta.repository
  if (typeof repository === 'string') return repository.replace(/^git\+/, '').replace(/\.git$/, '')
  if (repository && typeof repository.url === 'string') {
    return repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
  }
  if (typeof pkg.homepage === 'string' && pkg.homepage) return pkg.homepage
  return `https://www.npmjs.com/package/${npmName}`
}

function createCollector() {
  const texts = new Map()
  function add(text, source) {
    const normalized = normalizeText(text)
    if (!normalized) return
    let entry = texts.get(normalized)
    if (!entry) {
      entry = { text: normalized, sources: new Set() }
      texts.set(normalized, entry)
    }
    entry.sources.add(source)
  }
  return { texts, add }
}

function collectJs(projectRoot, collector) {
  const lock = readJson(join(projectRoot, 'package-lock.json'))
  const rows = []
  for (const [path, meta] of Object.entries(lock.packages ?? {})) {
    if (!path.startsWith('node_modules/') || meta.dev === true || meta.link === true) continue
    const dir = join(projectRoot, path)
    if (!existsSync(dir)) throw new Error(`missing installed dependency: ${path}`)
    const pkg = readJson(join(dir, 'package.json'))
    const name = pkg.name ?? meta.name ?? path.replace(/^.*node_modules\//, '')
    const version = pkg.version ?? meta.version ?? ''
    const license = pkg.license ?? meta.license
    const key = `${name}@${version}`
    if (!license) throw new Error(`missing license metadata for JavaScript dependency: ${key}`)
    const files = licenseFiles(dir)
    for (const file of files) collector.add(readFileSync(file, 'utf8'), key)
    rows.push({
      name,
      version,
      license: typeof license === 'string' ? license : JSON.stringify(license),
      source: sourceUrl(meta, pkg, name),
      key,
    })
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
}

function registryDirs(cargoHome = process.env.CARGO_HOME ?? join(homedir(), '.cargo')) {
  const roots = []
  const srcRoot = join(cargoHome, 'registry', 'src')
  if (!existsSync(srcRoot)) return []
  for (const registry of readdirSync(srcRoot)) {
    const registryDir = join(srcRoot, registry)
    if (!statSync(registryDir).isDirectory()) continue
    for (const name of readdirSync(registryDir)) {
      roots.push({ base: name, dir: join(registryDir, name) })
    }
  }
  return roots
}

function parseCargoLock(lockText) {
  const packages = []
  const pattern =
    /\[\[package\]\]\r?\nname = "([^"]+)"\r?\nversion = "([^"]+)"(?:\r?\nsource = "([^"]+)")?/g
  let match
  while ((match = pattern.exec(lockText))) {
    if (match[1] === 'clytrade') continue
    packages.push({ name: match[1], version: match[2], source: match[3] ?? '' })
  }
  return packages
}

function cargoMetadata(dir) {
  const toml = readFileSync(join(dir, 'Cargo.toml'), 'utf8')
  const license = toml.match(/^license(?:-file)?\s*=\s*"([^"]*)"/m)?.[1]
  const licenseFile = toml.match(/^license-file\s*=\s*"([^"]*)"/m)?.[1]
  const authors = toml.match(/^authors\s*=\s*\[([^\]]*)\]/m)?.[1] ?? ''
  const repository = toml.match(/^repository\s*=\s*"([^"]*)"/m)?.[1]
  return { license, licenseFile, authors, repository }
}

function collectRust(projectRoot, collector, { cargoHome } = {}) {
  const lockText = readFileSync(join(projectRoot, 'src-tauri', 'Cargo.lock'), 'utf8')
  const packages = parseCargoLock(lockText)
  const exact = new Map()
  for (const entry of registryDirs(cargoHome)) exact.set(entry.base, entry.dir)
  const rows = []
  const missing = []
  for (const pkg of packages) {
    const key = `${pkg.name}@${pkg.version}`
    const override = CARGO_OVERRIDES[key]
    if (override) {
      rows.push({
        name: pkg.name,
        version: pkg.version,
        license: override.license,
        source: override.source,
        key,
      })
      continue
    }
    const dir = exact.get(`${pkg.name}-${pkg.version}`)
    if (!dir) {
      missing.push(key)
      continue
    }
    const meta = cargoMetadata(dir)
    if (!meta.license) {
      missing.push(`${key} (license metadata)`)
      continue
    }
    const files = licenseFiles(dir)
    for (const file of files) collector.add(readFileSync(file, 'utf8'), key)
    rows.push({
      name: pkg.name,
      version: pkg.version,
      license: meta.license,
      source: meta.repository ?? `https://crates.io/crates/${pkg.name}`,
      key,
      authors: meta.authors,
    })
  }
  if (missing.length > 0) {
    const sample = missing.slice(0, 5).join(', ')
    const suffix = missing.length > 5 ? ` and ${missing.length - 5} more` : ''
    const resolvedCargoHome = cargoHome ?? process.env.CARGO_HOME ?? join(homedir(), '.cargo')
    throw new Error(
      `Missing exact Cargo source or license metadata for ${missing.length} crate(s): ${sample}${suffix}. Populate ${join(resolvedCargoHome, 'registry', 'src')} with 'cargo fetch --locked' or add a curated override in scripts/generate-notices.mjs.`,
    )
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name) || a.version.localeCompare(b.version))
}

function collectAndroid(projectRoot) {
  const gradle = readFileSync(
    join(projectRoot, 'src-tauri', 'gen', 'android', 'app', 'build.gradle.kts'),
    'utf8',
  )
  const rows = []
  const pattern = /^\s*implementation\("([^":]+):([^":]+):([^"]+)"\)/gm
  let match
  while ((match = pattern.exec(gradle))) {
    const [, group, artifact, version] = match
    const name = `${group}:${artifact}`
    const metadata = ANDROID_METADATA[name]
    if (!metadata) {
      throw new Error(
        `Missing curated Android license metadata for ${name}:${version} in scripts/generate-notices.mjs.`,
      )
    }
    rows.push({
      name,
      version,
      license: metadata.license,
      source: metadata.source,
      key: `${name}@${version}`,
    })
  }
  return rows
}

function canonicalTexts(allTexts) {
  const list = [...allTexts]
  function find(predicate) {
    return list.find(predicate)
  }
  function fromMarker(marker, prefix) {
    const found = find((text) => text.includes(marker))
    if (!found) return null
    const index = found.indexOf(marker)
    return `${prefix}${found.slice(index)}`
  }
  const mitBody = list
    .filter((text) => !/SIL OPEN FONT LICENSE|Font Software/.test(text))
    .map((text) => {
      const match = MIT_PATTERN.exec(text)
      return match?.index === undefined ? null : text.slice(match.index)
    })
    .filter(Boolean)
    .sort((a, b) => a.length - b.length || a.localeCompare(b))[0]
  const mit = mitBody ? `MIT License\n\nCopyright (c) the respective authors\n\n${mitBody}` : null
  const apache = fromMarker('Apache License\n', '')
  const bsd3 = fromMarker(
    'Redistribution and use in source and binary forms',
    'BSD 3-Clause License\n\nCopyright (c) the respective authors\n\n',
  )
  const bsd2Body = list.find(
    (text) =>
      text.includes('Redistribution and use in source and binary forms') &&
      !text.includes('Neither the name'),
  )
  const bsd2 = bsd2Body
    ? `BSD 2-Clause License\n\nCopyright (c) the respective authors\n\n${bsd2Body.slice(
        bsd2Body.indexOf('Redistribution and use in source and binary forms'),
      )}`
    : null
  const isc = fromMarker(
    'Permission to use, copy, modify, and/or distribute this software',
    'ISC License\n\nCopyright (c) the respective authors\n\n',
  )
  const zlib = fromMarker("This software is provided 'as-is'", '')
  const mpl = fromMarker('Mozilla Public License Version 2.0', '')
  const unlicense = fromMarker(
    'This is free and unencumbered software released into the public domain',
    '',
  )
  const unicode =
    fromMarker('UNICODE LICENSE V3', '') ?? fromMarker('UNICODE, INC. LICENSE AGREEMENT', '')
  return {
    'Apache-2.0': apache,
    'BSD-2-Clause': bsd2,
    'BSD-3-Clause': bsd3,
    ISC: isc,
    MIT: mit,
    'MPL-2.0': mpl,
    Unlicense: unlicense,
    'Unicode-3.0': unicode,
    Zlib: zlib,
  }
}

function licenseTokens(expression) {
  return expression
    .replace(/[()]/g, ' ')
    .split(/\s+(?:OR|AND|WITH)\s+|\s*\/\s*/)
    .map((token) => token.replace(/\s+/g, ' ').trim())
    .filter((token) => /^[A-Za-z0-9.+-]+$/.test(token))
}

function addMissingLicenseTexts(jsRows, rustRows, androidRows, collector) {
  const canonical = canonicalTexts([...collector.texts.keys()])
  for (const row of [...jsRows, ...rustRows, ...androidRows]) {
    if (!row.license) continue
    const tokens = [...new Set(licenseTokens(row.license))]
    const existing = [...collector.texts.entries()].filter(([, entry]) =>
      entry.sources.has(row.key),
    )
    for (const token of tokens) {
      const text = canonical[token]
      if (!text) continue
      const hasText =
        existing.length > 0 &&
        (token === 'MIT'
          ? existing.some(
              ([, entry]) =>
                !/SIL OPEN FONT LICENSE|Font Software/.test(entry.text) &&
                MIT_PATTERN.test(entry.text),
            )
          : token === 'Apache-2.0'
            ? existing.some(
                ([, entry]) =>
                  entry.text.includes('Apache License') && entry.text.includes('Version 2.0'),
              )
            : existing.some(([, entry]) => entry.text.includes(text.slice(0, 80))))
      if (!hasText) collector.add(text, row.key)
    }
  }
  return canonical
}

function renderMarkdown({ jsRows, rustRows, androidRows, texts }) {
  const lines = [
    '# Third-party notices',
    '',
    'ClyTrade is licensed under GPL-3.0-only. See `LICENSE` for the full license.',
    '',
    'This product bundles the following third-party software and fonts. Full license texts are included below.',
    '',
    '## JavaScript dependencies',
    '',
    '| Package | Version | License | Source |',
    '| --- | --- | --- | --- |',
  ]
  for (const row of jsRows) {
    lines.push(
      `| ${row.name} | ${row.version} | ${row.license.replace(/\|/g, '\\|')} | ${row.source.replace(/\|/g, '\\|')} |`,
    )
  }
  lines.push(
    '',
    '## Native Rust dependencies',
    '',
    '| Crate | Version | License | Source |',
    '| --- | --- | --- | --- |',
  )
  for (const row of rustRows) {
    lines.push(
      `| ${row.name} | ${row.version} | ${row.license.replace(/\|/g, '\\|')} | ${row.source.replace(/\|/g, '\\|')} |`,
    )
  }
  lines.push(
    '',
    '## Android dependencies',
    '',
    '| Package | Version | License | Source |',
    '| --- | --- | --- | --- |',
  )
  for (const row of androidRows) {
    lines.push(
      `| ${row.name} | ${row.version} | ${row.license.replace(/\|/g, '\\|')} | ${row.source.replace(/\|/g, '\\|')} |`,
    )
  }
  lines.push('', ANDROID_TRANSITIVE_NOTE, '', '## License texts', '')
  const entries = [...texts.values()].sort((a, b) => {
    const aKey = [...a.sources].sort()[0] ?? ''
    const bKey = [...b.sources].sort()[0] ?? ''
    return aKey.localeCompare(bKey) || a.text.localeCompare(b.text)
  })
  entries.forEach((entry, index) => {
    lines.push(`### License text ${index + 1}`, '')
    lines.push(`Applies to: ${[...entry.sources].sort().join(', ')}`, '')
    let fence = '```'
    while (entry.text.includes(fence)) fence += '`'
    lines.push(`${fence}text`, entry.text, fence, '')
  })
  return `${lines.join('\n').trimEnd()}\n`
}

function renderPlain({ jsRows, rustRows, androidRows, texts }) {
  const lines = [
    'ClyTrade third-party notices',
    '',
    'ClyTrade is licensed under GPL-3.0-only. See LICENSE for the full license.',
    '',
    'Bundled JavaScript dependencies:',
  ]
  for (const row of jsRows) {
    lines.push(`- ${row.name} ${row.version} (${row.license}) - ${row.source}`)
  }
  lines.push('', 'Bundled native Rust dependencies:')
  for (const row of rustRows) {
    lines.push(`- ${row.name} ${row.version} (${row.license}) - ${row.source}`)
  }
  lines.push('', 'Android dependencies:')
  for (const row of androidRows) {
    lines.push(`- ${row.name} ${row.version} (${row.license}) - ${row.source}`)
  }
  lines.push('', ANDROID_TRANSITIVE_NOTE, '', 'LICENSE TEXTS', '')
  const entries = [...texts.values()].sort((a, b) => {
    const aKey = [...a.sources].sort()[0] ?? ''
    const bKey = [...b.sources].sort()[0] ?? ''
    return aKey.localeCompare(bKey) || a.text.localeCompare(b.text)
  })
  entries.forEach((entry, index) => {
    lines.push(`===== License text ${index + 1} =====`, '')
    lines.push(`Applies to: ${[...entry.sources].sort().join(', ')}`, '')
    lines.push(entry.text, '')
  })
  return `${lines.join('\n').trimEnd()}\n`
}

export function generateNotices({ projectRoot = root, cargoHome } = {}) {
  const collector = createCollector()
  const jsRows = collectJs(projectRoot, collector)
  const rustRows = collectRust(projectRoot, collector, { cargoHome })
  const androidRows = collectAndroid(projectRoot)
  addMissingLicenseTexts(jsRows, rustRows, androidRows, collector)
  const markdown = renderMarkdown({
    jsRows,
    rustRows,
    androidRows,
    texts: collector.texts,
  })
  const plain = renderPlain({
    jsRows,
    rustRows,
    androidRows,
    texts: collector.texts,
  })
  writeFileSync(join(projectRoot, 'THIRD_PARTY_NOTICES.md'), markdown)
  writeFileSync(join(projectRoot, 'public', 'third-party-notices.txt'), plain)
  return {
    jsPackages: jsRows.length,
    rustPackages: rustRows.length,
    androidPackages: androidRows.length,
    licenseTexts: collector.texts.size,
  }
}

function main() {
  const result = generateNotices()
  console.log(
    `wrote notices for ${result.jsPackages} JS, ${result.rustPackages} Rust and ${result.androidPackages} Android dependencies (${result.licenseTexts} license texts)`,
  )
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url

if (isMain) {
  try {
    main()
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
