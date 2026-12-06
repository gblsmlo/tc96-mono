import { afterAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  countReport,
  isScope,
  listScopes,
  readScopes,
  resolveScope,
  type ScopeMap,
  scopesToRun,
  table,
  WORKSPACE,
} from '../src/test-scope'

const fixture = mkdtempSync(join(tmpdir(), 'tc96-e2e-scope-'))
afterAll(() => rmSync(fixture, { recursive: true, force: true }))

for (const file of [
  'src/e2e/root.setup.e2e.ts',
  'src/e2e/alpha/one.e2e.ts',
  'src/e2e/alpha-admin/two.e2e.ts',
  'src/e2e/beta/three.e2e.ts',
  'src/e2e/beta/nested/four.e2e.ts',
  'src/e2e/empty/notes.ts',
]) {
  mkdirSync(dirname(join(fixture, file)), { recursive: true })
  writeFileSync(join(fixture, file), '')
}

/** Playwright's own reading of a positional filter: a case-insensitive regular expression, anywhere in the path. */
const playwrightSelects = (filter: string, path: string) => new RegExp(filter, 'gi').test(path)

const map = await readScopes()

describe('the map (scopes.json)', () => {
  for (const [name, entry] of Object.entries(map)) {
    test(`${name} is a folder under src/e2e, and so is every dependent`, () => {
      expect(isScope(map, name)).toBe(true)
      for (const dependent of entry.dependents ?? []) expect(isScope(map, dependent)).toBe(true)
    })
  }

  test('holds dependents only: every path derives from the folder name', () => {
    for (const entry of Object.values(map)) expect(Object.keys(entry).filter((key) => key !== 'dependents')).toEqual([])
  })
})

describe('the real suite', () => {
  test('auth derives its folder and its specs, without the root setup', () => {
    const auth = resolveScope(map, 'auth')
    expect(auth.dir).toBe('src/e2e/auth')
    expect(auth.filter).toBe('src/e2e/auth/')
    expect(auth.specs).toContain('src/e2e/auth/sign-in.e2e.ts')
    expect(auth.specs).not.toContain('src/e2e/auth.setup.e2e.ts')
  })

  test('lists each folder that holds a spec', () => {
    expect(listScopes(WORKSPACE)).toEqual(expect.arrayContaining(['auth', 'smoke']))
  })
})

describe('derivation', () => {
  test('a folder resolves to its filter, ending in /, and its nested specs', () => {
    expect(resolveScope({}, 'beta', fixture)).toEqual({
      name: 'beta',
      dir: 'src/e2e/beta',
      filter: 'src/e2e/beta/',
      specs: ['src/e2e/beta/nested/four.e2e.ts', 'src/e2e/beta/three.e2e.ts'],
      dependents: [],
    })
  })

  test('a nested folder is a scope of its own', () => {
    expect(resolveScope({}, 'beta/nested', fixture).specs).toEqual(['src/e2e/beta/nested/four.e2e.ts'])
  })

  test('the filter selects its folder only, never a sibling with the same prefix nor a root file', () => {
    const { filter } = resolveScope({}, 'alpha', fixture)
    expect(playwrightSelects(filter, `${fixture}/src/e2e/alpha/one.e2e.ts`)).toBe(true)
    expect(playwrightSelects(filter, `${fixture}/src/e2e/alpha-admin/two.e2e.ts`)).toBe(false)
    expect(playwrightSelects(filter, `${fixture}/src/e2e/alpha.setup.e2e.ts`)).toBe(false)
  })

  test('a folder with no spec resolves with no spec, so the runner skips the step', () => {
    expect(resolveScope({}, 'empty', fixture).specs).toEqual([])
  })

  test('the map adds the dependents', () => {
    expect(resolveScope({ alpha: { dependents: ['beta'] } }, 'alpha', fixture).dependents).toEqual(['beta'])
  })

  for (const name of ['nope', '../alpha', 'alpha/', '/alpha', 'Alpha', 'alpha/one.e2e.ts', '']) {
    test(`refuses "${name}"`, () => {
      expect(isScope({}, name, fixture)).toBe(false)
      expect(() => resolveScope({}, name, fixture)).toThrow()
    })
  }
})

describe('--deps', () => {
  const map: ScopeMap = { alpha: { dependents: ['beta'] }, beta: { dependents: ['beta/nested', 'alpha'] } }
  const run = (deps: boolean) => scopesToRun(map, 'alpha', deps, fixture).map((scope) => scope.name)

  test('without it, only the scope runs', () => expect(run(false)).toEqual(['alpha']))
  test('follows dependents of dependents and stops on a cycle', () =>
    expect(run(true)).toEqual(['alpha', 'beta', 'beta/nested']))
  test('a dependent that is not a folder throws', () =>
    expect(() => scopesToRun({ alpha: { dependents: ['gone'] } }, 'alpha', true, fixture)).toThrow(/gone/))
})

describe('indicators', () => {
  const report = {
    suites: [
      { specs: [{ file: 'auth.setup.e2e.ts', tests: [{ status: 'expected', results: [{}] }] }] },
      {
        suites: [
          {
            specs: [
              { file: 'auth/a.e2e.ts', tests: [{ status: 'expected', results: [{}] }] },
              { file: 'auth/a.e2e.ts', tests: [{ status: 'unexpected', results: [{}] }] },
            ],
          },
        ],
        specs: [
          { file: 'auth/b.e2e.ts', tests: [{ status: 'skipped', results: [] }] },
          { file: 'auth/b.e2e.ts', tests: [{ status: 'flaky', results: [{}, {}] }] },
        ],
      },
    ],
  } as const

  test('counts files, tests, passed, failed and skipped from the JSON report, nested suites included', () => {
    expect(countReport(structuredClone(report) as never)).toEqual({
      files: 3,
      tests: 5,
      passed: 3,
      failed: 1,
      skipped: 1,
    })
  })

  test('the table has a row per step and a total that fails when a step failed', () => {
    const output = table([
      { step: 'format', seconds: 0.2, status: 'ok', counts: { files: 9 } },
      { step: 'e2e', seconds: 40, status: 'failed', counts: { files: 3, tests: 5, passed: 3, failed: 1, skipped: 1 } },
    ])
    const lines = output.split('\n')
    expect(lines[0]).toMatch(/^step\s+time\s+ok\s+files\s+tests\s+passed\s+failed\s+skipped$/)
    expect(lines[2]).toMatch(/^e2e\s+40\.0s\s+no\s+3\s+5\s+3\s+1\s+1$/)
    expect(lines[3]).toMatch(/^TOTAL\s+40\.2s\s+no$/)
  })

  test('a skipped step says why', () => {
    expect(table([{ step: 'e2e', seconds: 0, status: 'skipped', note: 'no spec' }])).toContain('e2e: no spec')
  })
})
