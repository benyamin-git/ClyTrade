import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/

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
  }
  for (const [name, file] of Object.entries(paths)) {
    if (!existsSync(file)) throw new Error(`Missing ${name} manifest: ${file}`)
  }
  const packageJson = readFileSync(paths.package, 'utf8')
  const packageLockJson = readFileSync(paths.packageLock, 'utf8')
  const cargo = readFileSync(paths.cargo, 'utf8')
  const cargoLock = readFileSync(paths.cargoLock, 'utf8')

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
  return { paths, packageJson, packageLockJson, cargo, cargoLock, pkg, lock, versions }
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

function buildUpdated(manifests, version) {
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
    verifyManifests(projectRoot, version)
    return { version, check: true, dryRun: false, changedFiles: [] }
  }
  if (!allowDirty && !dryRun) assertCleanTree(projectRoot)
  const updated = buildUpdated(currentPackage, version)
  if (dryRun) {
    const preview = verifyUpdatedVersions(currentPackage, updated, version)
    if (preview.mismatched.length > 0) {
      throw new Error(`Version update would not match ${preview.mismatched.join(', ')}`)
    }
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
  const verified = readManifests(projectRoot)
  const mismatched = Object.entries(verified.versions).filter(([, value]) => value !== version)
  if (mismatched.length > 0) {
    throw new Error(
      `Version update verification failed: ${mismatched
        .map(([name, value]) => `${name}=${value}`)
        .join(', ')}`,
    )
  }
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
    console.log(`Dry run: would set ${result.version} in every manifest.`)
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
