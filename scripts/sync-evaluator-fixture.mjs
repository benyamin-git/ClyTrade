import { createHash } from 'node:crypto'
import { copyFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const canonical = path.join(root, 'src/market/fixtures/evaluation-cases.json')
const android = path.join(
  root,
  'src-tauri/gen/android/app/src/test/resources/evaluation-cases.json',
)
const mode = process.argv.includes('--write') ? 'write' : 'check'

function hash(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

function caseCount(file) {
  const parsed = JSON.parse(readFileSync(file, 'utf8'))
  if (!Array.isArray(parsed.cases)) throw new Error(`${file} is missing cases array`)
  return parsed.cases.length
}

if (mode === 'write') {
  copyFileSync(canonical, android)
  console.log(`Synced evaluation fixture (${caseCount(canonical)} cases)`)
  process.exit(0)
}

const expectedHash = hash(canonical)
const actualHash = hash(android)
const expectedCount = caseCount(canonical)
const actualCount = caseCount(android)
if (expectedHash !== actualHash || expectedCount !== actualCount) {
  console.error(
    `Evaluation fixtures differ (canonical ${expectedCount} cases/${expectedHash}, android ${actualCount} cases/${actualHash}). Run node scripts/sync-evaluator-fixture.mjs --write.`,
  )
  process.exit(1)
}
console.log(`Evaluation fixtures match (${expectedCount} cases)`)
