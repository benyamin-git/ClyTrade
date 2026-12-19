import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export function generateChecksums({ projectRoot = root, releaseDir, output } = {}) {
  const directory = releaseDir ?? join(projectRoot, 'release')
  if (!existsSync(directory) || !statSync(directory).isDirectory()) {
    throw new Error(`missing release directory: ${directory}`)
  }
  const entries = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name !== 'SHA256SUMS')
    .map((entry) => entry.name)
    .sort()
  if (entries.length === 0) {
    throw new Error(`no release artifacts found in ${directory}`)
  }
  const lines = entries.map((name) => {
    const digest = createHash('sha256')
      .update(readFileSync(join(directory, name)))
      .digest('hex')
    return `${digest}  ${name}`
  })
  const target = output ?? join(directory, 'SHA256SUMS')
  const contents = `${lines.join('\n')}\n`
  writeFileSync(target, contents)
  return { output: target, entries, contents }
}

function main() {
  const directoryArg = process.argv[2]
  const outputArg = process.argv[3]
  const releaseDir = directoryArg ?? join(root, 'release')
  const output = outputArg ?? join(releaseDir, 'SHA256SUMS')
  const result = generateChecksums({ releaseDir, output })
  console.log(`wrote ${result.output} for ${result.entries.length} artifact(s)`)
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
