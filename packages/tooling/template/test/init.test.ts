import { afterAll, describe, expect, test } from 'bun:test'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { type CliIo, filesToRename, gitEnv, main, scopeProblem, spawnRun, textFilesOf } from '../src'

const OUTPUT = join(import.meta.dir, '..', '.test-output')
const created: string[] = []

afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

const json = (value: object) => `${JSON.stringify(value, null, 2)}\n`
const SECRET = 'generated-secret-0123456789abcdef0123456789'

/** A template repository in miniature: every kind of file the rename must touch, and every one it must not. */
const FIXTURE: Record<string, string> = {
  'package.json': json({
    name: 'tc96-mono',
    workspaces: ['apps/*', 'packages/*'],
    scripts: { 'dev:api': "bun run --filter '@tc96/api' dev", build: "bun run --parallel --filter '@tc96/*' build" },
    catalog: { '@electric-sql/pglite': '0.5.12', elysia: '1.4.30' },
  }),
  'apps/api/package.json': json({
    name: '@tc96/api',
    dependencies: { '@tc96/db': 'workspace:*', elysia: 'catalog:', '@electric-sql/pglite': 'catalog:' },
  }),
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
  '.claude/worktrees/agent/AGENTS.md': 'A whole copy: `@tc96/api`.\n',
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
const fakeIo = (root: string, exitCodes: Record<string, number> = {}) => {
  const commands: string[] = []
  const lines: string[] = []
  const io: CliIo = {
    root,
    log: (line) => lines.push(line),
    error: (line) => lines.push(`error: ${line}`),
    run: async (command) => {
      const words = command.join(' ')
      commands.push(words)
      return exitCodes[words] ?? 0
    },
    readSource: async () => '',
    env: {},
    secret: () => SECRET,
  }
  return { io, commands, lines }
}

const read = (root: string, path: string) => readFileSync(join(root, path), 'utf8')

describe('the scope', () => {
  test('follows the npm scope rule, is never the template scope, and never an upstream library scope', () => {
    expect([scopeProblem('@acme'), scopeProblem('@acme-test'), scopeProblem('@a.b_c')]).toEqual([
      undefined,
      undefined,
      undefined,
    ])
    expect(scopeProblem('@Acme')).toContain('invalid scope')
    expect(scopeProblem('@-acme')).toContain('invalid scope')
    expect(scopeProblem('@acme/x')).toContain('invalid scope')
    expect(scopeProblem('@tc96')).toContain("the template's own scope")
    for (const scope of ['@types', '@elysiajs', '@base-ui', '@tanstack', '@astrojs']) {
      expect(scopeProblem(scope)).toContain('upstream library')
    }
    expect(scopeProblem('@electric-sql', ['@electric-sql'])).toContain('upstream library')
  })

  test('an invalid scope, an upstream scope, an unknown flag or a missing scope exits 1 and writes nothing', async () => {
    const root = await repository()
    const before = snapshot(root)
    for (const [args, message] of [
      [
        ['init', 'Acme Corp'],
        'error: template init: invalid scope "@Acme Corp": it must match /^@[a-z0-9][a-z0-9._-]*$/',
      ],
      [
        ['init', 'electric-sql'],
        'error: template init: @electric-sql is the scope of an upstream library the template depends on: choose another',
      ],
      [['init', 'acme', '--skip-dbb'], 'error: template init: unknown flag --skip-dbb'],
      [['init'], 'error: template init: one scope expected'],
    ] as const) {
      const { io, commands, lines } = fakeIo(root)
      expect(await main([...args], io)).toBe(1)
      expect(lines[0]?.split('\n')[0]).toBe(message)
      expect(commands).toEqual([])
    }
    expect(snapshot(root)).toEqual(before)
  })
})

describe('init renames @tc96/ to the scope', () => {
  test('in the files it must, and nowhere else', async () => {
    const root = await repository()
    const before = snapshot(root)
    expect(await main(['init', 'acme', '--skip-db'], fakeIo(root).io)).toBe(0)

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
    // The root catalog and the workspaces' catalog: specs come out of the rename as they went in.
    expect(JSON.parse(read(root, 'package.json')).catalog).toEqual({
      '@electric-sql/pglite': '0.5.12',
      elysia: '1.4.30',
    })
    expect(JSON.parse(read(root, 'apps/api/package.json')).dependencies).toEqual({
      '@acme/db': 'workspace:*',
      elysia: 'catalog:',
      '@electric-sql/pglite': 'catalog:',
    })
    expect(JSON.parse(read(root, 'packages/db/package.json'))).toEqual({
      name: '@acme/db',
      tc96: { family: null, kind: 'infra', forbidden: ['@acme/ui'] },
    })
    expect(read(root, 'apps/api/src/index.ts')).toBe(
      `import { db } from '@acme/db'\n// an upstream name that only starts like the scope: @tc96x/thing\nexport const app = db\n`,
    )
    expect(read(root, 'apps/api/tsconfig.json')).toContain('@acme/config/tsconfig.base.json')
    // The database and compose names stay; the history, the changelog, the version file, the lock, this runner, the
    // dependencies and the agents' worktrees too.
    for (const path of [
      'docker-compose.yml',
      '.specs/adr/0001-x.md',
      '.specs/features/TPL-01/spec.md',
      'CHANGELOG.md',
      '.tc96-template.json',
      'bun.lock',
      'packages/tooling/template/src/rename.ts',
      'node_modules/@tc96/db/package.json',
      '.claude/worktrees/agent/AGENTS.md',
    ]) {
      expect({ path, text: read(root, path) }).toEqual({ path, text: FIXTURE[path] ?? '' })
    }
    expect(filesToRename(root)).toEqual([])
  })

  test('never rewrites a binary file', async () => {
    const binary = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, ...new TextEncoder().encode('@tc96/api')])
    const root = await repository()
    await Bun.write(join(root, 'apps/web/public/logo.png'), binary)
    expect(await main(['init', 'acme', '--skip-db'], fakeIo(root).io)).toBe(0)
    expect(new Uint8Array(readFileSync(join(root, 'apps/web/public/logo.png')))).toEqual(binary)
  })

  const renamesOnlyWhatGitKnows = async () => {
    const root = await repository({ '.gitignore': 'notes.local\n', 'notes.local': 'mine: `@tc96/api`\n' })
    expect(Bun.spawnSync(['git', 'init', '-q'], { cwd: root, env: gitEnv() }).exitCode).toBe(0)
    expect(await main(['init', 'acme', '--skip-db'], fakeIo(root).io)).toBe(0)
    expect(read(root, 'notes.local')).toBe('mine: `@tc96/api`\n')
    expect(read(root, 'AGENTS.md')).toBe('Packages: `@acme/api` (Elysia).\n')
  }

  test('in a git checkout, renames only what git knows: an ignored file stays', renamesOnlyWhatGitKnows)

  test('inside a git hook, leaves the repository named by GIT_DIR untouched', async () => {
    await mkdir(OUTPUT, { recursive: true })
    const hookRepository = await mkdtemp(join(OUTPUT, 'hook-repo-'))
    created.push(hookRepository)
    expect(Bun.spawnSync(['git', 'init', '-q'], { cwd: hookRepository, env: gitEnv() }).exitCode).toBe(0)
    const gitDir = join(hookRepository, '.git')
    const configBefore = readFileSync(join(gitDir, 'config'), 'utf8')

    const saved = { GIT_DIR: process.env.GIT_DIR, GIT_WORK_TREE: process.env.GIT_WORK_TREE }
    process.env.GIT_DIR = gitDir
    process.env.GIT_WORK_TREE = hookRepository
    try {
      await renamesOnlyWhatGitKnows()
    } finally {
      for (const [name, value] of Object.entries(saved))
        if (value === undefined) delete process.env[name]
        else process.env[name] = value
    }
    expect(readFileSync(join(gitDir, 'config'), 'utf8')).toBe(configBefore)
    expect(Bun.spawnSync(['git', 'ls-files'], { cwd: hookRepository, env: gitEnv() }).stdout.toString()).toBe('')
  })

  test('gitEnv drops the variables that select a repository and keeps the rest', () => {
    expect(
      gitEnv({ GIT_DIR: '/x/.git', GIT_WORK_TREE: '/x', GIT_INDEX_FILE: '/x/i', GIT_AUTHOR_NAME: 'a', PATH: '/bin' }),
    ).toEqual({ GIT_AUTHOR_NAME: 'a', PATH: '/bin' })
  })

  test('prints what each step did, and is idempotent with the same scope', async () => {
    const root = await repository()
    const first = fakeIo(root)
    expect(await main(['init', '@acme', '--skip-db'], first.io)).toBe(0)
    expect(first.commands).toEqual(['bun install'])
    expect(first.lines[0]).toBe('rename: @tc96/ → @acme/ in 9 files')

    const afterFirst = snapshot(root)
    const second = fakeIo(root)
    expect(await main(['init', 'acme', '--skip-db'], second.io)).toBe(0)
    expect(second.lines).toEqual([
      'rename: already done (the workspaces are @acme/*)',
      'install: bun install',
      'env: apps/api/.env: kept (it already exists)',
      'env: apps/admin/.env: skipped (no .env.example)',
      'env: apps/web/.env: kept (it already exists)',
      'env: packages/infra/database/.env: skipped (no .env.example)',
      'database: skipped (--skip-db); run docker compose up -d --wait db and bun run db:migrate when Docker is up',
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
      'error: template init: workspaces already in @acme: this tree was started under another scope',
    ])
    expect(commands).toEqual([])
    expect(snapshot(root)).toEqual(before)
  })

  test('a half-renamed tree: another scope is refused before any write, the same scope resumes the rename', async () => {
    const root = await repository({ 'packages/db/package.json': json({ name: '@acme/db' }) })
    const before = snapshot(root)
    const other = fakeIo(root)
    expect(await main(['init', 'other', '--skip-db'], other.io)).toBe(1)
    expect(other.lines).toEqual([
      'error: template init: workspaces already in @acme: this tree was started under another scope',
    ])
    expect(snapshot(root)).toEqual(before)

    expect(await main(['init', 'acme', '--skip-db'], fakeIo(root).io)).toBe(0)
    expect(filesToRename(root)).toEqual([])
    expect(read(root, 'apps/api/package.json')).toContain('"name": "@acme/api"')
  })
})

describe('init prepares the .env files', () => {
  test('copies each .env.example, never over an existing .env, readable by the owner only', async () => {
    const root = await repository({ 'apps/web/.env': 'PUBLIC_API_URL=https://mine.example\n' })
    const { io, lines } = fakeIo(root)
    expect(await main(['init', 'acme', '--skip-db'], io)).toBe(0)

    expect(read(root, 'apps/web/.env')).toBe('PUBLIC_API_URL=https://mine.example\n')
    expect(lines).toContain('env: apps/web/.env: kept (it already exists)')
    expect(statSync(join(root, 'apps/api/.env')).mode & 0o777).toBe(0o600)
  })

  test('an empty secret is generated, never printed', async () => {
    const root = await repository()
    const { io, lines } = fakeIo(root)
    expect(await main(['init', 'acme', '--skip-db'], io)).toBe(0)
    expect(read(root, 'apps/api/.env')).toBe(
      `PORT=3001\nBETTER_AUTH_SECRET=${SECRET}\nBETTER_AUTH_URL=http://localhost:3001\n`,
    )
    expect(lines).toContain('env: apps/api/.env: created from .env.example, BETTER_AUTH_SECRET generated')
    expect(lines.join('\n')).not.toContain(SECRET)
  })

  test('a public placeholder is replaced, a missing secret added, never printed', async () => {
    const placeholder = await repository({
      'apps/api/.env.example': 'BETTER_AUTH_SECRET=dev-only-secret-change-me-0123456789abcdef\nPORT=3001\n',
    })
    const run = fakeIo(placeholder)
    await main(['init', 'acme', '--skip-db'], run.io)
    expect(read(placeholder, 'apps/api/.env')).toBe(`BETTER_AUTH_SECRET=${SECRET}\nPORT=3001\n`)
    expect(run.lines).toContain(
      'env: apps/api/.env: created from .env.example, BETTER_AUTH_SECRET set to a new random value (the example held a public placeholder)',
    )
    expect(run.lines.join('\n')).not.toContain(SECRET)

    const compose = await repository({
      'apps/api/.env.example': 'BETTER_AUTH_SECRET=compose-only-secret-change-me-0123\n',
    })
    await main(['init', 'acme', '--skip-db'], fakeIo(compose).io)
    expect(read(compose, 'apps/api/.env')).toBe(`BETTER_AUTH_SECRET=${SECRET}\n`)

    const missing = await repository({ 'apps/api/.env.example': 'PORT=3001' })
    await main(['init', 'acme', '--skip-db'], fakeIo(missing).io)
    expect(read(missing, 'apps/api/.env')).toBe(`PORT=3001\nBETTER_AUTH_SECRET=${SECRET}\n`)
  })

  test('an existing .env holding the placeholder is left untouched', async () => {
    const env = 'BETTER_AUTH_SECRET=dev-only-secret-change-me-0123456789abcdef\n'
    const root = await repository({ 'apps/api/.env': env })
    await main(['init', 'acme', '--skip-db'], fakeIo(root).io)
    expect(read(root, 'apps/api/.env')).toBe(env)
  })

  test('a custom secret the example carries is kept', async () => {
    const root = await repository({
      'apps/api/.env.example': 'BETTER_AUTH_SECRET=a-team-secret-$&-0123456789abcdefgh\n',
    })
    await main(['init', 'acme', '--skip-db'], fakeIo(root).io)
    expect(read(root, 'apps/api/.env')).toBe('BETTER_AUTH_SECRET=a-team-secret-$&-0123456789abcdefgh\n')
  })
})

describe('env copies every .env.example', () => {
  test('copies each example, including one init does not prepare, and never one under node_modules', async () => {
    const root = await repository({
      'apps/playwright/.env.example': 'E2E_WEB_PORT=3200\n',
      'node_modules/left/.env.example': 'SECRET=no\n',
      'apps/web/.env': 'PUBLIC_API_URL=https://mine.example\n',
    })
    const { io, lines } = fakeIo(root)
    expect(await main(['env'], io)).toBe(0)
    expect(lines).toEqual([
      'env: apps/api/.env: created from .env.example, BETTER_AUTH_SECRET generated',
      'env: apps/playwright/.env: created from .env.example',
      'env: apps/web/.env: kept (it already exists)',
    ])
    expect(read(root, 'apps/api/.env')).toBe(
      `PORT=3001\nBETTER_AUTH_SECRET=${SECRET}\nBETTER_AUTH_URL=http://localhost:3001\n`,
    )
    expect(lines.join('\n')).not.toContain(SECRET)
    expect(read(root, 'apps/playwright/.env')).toBe('E2E_WEB_PORT=3200\n')
    expect(read(root, 'apps/web/.env')).toBe('PUBLIC_API_URL=https://mine.example\n')
    expect(existsSync(join(root, 'node_modules/left/.env'))).toBe(false)
    expect(statSync(join(root, 'apps/api/.env')).mode & 0o777).toBe(0o600)
    expect(statSync(join(root, 'apps/playwright/.env')).mode & 0o777).toBe(0o600)
  })

  test('a second run keeps every .env, and an argument exits 1 without writing', async () => {
    const root = await repository()
    expect(await main(['env'], fakeIo(root).io)).toBe(0)
    const before = snapshot(root)
    const again = fakeIo(root)
    expect(await main(['env'], again.io)).toBe(0)
    expect(again.lines).toEqual([
      'env: apps/api/.env: kept (it already exists)',
      'env: apps/web/.env: kept (it already exists)',
    ])
    expect(snapshot(root)).toEqual(before)

    const extra = fakeIo(root)
    expect(await main(['env', 'please'], extra.io)).toBe(1)
    expect(extra.lines[0]?.split('\n')[0]).toBe('error: template env: no argument expected')
    expect(snapshot(root)).toEqual(before)
  })

  test('a tree with no .env.example reports it and writes nothing', async () => {
    await mkdir(OUTPUT, { recursive: true })
    const root = await mkdtemp(join(OUTPUT, 'empty-'))
    created.push(root)
    const { io, lines } = fakeIo(root)
    expect(await main(['env'], io)).toBe(0)
    expect(lines).toEqual(['env: no .env.example found'])
    expect(existsSync(join(root, '.env'))).toBe(false)
  })
})

describe('init runs its steps, and a failure names the step and what is still to run', () => {
  const ALL = ['bun install', 'docker compose up -d --wait db', 'bun run db:migrate']

  test('bun install, the .env files, docker compose up --wait, the migrations', async () => {
    const root = await repository()
    const { io, commands, lines } = fakeIo(root)
    expect(await main(['init', 'acme'], io)).toBe(0)
    expect(commands).toEqual(ALL)
    expect(lines.at(-1)).toBe('template init: @acme is ready')
  })

  test.each([
    [
      'bun install',
      ['bun install'],
      'install',
      [
        'bun install',
        'bun run template:init @acme --skip-db   # the .env files, never over an existing one',
        'docker compose up -d --wait db',
        'bun run db:migrate',
      ],
    ],
    ['docker compose up -d --wait db', ALL.slice(0, 2), 'up', ['docker compose up -d --wait db', 'bun run db:migrate']],
    ['bun run db:migrate', ALL, 'migrate', ['bun run db:migrate']],
  ])('%s failing stops there and lists only what is left', async (failing, ran, step, left) => {
    const root = await repository()
    const { io, commands, lines } = fakeIo(root, { [failing]: 3 })
    expect(await main(['init', 'acme'], io)).toBe(1)
    expect(commands).toEqual(ran)
    expect(lines.at(-1)).toBe(
      `error: template init: step ${step} failed (exit 3); still to run, from the root:\n${left.map((line) => `  ${line}`).join('\n')}`,
    )
    // The rename is done whatever fails; the .env files only once install passed.
    expect(filesToRename(root)).toEqual([])
    expect(existsSync(join(root, 'apps/api/.env'))).toBe(step === 'up' || step === 'migrate')
  })

  test('a command that cannot start (not installed) exits 127 with the reason, so the failure lists the steps left', async () => {
    const errors: string[] = []
    expect(await spawnRun((line) => errors.push(line))(['tc96-no-such-binary-xyz'], OUTPUT)).toBe(127)
    expect(errors[0]).toStartWith('tc96-no-such-binary-xyz: cannot run (')

    const root = await repository()
    const { io, lines } = fakeIo(root, { 'docker compose up -d --wait db': 127 })
    expect(await main(['init', 'acme'], io)).toBe(1)
    expect(lines.at(-1)).toContain('step up failed (exit 127); still to run')
  })
})
