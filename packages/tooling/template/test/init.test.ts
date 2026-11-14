import { afterAll, describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { type CliIo, filesToRename, main, scopeProblem, textFilesOf } from '../src'

const OUTPUT = join(import.meta.dir, '..', '.test-output')
const created: string[] = []

afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

const json = (value: object) => `${JSON.stringify(value, null, 2)}\n`

/** A template repository in miniature: every kind of file the rename must touch, and every one it must not. */
const FIXTURE: Record<string, string> = {
  'package.json': json({
    name: 'tc96-mono',
    workspaces: ['apps/*', 'packages/*'],
    scripts: { 'dev:api': "bun run --filter '@tc96/api' dev", build: "bun run --parallel --filter '@tc96/*' build" },
  }),
  'apps/api/package.json': json({ name: '@tc96/api', dependencies: { '@tc96/db': 'workspace:*', elysia: '1.4.30' } }),
  'apps/api/tsconfig.json': json({ extends: '@tc96/config/tsconfig.base.json' }),
  'apps/api/src/index.ts': `import { db } from '@tc96/db'\n// an upstream name that only starts like the scope: @tc96x/thing\nexport const app = db\n`,
  'apps/api/Dockerfile': 'RUN bun install --frozen-lockfile --filter @tc96/api\n',
  'apps/api/.env.example': 'PORT=3001\nBETTER_AUTH_SECRET=\nBETTER_AUTH_URL=http://localhost:3001\n',
  'apps/web/.env.example': 'PUBLIC_API_URL=http://localhost:3001\n',
  'packages/db/package.json': json({
    name: '@tc96/db',
    tc96: { family: null, kind: 'infra', forbidden: ['@tc96/ui'] },
  }),
  'docker-compose.yml': 'services:\n  db:\n    environment:\n      POSTGRES_DB: tc96\n',
  '.github/workflows/check.yml': "- run: bun run --filter '@tc96/api' test\n",
  'AGENTS.md': 'Packages: `@tc96/api` (Elysia).\n',
  '.specs/adr/0001-x.md': 'The history names `@tc96/core-auth-config`.\n',
  '.specs/features/TPL-01/spec.md': 'The spec names `@tc96/auth-api`.\n',
  'CHANGELOG.md': '## 0.1.0 — 2026-11-14\n\n- `@tc96/auth-*` as source.\n',
  '.tc96-template.json': json({ source: 'gblsmlo/tc96-mono', version: '0.1.0' }),
  'bun.lock': '"@tc96/api": ["@tc96/api@workspace:apps/api"],\n',
  'packages/tooling/template/package.json': json({ name: '@tc96/template' }),
  'packages/tooling/template/src/rename.ts': `export const TEMPLATE_SCOPE = '@tc96' // matches @tc96/ on purpose\n`,
  'node_modules/@tc96/db/package.json': json({ name: '@tc96/db' }),
}

const repository = async (overrides: Record<string, string> = {}) => {
  await mkdir(OUTPUT, { recursive: true })
  const root = await mkdtemp(join(OUTPUT, 'repo-'))
  created.push(root)
  for (const [path, content] of Object.entries({ ...FIXTURE, ...overrides })) await Bun.write(join(root, path), content)
  return root
}

const snapshot = (root: string) =>
  Object.fromEntries(textFilesOf(root).map((path) => [path, readFileSync(join(root, path), 'utf8')]))

/** An io whose commands are recorded and answered by `exitCodes` (by the command's words; 0 otherwise). */
const fakeIo = (root: string, exitCodes: Record<string, number[]> = {}) => {
  const commands: string[] = []
  const lines: string[] = []
  const io: CliIo = {
    root,
    log: (line) => lines.push(line),
    error: (line) => lines.push(`error: ${line}`),
    run: async (command) => {
      const words = command.join(' ')
      commands.push(words)
      return exitCodes[words]?.shift() ?? 0
    },
    readSource: async () => '',
    env: {},
    sleep: async () => {},
    secret: () => 'generated-secret-0123456789abcdef0123456789',
  }
  return { io, commands, lines }
}

const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8')

describe('the scope', () => {
  test('follows the npm scope rule, and is never the template scope itself', () => {
    expect([scopeProblem('@acme'), scopeProblem('@acme-test'), scopeProblem('@a.b_c')]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    expect(scopeProblem('@Acme')).toContain('invalid scope')
    expect(scopeProblem('@-acme')).toContain('invalid scope')
    expect(scopeProblem('@acme/x')).toContain('invalid scope')
    expect(scopeProblem('@tc96')).toContain("the template's own scope")
  })

  test('an invalid scope exits 1 and writes nothing', async () => {
    const root = await repository()
    const before = snapshot(root)
    const { io, commands, lines } = fakeIo(root)
    expect(await main(['init', 'Acme Corp'], io)).toBe(1)
    expect(lines).toEqual(['error: template init: invalid scope "@Acme Corp": it must match /^@[a-z0-9][a-z0-9._-]*$/'])
    expect(snapshot(root)).toEqual(before)
    expect(commands).toEqual([])
  })
})

describe('init renames @tc96/ to the scope', () => {
  test('in the files it must, and nowhere else', async () => {
    const root = await repository()
    const before = snapshot(root)
    const { io } = fakeIo(root)
    expect(await main(['init', 'acme', '--skip-db'], io)).toBe(0)

    const after = snapshot(root)
    const changed = Object.keys(after).filter((path) => before[path] !== undefined && before[path] !== after[path])
    expect(changed.sort()).toEqual([
      '.github/workflows/check.yml',
      'AGENTS.md',
      'apps/api/Dockerfile',
      'apps/api/package.json',
      'apps/api/src/index.ts',
      'apps/api/tsconfig.json',
      'package.json',
      'packages/db/package.json',
      'packages/tooling/template/package.json',
    ])
    expect(read(root, 'package.json')).toContain(`--filter '@acme/api'`)
    expect(read(root, 'package.json')).toContain(`--filter '@acme/*'`)
    expect(read(root, 'package.json')).toContain('"name": "tc96-mono"')
    expect(JSON.parse(read(root, 'packages/db/package.json'))).toEqual({
      name: '@acme/db',
      tc96: { family: null, kind: 'infra', forbidden: ['@acme/ui'] },
    })
    expect(read(root, 'apps/api/src/index.ts')).toBe(
      `import { db } from '@acme/db'\n// an upstream name that only starts like the scope: @tc96x/thing\nexport const app = db\n`,
    )
    expect(read(root, 'apps/api/tsconfig.json')).toContain('@acme/config/tsconfig.base.json')
    // The database and compose names stay; the history, the changelog, the version file, the lock and this runner too.
    expect(read(root, 'docker-compose.yml')).toBe(FIXTURE['docker-compose.yml'] ?? '')
    for (const path of [
      '.specs/adr/0001-x.md',
      '.specs/features/TPL-01/spec.md',
      'CHANGELOG.md',
      '.tc96-template.json',
      'bun.lock',
      'packages/tooling/template/src/rename.ts',
    ]) {
      expect({ path, text: read(root, path) }).toEqual({ path, text: FIXTURE[path] ?? '' })
    }
    expect(read(root, 'node_modules/@tc96/db/package.json')).toBe(FIXTURE['node_modules/@tc96/db/package.json'] ?? '')
    expect(filesToRename(root)).toEqual([])
  })

  test('prints what each step did, runs bun install, and is idempotent with the same scope', async () => {
    const root = await repository()
    const first = fakeIo(root)
    expect(await main(['init', '@acme', '--skip-db'], first.io)).toBe(0)
    expect(first.commands).toEqual(['bun install', 'bun run lint:generate'])
    expect(first.lines[0]).toBe('rename: @tc96/ → @acme/ in 9 files')

    const afterFirst = snapshot(root)
    const second = fakeIo(root)
    expect(await main(['init', 'acme', '--skip-db'], second.io)).toBe(0)
    expect(second.lines).toEqual([
      'rename: already done (the workspaces are @acme/*)',
      'install: bun install',
      'lint: bun run lint:generate',
      'env: apps/api/.env: kept (it already exists)',
      'env: apps/admin/.env: skipped (no .env.example)',
      'env: apps/web/.env: kept (it already exists)',
      'env: packages/infra/database/.env: skipped (no .env.example)',
      'database: skipped (--skip-db); run docker compose up -d db and bun run db:migrate when Docker is up',
    ])
    expect(snapshot(root)).toEqual(afterFirst)
  })

  test('a project started under another scope exits 1 and writes nothing', async () => {
    const root = await repository()
    expect(await main(['init', 'acme', '--skip-db'], fakeIo(root).io)).toBe(0)
    const before = snapshot(root)
    const { io, commands, lines } = fakeIo(root)
    expect(await main(['init', 'other', '--skip-db'], io)).toBe(1)
    expect(lines).toEqual([
      'error: template init: no @tc96/ left and no workspace named @other/*: the project was started under another scope',
    ])
    expect(commands).toEqual([])
    expect(snapshot(root)).toEqual(before)
  })
})

describe('init prepares the .env files', () => {
  test('copies each .env.example, never over an existing .env, and generates a missing secret without printing it', async () => {
    const root = await repository({ 'apps/web/.env': 'PUBLIC_API_URL=https://mine.example\n' })
    const { io, lines } = fakeIo(root)
    expect(await main(['init', 'acme', '--skip-db'], io)).toBe(0)

    expect(read(root, 'apps/web/.env')).toBe('PUBLIC_API_URL=https://mine.example\n')
    expect(read(root, 'apps/api/.env')).toBe(
      'PORT=3001\nBETTER_AUTH_SECRET=generated-secret-0123456789abcdef0123456789\nBETTER_AUTH_URL=http://localhost:3001\n',
    )
    expect(lines).toContain('env: apps/api/.env: created from .env.example, BETTER_AUTH_SECRET generated')
    expect(lines).toContain('env: apps/web/.env: kept (it already exists)')
    expect(lines.join('\n')).not.toContain('generated-secret')
  })

  test('keeps the development secret an example carries, and adds one an example leaves out', async () => {
    const carried = await repository({
      'apps/api/.env.example': 'BETTER_AUTH_SECRET=dev-only-secret-change-me-0123456789abcdef\n',
    })
    await main(['init', 'acme', '--skip-db'], fakeIo(carried).io)
    expect(read(carried, 'apps/api/.env')).toBe('BETTER_AUTH_SECRET=dev-only-secret-change-me-0123456789abcdef\n')

    const missing = await repository({ 'apps/api/.env.example': 'PORT=3001' })
    await main(['init', 'acme', '--skip-db'], fakeIo(missing).io)
    expect(read(missing, 'apps/api/.env')).toBe(
      'PORT=3001\nBETTER_AUTH_SECRET=generated-secret-0123456789abcdef0123456789\n',
    )
  })
})

describe('init starts the database', () => {
  const READY = 'docker compose exec -T db pg_isready -U postgres -d tc96'

  test('docker compose up, waits for pg_isready, then the migrations', async () => {
    const root = await repository()
    const { io, commands, lines } = fakeIo(root, { [READY]: [1, 1, 0] })
    expect(await main(['init', 'acme'], io)).toBe(0)
    expect(commands).toEqual([
      'bun install',
      'bun run lint:generate',
      'docker compose up -d db',
      READY,
      READY,
      READY,
      'bun run db:migrate',
    ])
    expect(lines.at(-1)).toBe('template init: @acme is ready')
  })

  test('without Docker, exits 1 after the rename and lists the two commands left', async () => {
    const root = await repository()
    const { io, commands, lines } = fakeIo(root, { 'docker compose up -d db': [1] })
    expect(await main(['init', 'acme'], io)).toBe(1)
    expect(commands).toEqual(['bun install', 'bun run lint:generate', 'docker compose up -d db'])
    expect(lines.at(-1)).toBe(
      'error: template init: the database is not up; run, from the root:\n  docker compose up -d db\n  bun run db:migrate',
    )
    expect(filesToRename(root)).toEqual([])
    expect(existsSync(join(root, 'apps/api/.env'))).toBe(true)
  })

  test('a database that never accepts connections fails the same way, after the attempts', async () => {
    const root = await repository()
    const { io, commands } = fakeIo(root, { [READY]: Array.from({ length: 30 }, () => 1) })
    expect(await main(['init', 'acme'], io)).toBe(1)
    expect(commands.filter((command) => command === READY)).toHaveLength(30)
    expect(commands).not.toContain('bun run db:migrate')
  })
})
