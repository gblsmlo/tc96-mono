import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type CliIo, DEFAULT_BASE, gitChangedFiles, main, REPOSITORY_WIDE, type Workspace } from '../src'

const created: string[] = []
afterAll(() => Promise.all(created.map((dir) => rm(dir, { recursive: true, force: true }))))

const WORKSPACES: Workspace[] = [
  { dir: 'packages/core/tasks', name: '@tc96/tasks' },
  { dir: 'apps/api', name: '@tc96/api' },
]

const io = (files: string[] | { error: string }, exitCode = 0) => {
  const out: string[] = []
  const err: string[] = []
  const runs: { command: string[]; cwd: string }[] = []
  const bases: string[] = []
  const cli: CliIo = {
    root: '/repo',
    log: (line) => out.push(line),
    error: (line) => err.push(line),
    run: async (command, cwd) => {
      runs.push({ command, cwd })
      return exitCode
    },
    changedFiles: async (base) => {
      bases.push(base)
      return files
    },
    workspaces: async () => WORKSPACES,
  }
  return { cli, out, err, runs, bases }
}

describe('main', () => {
  test('runs the test command of the touched workspace from the root, and returns its exit code', async () => {
    const { cli, runs, bases } = io(['packages/core/tasks/src/rules.ts'], 1)
    expect(await main([], cli)).toBe(1)
    expect(bases).toEqual([DEFAULT_BASE])
    expect(runs).toHaveLength(1)
    expect(runs[0]?.cwd).toBe('/repo')
    expect(runs[0]?.command.slice(0, 4)).toEqual(['bun', 'run', '--parallel', '--no-exit-on-error'])
    expect(runs[0]?.command).toContain('...@tc96/tasks')
    for (const name of REPOSITORY_WIDE) expect(runs[0]?.command).toContain(`...${name}`)
    expect(runs[0]?.command.at(-1)).toBe('test')
  })

  test('a root document alone runs nothing', async () => {
    const { cli, out, runs } = io(['AGENTS.md'])
    expect(await main([], cli)).toBe(0)
    expect(runs).toEqual([])
    expect(out).toContain('nothing to test')
  })

  test('--base changes the ref the change is measured against', async () => {
    const { cli, bases } = io([])
    await main(['--base', 'origin/main'], cli)
    expect(bases).toEqual(['origin/main'])
  })

  test('--dry-run prints the command and runs nothing', async () => {
    const { cli, out, runs } = io(['bunfig.toml'])
    expect(await main(['--dry-run'], cli)).toBe(0)
    expect(runs).toEqual([])
    expect(out).toContain('bun run --parallel --no-exit-on-error --filter * test')
  })

  test('with no change, runs nothing and exits 0', async () => {
    const { cli, out, runs } = io([])
    expect(await main([], cli)).toBe(0)
    expect(runs).toEqual([])
    expect(out).toContain('nothing to test')
  })

  test('exits 2 when git cannot list the change', async () => {
    const { cli, err, runs } = io({ error: "fatal: bad revision 'nope...HEAD'" })
    expect(await main(['--base', 'nope'], cli)).toBe(2)
    expect(runs).toEqual([])
    expect(err[0]).toContain('cannot list the change against nope')
  })

  test('exits 1 on an unknown argument or a --base without a value', async () => {
    expect(await main(['--changed'], io([]).cli)).toBe(1)
    expect(await main(['--base'], io([]).cli)).toBe(1)
  })
})

describe('gitChangedFiles', () => {
  const git = (cwd: string, ...args: string[]) => {
    const proc = Bun.spawnSync(['git', '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...args], { cwd })
    if (proc.exitCode !== 0) throw new Error(proc.stderr.toString())
  }

  test('lists the commits after the base, the uncommitted edits and the untracked files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'affected-tests-'))
    created.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    await writeFile(join(dir, 'kept.ts'), 'export {}\n')
    await writeFile(join(dir, 'edited.ts'), 'export {}\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'base')
    git(dir, 'switch', '-q', '-c', 'feature')
    await writeFile(join(dir, 'committed.ts'), 'export {}\n')
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'change')
    await writeFile(join(dir, 'edited.ts'), 'export const x = 1\n')
    await writeFile(join(dir, 'untracked.ts'), 'export {}\n')

    expect(await gitChangedFiles('main', dir)).toEqual(['committed.ts', 'edited.ts', 'untracked.ts'])
  })

  test('returns the reason when the base does not exist', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'affected-tests-'))
    created.push(dir)
    git(dir, 'init', '-q', '-b', 'main')
    git(dir, 'commit', '-q', '--allow-empty', '-m', 'base')

    const result = await gitChangedFiles('nope', dir)
    expect(Array.isArray(result)).toBe(false)
  })
})
