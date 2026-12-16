import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function walk(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(dir, entry.name)
    return entry.isDirectory() ? walk(entryPath) : [entryPath]
  })
}

export function collectArtifacts({ projectRoot = root, platform, tag, outDir } = {}) {
  if (platform !== 'windows' && platform !== 'android') {
    throw new Error('Usage: node scripts/collect-artifacts.mjs <windows|android>')
  }
  const explicitOutDir = outDir !== undefined
  const destinationDir = outDir ?? join(projectRoot, 'release')
  const pkg = JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8'))
  const version = pkg.version
  const expectedTag = `v${version}`
  const useEnvironment = projectRoot === root
  const githubTag =
    useEnvironment && process.env.GITHUB_REF_NAME?.startsWith('v')
      ? process.env.GITHUB_REF_NAME
      : undefined
  const envTag = useEnvironment ? process.env.RELEASE_TAG : undefined
  const effectiveTag = tag ?? envTag ?? githubTag ?? expectedTag
  if (effectiveTag !== expectedTag) {
    throw new Error(
      `expected tag ${expectedTag} to match package.json version, got ${effectiveTag}`,
    )
  }
  mkdirSync(destinationDir, { recursive: true })

  function collect(from, name) {
    if (!existsSync(from)) throw new Error(`missing ${from}`)
    const destination = join(destinationDir, name)
    copyFileSync(from, destination)
    return explicitOutDir ? destination : `release/${name}`
  }

  if (platform === 'windows') {
    const portableSource = join(projectRoot, 'src-tauri', 'target', 'release', 'ClyTrade.exe')
    const portableName = `ClyTrade-${effectiveTag}-windows-x64.exe`
    const portable = collect(portableSource, portableName)

    const nsisDir = join(projectRoot, 'src-tauri', 'target', 'release', 'bundle', 'nsis')
    const setups = walk(nsisDir).filter((entry) => entry.toLowerCase().endsWith('-setup.exe'))
    if (setups.length === 0) {
      throw new Error('no NSIS setup executable found')
    }
    if (setups.length > 1) {
      throw new Error(`expected one NSIS setup executable, found ${setups.length}`)
    }
    const setupSource = setups[0]
    const expectedSetup = `ClyTrade_${version}_x64-setup.exe`
    if (!setupSource || basename(setupSource) !== expectedSetup) {
      throw new Error(
        `expected NSIS setup ${expectedSetup}, found ${setupSource ? basename(setupSource) : 'none'}`,
      )
    }
    const setupName = `ClyTrade-${effectiveTag}-windows-x64-setup.exe`
    const setup = collect(setupSource, setupName)
    return [portable, setup]
  }

  const apkDir = join(projectRoot, 'src-tauri', 'gen', 'android', 'app', 'build', 'outputs', 'apk')
  const releaseUniversal = walk(apkDir).filter((entry) => {
    const parts = entry.split(/[\\/]/)
    return parts[parts.length - 1] === 'app-universal-release.apk' && parts.includes('release')
  })
  if (releaseUniversal.length === 0) {
    throw new Error('no release universal APK found')
  }
  if (releaseUniversal.length > 1) {
    throw new Error(`expected one release universal APK, found ${releaseUniversal.length}`)
  }
  const apkSource = releaseUniversal[0]
  if (!apkSource) throw new Error('no release universal APK found')
  const apkName = `ClyTrade-${effectiveTag}-android-universal.apk`
  return [collect(apkSource, apkName)]
}

function main() {
  const platform = process.argv[2]
  const tag = process.argv[3] ?? process.env.RELEASE_TAG
  const collected = collectArtifacts({ platform, tag })
  for (const file of collected) console.log(`collected ${file}`)
}

const isMain = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url

if (isMain) {
  try {
    main()
  } catch (error) {
    console.error(`collect-artifacts: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
