import { afterAll, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const WORKSPACE = join(import.meta.dirname, '..')
const specs = [...new Bun.Glob('src/**/*.e2e.ts').scanSync({ cwd: WORKSPACE })].sort()

const scratch = mkdtempSync(join(tmpdir(), 'tc96-e2e-collect-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))

const write = (path: string, body: string) => {
  mkdirSync(dirname(join(scratch, path)), { recursive: true })
  writeFileSync(
    join(scratch, path),
    `import { test } from 'bun:test'\ntest(${JSON.stringify(path)}, () => {${body}})\n`,
  )
}

// `bun test` would import a Playwright spec and fail on it (its `test` runs only under Playwright's runner), so every
// spec is named `*.e2e.ts`. This replays Bun's discovery on stubs at the same paths, next to two files it must collect.
test('bun test collects no *.e2e.ts of this workspace', async () => {
  expect(specs).toContain('src/e2e/smoke/sign-in-page.e2e.ts')
  // A stub that ran would fail the run.
  for (const spec of specs) write(spec, ` throw new Error('collected')`)
  write('control/collected.test.ts', '')
  write('control/collected.spec.ts', '')

  // Bun prints no line per passing test outside a terminal: the JUnit report names every file it ran.
  const report = join(scratch, 'report.xml')
  const run = Bun.spawn([process.execPath, 'test', '--reporter=junit', `--reporter-outfile=${report}`], {
    cwd: scratch,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const output = (await new Response(run.stdout).text()) + (await new Response(run.stderr).text())

  expect(await run.exited, output).toBe(0)
  expect(output).toContain('Ran 2 tests across 2 files')
  const ran = await Bun.file(report).text()
  expect(ran).toContain('control/collected.test.ts')
  expect(ran).toContain('control/collected.spec.ts')
  for (const spec of specs) expect(ran).not.toContain(spec)
})
