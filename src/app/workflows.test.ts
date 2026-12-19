import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8')
}

const ci = read('.github/workflows/ci.yml')
const release = read('.github/workflows/release.yml')
const setup = read('.github/actions/setup/action.yml')
const dependabot = read('.github/dependabot.yml')
const security = read('SECURITY.md')
const pkg = read('package.json')

describe('CI and release workflows', () => {
  it('removes the duplicate Pages workflow and consolidates tag work in release.yml', () => {
    expect(existsSync(resolve(process.cwd(), '.github/workflows/pages.yml'))).toBe(false)
    expect(ci).toContain('workflow_call:')
    expect(ci).toMatch(/on:\s*\n\s+push:\s*\n\s+branches:/)
    expect(release).toMatch(/on:\s*\n\s+workflow_dispatch:\s*\n\s+push:\s*\n\s+tags:/)
    expect(release.match(/uses: \.\/\.github\/workflows\/ci\.yml/g) ?? []).toHaveLength(1)
    expect(release).toContain('pages-build:')
    expect(release).toContain('pages-deploy:')
  })

  it('uses least-privilege permissions and non-persisted checkouts', () => {
    for (const workflow of [ci, release]) {
      const top = workflow.split('\njobs:')[0] ?? ''
      expect(top).toMatch(/^permissions:\s*\n\s+contents: read/m)
      expect(top).not.toContain('write')
    }
    expect((release.match(/contents: write/g) ?? []).length).toBe(1)
    expect(release).toMatch(/release:[\s\S]*?permissions:\s*\n\s+contents: write/)
    expect(release).toMatch(
      /pages-deploy:[\s\S]*?permissions:\s*\n\s+contents: read\s*\n\s+pages: write\s*\n\s+id-token: write/,
    )
    expect(release).toMatch(/windows:[\s\S]*?permissions:\s*\n\s+contents: read/)
    expect(release).toMatch(/android:[\s\S]*?permissions:\s*\n\s+contents: read/)
    expect(release).toMatch(/pages-build:[\s\S]*?permissions:\s*\n\s+contents: read/)

    for (const workflow of [ci, release]) {
      const checkouts = workflow.match(/actions\/checkout@/g) ?? []
      const nonPersisted = workflow.match(/persist-credentials: false/g) ?? []
      expect(nonPersisted.length).toBe(checkouts.length)
      expect(checkouts.length).toBeGreaterThan(0)
    }
  })

  it('pins every external action to a full commit SHA with a version comment', () => {
    const files = [ci, release, setup]
    for (const text of files) {
      for (const line of text.split('\n')) {
        const match = line.match(/uses:\s+([^\s#]+)(?:\s+#\s*(.*))?/)
        if (!match) continue
        const reference = match[1] ?? ''
        const comment = match[2] ?? ''
        if (reference.startsWith('./')) continue
        expect(reference).toMatch(/^[^@]+@[0-9a-f]{40}$/)
        expect(comment.length).toBeGreaterThan(0)
      }
    }
  })

  it('never passes the Android keystore password in argv', () => {
    expect(release).toContain('-storepass:env ANDROID_KEYSTORE_PASSWORD')
    expect(release).not.toMatch(/-storepass\s+"/)
    expect(release).not.toMatch(/-storepass\s+\$/)
  })

  it('adds native, web and accessibility CI jobs with timeouts', () => {
    for (const command of [
      'npm run test:rust',
      'npm run test:android',
      'npm run a11y:ci',
      'npm run test:tz',
      'npm run test:fixtures',
      'npm run test:coverage',
      'npm run test:shuffle',
      'actions/upload-artifact@',
      'npm run audit:prod',
      'npm audit --audit-level=high',
      'npx playwright install --with-deps chromium',
    ]) {
      expect(ci).toContain(command)
    }
    expect(ci).toContain('cargo check --manifest-path src-tauri/Cargo.toml --locked')
    expect(ci).toMatch(/rust:[\s\S]*?timeout-minutes: \d+/)
    expect(ci).toMatch(/android:[\s\S]*?timeout-minutes: \d+/)
    expect(ci).toMatch(/windows:[\s\S]*?timeout-minutes: \d+/)
    expect(ci).toMatch(/a11y:[\s\S]*?timeout-minutes: \d+/)
    expect(ci).toMatch(/checks:[\s\S]*?timeout-minutes: \d+/)
  })

  it('runs a deterministic shuffled test pass', () => {
    expect(pkg).toContain('"test:shuffle": "vitest run --sequence.shuffle --sequence.seed=1234"')
    expect(ci).toMatch(/- name: [^\n]*shuffled[\s\S]*?run: npm run test:shuffle/)
  })

  it('gates release and Pages on preflight, checks and exact artifacts', () => {
    expect(release).toContain(
      'Manual release runs are restricted to version tags or the default branch',
    )
    expect(release).toContain(
      'Tag ${GITHUB_REF_NAME} does not match package.json version ${expected}',
    )
    expect(release).toContain('case "${GITHUB_REF}" in')
    expect(release).toContain('refs/tags/v*) is_version_tag=true ;;')
    expect(release).not.toContain('if [ "${GITHUB_REF}" != "refs/tags/"* ]; then')
    expect(release).toContain('concurrency:')
    expect(release).toContain('group: release-${{ github.ref }}')
    expect(release).toMatch(/windows:[\s\S]*?needs: \[preflight, checks\]/)
    expect(release).toMatch(/android:[\s\S]*?needs: \[preflight, checks\]/)
    expect(release).toMatch(
      /pages-build:[\s\S]*?needs: \[preflight, checks\][\s\S]*?if: startsWith\(github\.ref, 'refs\/tags\/v'\) && needs\.preflight\.outputs\.version_matches == 'true'/,
    )
    expect(release).toContain('VITE_BASE: /ClyTrade/')
    expect(release).toMatch(
      /pages-deploy:[\s\S]*?needs: \[preflight, pages-build\][\s\S]*?environment:\s*\n\s+name: github-pages/,
    )
    expect(release).toMatch(
      /release:[\s\S]*?if: startsWith\(github\.ref, 'refs\/tags\/v'\)[\s\S]*?needs: \[preflight, windows, android\]/,
    )
    expect(release).toContain('CHANGELOG.md is missing a non-empty ## [${version}] section')
    expect(release).toMatch(
      /preflight:[\s\S]*?- name: Verify CHANGELOG entry\n\s+run: node scripts\/check-changelog\.mjs[\s\S]*?\n\s{2}checks:/,
    )
    expect(release).toContain('Unexpected release artifact set.')
    expect(release).toContain(
      "startsWith(github.ref_name, 'v0.') || contains(github.ref_name, '-')",
    )
    expect(release).toContain('draft: true')
    expect(release).toMatch(/preflight:[\s\S]*?timeout-minutes: \d+/)
    expect(release).toMatch(/pages-build:[\s\S]*?timeout-minutes: \d+/)
    expect(release).toMatch(/pages-deploy:[\s\S]*?timeout-minutes: \d+/)
    expect(release).toMatch(/release:[\s\S]*?timeout-minutes: \d+/)
  })

  it('publishes SHA-256 checksums with release artifacts and notes', () => {
    expect(release).toMatch(
      /- name: Verify exact release artifacts[\s\S]*?- name: Generate SHA-256 checksums\n\s+run: node scripts\/generate-checksums\.mjs release[\s\S]*?- name: Create draft release/,
    )
    expect(release).toContain('SHA256SUMS')
    expect(release).toContain('SHA-256 checksums')
  })

  it('downloads only the native release artifacts into the release job', () => {
    expect(release).toMatch(
      /- name: Download Windows artifacts\n\s+uses: actions\/download-artifact@[0-9a-f]{40} # v[^\n]+\n\s+with:\n\s+name: clytrade-windows\n\s+path: release/,
    )
    expect(release).toMatch(
      /- name: Download Android artifacts\n\s+uses: actions\/download-artifact@[0-9a-f]{40} # v[^\n]+\n\s+with:\n\s+name: clytrade-android\n\s+path: release/,
    )
    expect((release.match(/uses: actions\/download-artifact@/g) ?? []).length).toBe(2)
  })

  it('builds Pages without configure-pages and serializes deploy in a pages group', () => {
    expect(release).not.toContain('actions/configure-pages@')
    expect(release).toContain('actions/upload-pages-artifact@')
    expect(release).toMatch(
      /pages-deploy:[\s\S]*?concurrency:\s*\n\s+group: pages\s*\n\s+cancel-in-progress: false/,
    )
  })

  it('validates every manifest version during preflight', () => {
    expect(release).toMatch(/preflight:[\s\S]*?run: node scripts\/bump-version\.mjs --check/)
  })

  it('adds dependency automation and a security reporting policy', () => {
    for (const ecosystem of ['npm', 'github-actions', 'cargo', 'gradle']) {
      expect(dependabot).toContain(`package-ecosystem: ${ecosystem}`)
    }
    expect((dependabot.match(/interval: weekly/g) ?? []).length).toBe(4)
    expect(security).toContain('Reporting a vulnerability')
    expect(security).toContain('private vulnerability reporting')
    expect(security).toContain('Security fixes are provided for the latest release')
    expect(security).not.toContain('latest 1.0.x release')
  })

  it('pins the Node version and keeps repo tooling config portable', () => {
    expect(read('.nvmrc').trim()).toBe('22')
    expect(setup).toContain('node-version: 22')
    expect(read('CONTRIBUTING.md')).toContain('Node 22.12+')
    expect(read('README.md')).toContain('Node 22.12')
    const opencode = read('opencode.json')
    expect(opencode).toContain('$schema')
    expect(opencode).not.toContain('~/')
    expect(opencode).not.toContain('benyamin-git-skills')
  })
})
