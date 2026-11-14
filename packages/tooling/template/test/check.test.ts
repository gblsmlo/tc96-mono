import { afterAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import {
  CHANGELOG_ENV,
  changelogHeaders,
  type CliIo,
  compareVersions,
  latestEntry,
  main,
  parseChangelog,
  VERSION_FILE,
} from '../src'

const ROOT = resolve(import.meta.dir, '../../../..')
const OUTPUT = join(import.meta.dir, '..', '.test-output')
const created: string[] = []

afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

const CHANGELOG = [
  '# CHANGELOG',
  '',
  '## 0.3.0 — 2026-12-20',
  '',
  '- Auth moves to sessions in Redis.',
  'Ação no projeto: add REDIS_URL to apps/api/.env.',
  '',
  '## 0.2.0 — 2026-12-01',
  '',
  '- The web gets a password reset page.',
  '',
  '## 0.1.0 — 2026-11-14',
  '',
  '- Birth version.',
  '',
].join('\n')

const project = async (versionFile: string | undefined) => {
  await mkdir(OUTPUT, { recursive: true })
  const root = await mkdtemp(join(OUTPUT, 'project-'))
  created.push(root)
  if (versionFile !== undefined) await Bun.write(join(root, VERSION_FILE), versionFile)
  return root
}

const checkIo = (root: string, read: (location: string) => Promise<string>, env: Record<string, string> = {}) => {
  const lines: string[] = []
  const locations: string[] = []
  const io: CliIo = {
    root,
    log: (line) => lines.push(line),
    error: (line) => lines.push(`error: ${line}`),
    run: async () => 0,
    readSource: (location) => {
      locations.push(location)
      return read(location)
    },
    env,
    secret: () => '',
  }
  return { io, lines, locations }
}

const versionFile = (version: string) => JSON.stringify({ source: 'gblsmlo/tc96-mono', version })

describe('template check, the drift check', () => {
  test('exits 0 when the project is on the newest version, reading the source on GitHub by default', async () => {
    const root = await project(versionFile('0.3.0'))
    const { io, lines, locations } = checkIo(root, async () => CHANGELOG)
    expect(await main(['check'], io)).toBe(0)
    expect(locations).toEqual(['https://api.github.com/repos/gblsmlo/tc96-mono/contents/CHANGELOG.md?ref=main'])
    expect(lines).toEqual(['template check: up to date (gblsmlo/tc96-mono 0.3.0, newest 0.3.0)'])
  })

  test('exits 1 when behind, listing the newer entries newest first, with their Ação no projeto', async () => {
    const root = await project(versionFile('0.1.0'))
    const { io, lines, locations } = checkIo(root, async () => CHANGELOG, { [CHANGELOG_ENV]: '/from/env.md' })
    expect(await main(['check'], io)).toBe(1)
    expect(locations).toEqual(['/from/env.md'])
    expect(lines).toEqual([
      'template check: 0.1.0 is behind 0.3.0; the entries to port, newest first:',
      '\n## 0.3.0 — 2026-12-20\n- Auth moves to sessions in Redis.\nAção no projeto: add REDIS_URL to apps/api/.env.',
      '\n## 0.2.0 — 2026-12-01\n- The web gets a password reset page.',
    ])
  })

  test('--changelog wins over the env and the default', async () => {
    const root = await project(versionFile('0.2.0'))
    const { io, locations } = checkIo(root, async () => CHANGELOG, { [CHANGELOG_ENV]: '/from/env.md' })
    expect(await main(['check', '--changelog', '../tc96-mono/CHANGELOG.md'], io)).toBe(1)
    expect(locations).toEqual(['../tc96-mono/CHANGELOG.md'])
  })

  test.each([
    ['a missing version file', undefined, `error: template check: ${VERSION_FILE}: missing`],
    ['a version file that is not JSON', '{ version', `error: template check: ${VERSION_FILE}: not valid JSON`],
    [
      'a version file without a version',
      JSON.stringify({ source: 'gblsmlo/tc96-mono' }),
      `error: template check: ${VERSION_FILE}: no version <major>.<minor>.<patch>`,
    ],
    [
      'a version file without a source',
      JSON.stringify({ version: '0.1.0' }),
      `error: template check: ${VERSION_FILE}: no source <owner>/<repo>`,
    ],
  ])('exits 2 for %s', async (_, file, message) => {
    const root = await project(file)
    const { io, lines } = checkIo(root, async () => CHANGELOG)
    expect(await main(['check'], io)).toBe(2)
    expect(lines).toEqual([message])
  })

  test('a ## Unreleased section on top is not a version to port, and the newest entry is the highest version', async () => {
    const root = await project(versionFile('0.3.0'))
    const { io, lines } = checkIo(root, async () => `## Unreleased\n- Soon.\n${CHANGELOG}`)
    expect(await main(['check'], io)).toBe(0)
    expect(lines).toEqual(['template check: up to date (gblsmlo/tc96-mono 0.3.0, newest 0.3.0)'])
  })

  test.each([
    [['check', '--changelog'], 'error: template check: --changelog needs a value'],
    [['check', '--changelog', '--other'], 'error: template check: --changelog needs a value'],
    [['check', '--chagelog', 'x.md'], 'error: template check: unknown flag --chagelog'],
  ])('exits 2 for the arguments %p', async (args, message) => {
    const root = await project(versionFile('0.1.0'))
    const { io, lines, locations } = checkIo(root, async () => CHANGELOG)
    expect(await main(args, io)).toBe(2)
    expect(lines[0]?.split('\n')[0]).toBe(message)
    expect(locations).toEqual([])
  })

  test.each(['../etc', 'gblsmlo/..', 'gblsmlo/../x', 'gblsmlo', 'https://github.com/gblsmlo/tc96-mono'])(
    'exits 2 for the source %p',
    async (source) => {
      const root = await project(JSON.stringify({ source, version: '0.1.0' }))
      const { io, lines } = checkIo(root, async () => CHANGELOG)
      expect(await main(['check'], io)).toBe(2)
      expect(lines).toEqual([`error: template check: ${VERSION_FILE}: no source <owner>/<repo>`])
    },
  )

  test('exits 2 when the changelog cannot be read, or has no entry', async () => {
    const root = await project(versionFile('0.1.0'))
    const offline = checkIo(root, async () => {
      throw new Error('HTTP 404')
    })
    expect(await main(['check'], offline.io)).toBe(2)
    expect(offline.lines).toEqual([
      'error: template check: cannot read https://api.github.com/repos/gblsmlo/tc96-mono/contents/CHANGELOG.md?ref=main (HTTP 404)',
    ])

    const empty = checkIo(root, async () => '# CHANGELOG\n')
    expect(await main(['check'], empty.io)).toBe(2)
  })
})

describe('the changelog', () => {
  test('parses one entry per "## <semver>" heading, and compares versions numerically', () => {
    expect(parseChangelog(CHANGELOG).map(({ version }) => version)).toEqual(['0.3.0', '0.2.0', '0.1.0'])
    expect([
      compareVersions('0.10.0', '0.9.9'),
      compareVersions('1.0.0', '1.0.0'),
      compareVersions('0.1.0', '0.2.0'),
    ]).toEqual([1, 0, -1])
  })

  test('skips ## Unreleased and prerelease sections, and takes the highest version as the newest', () => {
    const text = [
      '## Unreleased',
      '- Not released yet.',
      '## 1.0.0-rc.1 — 2026-12-30',
      '- A release candidate.',
      '## 0.2.0 — 2026-12-01',
      '- Second.',
      '## 0.10.0 — 2027-01-10',
      '- Written out of order.',
      '## 0.1.0 — 2026-11-14',
      '- Birth.',
    ].join('\n')
    const entries = parseChangelog(text)
    expect(entries.map(({ version, body }) => [version, body])).toEqual([
      ['0.2.0', '- Second.'],
      ['0.10.0', '- Written out of order.'],
      ['0.1.0', '- Birth.'],
    ])
    expect(latestEntry(entries)?.version).toBe('0.10.0')
    expect(latestEntry([])).toBeUndefined()
  })

  test('the version file of this repository is not ahead of the first entry of its CHANGELOG', () => {
    const file = JSON.parse(readFileSync(join(ROOT, VERSION_FILE), 'utf8')) as { source: string; version: string }
    const [first] = parseChangelog(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'))
    expect(file.source).toBe('gblsmlo/tc96-mono')
    expect(compareVersions(file.version, first?.version ?? '0.0.0')).toBeLessThanOrEqual(0)
  })
})

describe('the headers of a changelog request', () => {
  test('the GitHub contents API gets the raw media type and the token', () => {
    expect(changelogHeaders('https://api.github.com/repos/acme/app/contents/CHANGELOG.md?ref=main', 't0k')).toEqual({
      accept: 'application/vnd.github.raw+json',
      authorization: 'Bearer t0k',
    })
  })

  test('a public template works without a token', () => {
    expect(changelogHeaders('https://api.github.com/repos/acme/app/contents/CHANGELOG.md', undefined)).toEqual({
      accept: 'application/vnd.github.raw+json',
    })
  })

  test('the token never leaves for a host other than GitHub', () => {
    expect(changelogHeaders('https://example.com/CHANGELOG.md', 't0k')).toEqual({})
    expect(changelogHeaders('https://api.github.com.evil.test/CHANGELOG.md', 't0k')).toEqual({})
    expect(changelogHeaders('https://raw.githubusercontent.com/acme/app/main/CHANGELOG.md', 't0k')).toEqual({
      authorization: 'Bearer t0k',
    })
  })
})
