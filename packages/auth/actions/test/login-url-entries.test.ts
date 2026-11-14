import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * `loginUrl` is in both entries (CORE-04, decision 5): one source, `src/login-url.ts`, bundled as a copy into
 * `dist/index.js` (browser) and `dist/server.js` (node). There is no runtime identity between the two, so this proves
 * the copies behave the same: each entry built as the `build` script builds it, then called with the same inputs.
 */
const root = join(import.meta.dir, '..')
type LoginUrl = (webUrl: string, options?: { returnTo?: string; path?: string }) => string

const cases: [string, { returnTo?: string; path?: string } | undefined][] = [
  ['http://localhost:3000', undefined],
  ['http://localhost:3000', { returnTo: 'http://localhost:4000/users?page=2' }],
  ['https://lemind.example/app/', { path: '/login', returnTo: '/x' }],
  ['https://web.example', { path: '/entrar' }],
]

describe('loginUrl in the browser entry and in the server entry', () => {
  let outdir = ''
  const built: Record<'browser' | 'server', LoginUrl | undefined> = { browser: undefined, server: undefined }

  beforeAll(async () => {
    const parent = join(root, '.test-output')
    await mkdir(parent, { recursive: true })
    outdir = await mkdtemp(join(parent, 'login-url-'))
    for (const [name, entry, target] of [
      ['browser', 'index', 'browser'],
      ['server', 'server', 'node'],
    ] as const) {
      const result = await Bun.build({
        entrypoints: [join(root, 'src', `${entry}.ts`)],
        outdir: join(outdir, name),
        target,
        format: 'esm',
        packages: 'external',
      })
      if (!result.success) throw new AggregateError(result.logs, `setup: bun build of src/${entry}.ts failed`)
      built[name] = ((await import(join(outdir, name, `${entry}.js`))) as { loginUrl: LoginUrl }).loginUrl
    }
  })

  afterAll(async () => {
    if (outdir) await rm(outdir, { recursive: true, force: true })
  })

  test('both bundles export loginUrl with the same arity', () => {
    expect(typeof built.browser).toBe('function')
    expect(typeof built.server).toBe('function')
    expect(built.browser?.length).toBe(built.server?.length)
  })

  test.each(cases)('loginUrl(%p, %p) is the same URL from both bundles', (webUrl, options) => {
    const fromBrowser = built.browser?.(webUrl, options)
    expect(fromBrowser).toBeString()
    expect(built.server?.(webUrl, options)).toBe(fromBrowser as string)
  })
})
