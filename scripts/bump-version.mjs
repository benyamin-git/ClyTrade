import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { changelogSection } from './check-changelog.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function packageVersion(packageJson) {
  return JSON.parse(packageJson).version
}

function cargoPackageVersion(cargo) {
  const start = cargo.indexOf('[package]')
  if (start === -1) throw new Error('Cargo.toml is missing [package]')
  const nextHeader = cargo.indexOf('\n[', start + 1)
  const end = nextHeader === -1 ? cargo.length : nextHeader
  const section = cargo.slice(start, end)
  const match = section.match(/^version = "([^"]*)"/m)
  if (!match) throw new Error('Cargo.toml [package] has no version line')
  return match[1]
}

function cargoLockVersion(lock) {
  const match = lock.match(/\[\[package\]\]\r?\nname = "clytrade"\r?\nversion = "([^"]*)"/)
  if (!match) throw new Error('Cargo.lock has no clytrade package entry')
  return match[1]
}

function updateCargo(cargo, version) {
  const start = cargo.indexOf('[package]')
  if (start === -1) throw new Error('Cargo.toml is missing [package]')
  const nextHeader = cargo.indexOf('\n[', start + 1)
  const end = nextHeader === -1 ? cargo.length : nextHeader
  const section = cargo.slice(start, end)
  if (!/^version = "[^"]*"/m.test(section)) {
    throw new Error('Cargo.toml [package] has no version line')
  }
  const updatedSection = section.replace(/^version = "[^"]*"/m, `version = "${version}"`)
  return cargo.slice(0, start) + updatedSection + cargo.slice(end)
}

function updateCargoLock(lock, version) {
  const pattern = /(\[\[package\]\]\r?\nname = "clytrade"\r?\nversion = ")[^"]*(")/
  if (!pattern.test(lock)) throw new Error('Cargo.lock has no clytrade package entry')
  return lock.replace(pattern, `$1${version}$2`)
}

function readManifests(projectRoot) {
  const paths = {
    package: join(projectRoot, 'package.json'),
    packageLock: join(projectRoot, 'package-lock.json'),
    cargo: join(projectRoot, 'src-tauri', 'Cargo.toml'),
    cargoLock: join(projectRoot, 'src-tauri', 'Cargo.lock'),
    readme: join(projectRoot, 'README.md'),
    changelog: join(projectRoot, 'CHANGELOG.md'),
  }
  const readmeFaPath = join(projectRoot, 'README.fa.md')
  if (existsSync(readmeFaPath)) paths.readmeFa = readmeFaPath
  for (const [name, file] of Object.entries(paths)) {
    if (!existsSync(file)) throw new Error(`Missing ${name} manifest: ${file}`)
  }
  const packageJson = readFileSync(paths.package, 'utf8')
  const packageLockJson = readFileSync(paths.packageLock, 'utf8')
  const cargo = readFileSync(paths.cargo, 'utf8')
  const cargoLock = readFileSync(paths.cargoLock, 'utf8')
  const readme = readFileSync(paths.readme, 'utf8')
  const readmeFa = paths.readmeFa ? readFileSync(paths.readmeFa, 'utf8') : null
  const changelog = readFileSync(paths.changelog, 'utf8')

  const pkg = JSON.parse(packageJson)
  const lock = JSON.parse(packageLockJson)
  if (!lock.packages || !lock.packages['']) {
    throw new Error('package-lock.json is missing the root package entry')
  }
  const versions = {
    package: pkg.version,
    packageLock: lock.version,
    packageLockRoot: lock.packages[''].version,
    cargo: cargoPackageVersion(cargo),
    cargoLock: cargoLockVersion(cargoLock),
  }
  return {
    paths,
    packageJson,
    packageLockJson,
    cargo,
    cargoLock,
    readme,
    readmeFa,
    changelog,
    pkg,
    lock,
    versions,
  }
}

function assertCleanTree(projectRoot) {
  let status
  try {
    status = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
  } catch {
    return
  }
  if (status.trim() !== '') {
    throw new Error('Working tree has uncommitted changes. Commit or pass --allow-dirty.')
  }
}

function readmeProblem(readme, version) {
  const expected = [
    `ClyTrade-v${version}-windows-x64.exe`,
    `ClyTrade-v${version}-windows-x64-setup.exe`,
    `ClyTrade-v${version}-android-universal.apk`,
  ]
  for (const artifact of expected) {
    if (!readme.includes(artifact)) return `missing ${artifact}`
  }
  if (!readme.includes(version)) return `missing version ${version}`
  const artifactVersions = [
    ...readme.matchAll(
      /ClyTrade-v([0-9A-Za-z][0-9A-Za-z.-]*?)-(?:windows-x64(?:-setup)?\.exe|android-universal\.apk)/g,
    ),
  ].map((match) => match[1])
  for (const referenced of artifactVersions) {
    if (referenced !== version) return `stale artifact version v${referenced}`
  }
  const downloadTags = [...readme.matchAll(/releases\/download\/v([^/]+)\//g)].map(
    (match) => match[1],
  )
  for (const tag of downloadTags) {
    if (tag !== version) return `stale download tag v${tag}`
  }
  return null
}

function verifyReadme(readme, version, name = 'README.md') {
  const problem = readmeProblem(readme, version)
  if (problem) throw new Error(`${name} is not current for ${version}: ${problem}`)
}

function verifyReadmeDocs(manifests, version) {
  verifyReadme(manifests.readme, version)
  if (manifests.readmeFa !== null) verifyReadme(manifests.readmeFa, version, 'README.fa.md')
}

function verifyChangelog(changelog, version) {
  if (!changelogSection(changelog, version)) {
    throw new Error(`CHANGELOG.md is missing a non-empty ## [${version}] section`)
  }
}

function verifyDocs(manifests, version) {
  verifyReadmeDocs(manifests, version)
  verifyChangelog(manifests.changelog, version)
}

function updateReadme(readme, previousVersion, version) {
  if (previousVersion === version) return readme
  return readme.split(previousVersion).join(version)
}

function updateChangelog(changelog, previousVersion, version) {
  let updated = changelog
  if (previousVersion !== version) {
    const comparePattern = new RegExp(
      `^(\\[Unreleased\\]:.*\\/compare\\/)v${escapeRegExp(previousVersion)}(\\.\\.\\.HEAD)$`,
      'm',
    )
    updated = updated.replace(comparePattern, `$1v${version}$2`)
  }
  if (!new RegExp(`^\\[${escapeRegExp(version)}\\]:`, 'm').test(updated)) {
    const compare = updated.match(/^\[Unreleased\]:\s+(\S+)\/compare\//m)
    const release = updated.match(/^\[[^\]]+\]:\s+(\S+)\/releases\/tag\/v[^\s]+$/m)
    const base = compare?.[1] ?? release?.[1] ?? 'https://github.com/benyamin-git/ClyTrade'
    const link = `[${version}]: ${base}/releases/tag/v${version}`
    if (/^\[Unreleased\]:.*$/m.test(updated)) {
      updated = updated.replace(/^\[Unreleased\]:.*$/m, (line) => `${line}\n${link}`)
    } else {
      updated = `${updated.trimEnd()}\n${link}\n`
    }
  }
  return updated
}

function buildUpdated(manifests, version) {
  const previousVersion = manifests.versions.package
  const pkg = { ...manifests.pkg, version }
  const lock = {
    ...manifests.lock,
    version,
    packages: {
      ...manifests.lock.packages,
      '': { ...manifests.lock.packages[''], version },
    },
  }
  return {
    packageJson: `${JSON.stringify(pkg, null, 2)}\n`,
    packageLockJson: `${JSON.stringify(lock, null, 2)}\n`,
    cargo: updateCargo(manifests.cargo, version),
    cargoLock: updateCargoLock(manifests.cargoLock, version),
    readme: updateReadme(manifests.readme, previousVersion, version),
    readmeFa:
      manifests.readmeFa === null
        ? null
        : updateReadme(manifests.readmeFa, previousVersion, version),
    changelog: updateChangelog(manifests.changelog, previousVersion, version),
  }
}

function verifyManifests(projectRoot, version) {
  const manifests = readManifests(projectRoot)
  const mismatched = Object.entries(manifests.versions).filter(([, value]) => value !== version)
  if (mismatched.length > 0) {
    throw new Error(
      `Version mismatch for ${version}: ${mismatched
        .map(([name, value]) => `${name}=${value}`)
        .join(', ')}`,
    )
  }
  return manifests
}

export function bumpVersion({
  projectRoot = root,
  version: requestedVersion,
  check = false,
  dryRun = false,
  allowDirty = false,
} = {}) {
  const currentPackage = readManifests(projectRoot)
  const version = requestedVersion ?? currentPackage.versions.package
  if (!version || !SEMVER.test(version)) {
    throw new Error(`Invalid semver version: ${version ?? ''}`)
  }
  if (check) {
    const manifests = verifyManifests(projectRoot, version)
    verifyDocs(manifests, version)
    return { version, check: true, dryRun: false, changedFiles: [] }
  }
  if (!allowDirty && !dryRun) assertCleanTree(projectRoot)
  const updated = buildUpdated(currentPackage, version)
  verifyUpdatedVersions(currentPackage, updated, version)
  if (dryRun) {
    return {
      version,
      check: false,
      dryRun: true,
      changedFiles: Object.keys(currentPackage.paths),
    }
  }
  writeFileSync(currentPackage.paths.package, updated.packageJson)
  writeFileSync(currentPackage.paths.packageLock, updated.packageLockJson)
  writeFileSync(currentPackage.paths.cargo, updated.cargo)
  writeFileSync(currentPackage.paths.cargoLock, updated.cargoLock)
  writeFileSync(currentPackage.paths.readme, updated.readme)
  if (currentPackage.paths.readmeFa) {
    writeFileSync(currentPackage.paths.readmeFa, updated.readmeFa)
  }
  writeFileSync(currentPackage.paths.changelog, updated.changelog)
  const verified = readManifests(projectRoot)
  const mismatched = Object.entries(verified.versions).filter(([, value]) => value !== version)
  if (mismatched.length > 0) {
    throw new Error(
      `Version update verification failed: ${mismatched
        .map(([name, value]) => `${name}=${value}`)
        .join(', ')}`,
    )
  }
  verifyDocs(verified, version)
  return {
    version,
    check: false,
    dryRun: false,
    changedFiles: Object.keys(currentPackage.paths),
  }
}

function verifyUpdatedVersions(_manifests, updated, version) {
  const mismatched = []
  if (JSON.parse(updated.packageJson).version !== version) mismatched.push('package.json')
  const lock = JSON.parse(updated.packageLockJson)
  if (lock.version !== version || lock.packages['']?.version !== version) {
    mismatched.push('package-lock.json')
  }
  try {
    if (cargoPackageVersion(updated.cargo) !== version) mismatched.push('Cargo.toml')
  } catch {
    mismatched.push('Cargo.toml')
  }
  try {
    if (cargoLockVersion(updated.cargoLock) !== version) mismatched.push('Cargo.lock')
  } catch {
    mismatched.push('Cargo.lock')
  }
  verifyReadme(updated.readme, version)
  if (updated.readmeFa !== null) verifyReadme(updated.readmeFa, version, 'README.fa.md')
  verifyChangelog(updated.changelog, version)
  if (mismatched.length > 0) {
    throw new Error(`Version update would not match ${mismatched.join(', ')}`)
  }
  return { mismatched }
}

function main() {
  const args = process.argv.slice(2)
  const version = args.find((arg) => !arg.startsWith('--'))
  const check = args.includes('--check')
  const dryRun = args.includes('--dry-run')
  const allowDirty = args.includes('--allow-dirty')
  const result = bumpVersion({ version, check, dryRun, allowDirty })
  if (result.check) {
    console.log(`Versions verified for ${result.version}.`)
    return
  }
  if (result.dryRun) {
    console.log(`Dry run: would set ${result.version} in every manifest and README/CHANGELOG.`)
    return
  }
  console.log(`Version set to ${result.version}.`)
  console.log(
    `Next: git commit, then git tag v${result.version} and push to trigger the release workflow.`,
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

export { packageVersion }
