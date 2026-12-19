import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/)
  const heading = new RegExp(`^## \\[${escapeRegExp(version)}\\](?:\\s|$)`)
  const start = lines.findIndex((line) => heading.test(line))
  if (start === -1) return null
  const body = []
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^## \[/.test(line) || /^#\s/.test(line) || /^\[[^\]]+\]:/.test(line)) break
    body.push(line)
  }
  const section = body.join('\n').trim()
  return section === '' ? null : section
}

export function checkChangelog({ projectRoot = root, version } = {}) {
  const packagePath = join(projectRoot, 'package.json')
  const changelogPath = join(projectRoot, 'CHANGELOG.md')
  if (!existsSync(packagePath)) throw new Error(`Missing package manifest: ${packagePath}`)
  if (!existsSync(changelogPath)) throw new Error(`Missing changelog: ${changelogPath}`)
  const resolvedVersion = version ?? JSON.parse(readFileSync(packagePath, 'utf8')).version
  if (!resolvedVersion) throw new Error('package.json has no version')
  const section = changelogSection(readFileSync(changelogPath, 'utf8'), resolvedVersion)
  if (!section) {
    throw new Error(`CHANGELOG.md is missing a non-empty ## [${resolvedVersion}] section`)
  }
  return section
}

function main() {
  const rootIndex = process.argv.indexOf('--root')
  const projectRoot = rootIndex === -1 ? root : process.argv[rootIndex + 1]
  const versionIndex = process.argv.indexOf('--version')
  const version = versionIndex === -1 ? undefined : process.argv[versionIndex + 1]
  checkChangelog({ projectRoot, version })
  const resolved =
    version ?? JSON.parse(readFileSync(join(projectRoot, 'package.json'), 'utf8')).version
  console.log(`CHANGELOG.md has a non-empty ## [${resolved}] section.`)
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
