import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { changelogSection, checkChangelog } from './check-changelog.mjs'

const roots = []

function fixture(changelog) {
  const root = mkdtempSync(join(tmpdir(), 'clytrade-changelog-'))
  roots.push(root)
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: 'clytrade', version: '1.2.3' }))
  writeFileSync(join(root, 'CHANGELOG.md'), changelog)
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('check-changelog', () => {
  it('extracts a non-empty version section until the next version heading', () => {
    const changelog = [
      '# Changelog',
      '',
      '## [Unreleased]',
      '',
      '## [1.2.3] - 2026-01-01',
      '',
      '### Added',
      '',
      '- A thing.',
      '',
      '## [1.2.2] - 2025-12-01',
      '',
      '- Older.',
      '',
    ].join('\n')
    expect(changelogSection(changelog, '1.2.3')).toBe('### Added\n\n- A thing.')
    expect(changelogSection(changelog, '9.9.9')).toBeNull()
  })

  it('returns null for an empty or whitespace-only section', () => {
    const changelog = '# Changelog\n\n## [1.2.3] - 2026-01-01\n\n   \n\n## [1.2.2]\n\n- Older.\n'
    expect(changelogSection(changelog, '1.2.3')).toBeNull()
    expect(changelogSection(changelog, '1.2.2')).toBe('- Older.')
  })

  it('does not confuse a version prefix with a longer version', () => {
    const changelog = '# Changelog\n\n## [1.2.30]\n\n- Not this one.\n'
    expect(changelogSection(changelog, '1.2.3')).toBeNull()
  })

  it('reads the package version and throws when the section is missing', () => {
    const root = fixture('# Changelog\n\n## [1.2.3]\n\n- Ready.\n')
    expect(checkChangelog({ projectRoot: root })).toBe('- Ready.')

    const missing = fixture('# Changelog\n\n## [1.2.3]\n\n## [1.2.2]\n\n- Old.\n')
    expect(() => checkChangelog({ projectRoot: missing })).toThrow(
      'CHANGELOG.md is missing a non-empty ## [1.2.3] section',
    )
  })

  it('validates an explicit version', () => {
    const root = fixture('# Changelog\n\n## [2.0.0]\n\n- New.\n')
    expect(checkChangelog({ projectRoot: root, version: '2.0.0' })).toBe('- New.')
    expect(() => checkChangelog({ projectRoot: root, version: '1.0.0' })).toThrow(
      'CHANGELOG.md is missing a non-empty ## [1.0.0] section',
    )
  })
})
