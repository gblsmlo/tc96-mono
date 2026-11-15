import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'

/**
 * `loginUrl` and `safeRedirect` are in both entries (CORE-04, decision 5): one source each, `src/login-url.ts` and
 * `src/safe-redirect.ts`, bundled as a copy into `dist/index.js` (browser) and `dist/server.js` (node). There is no
 * runtime identity between the two, so this proves the copies behave the same: each entry built as the `build` script
 * builds it, then called with the same inputs.
 */
const root = join(import.meta.dir, '..')
type LoginUrl = (webUrl: string, options?: { returnTo?: string; path?: string }) => string
type SafeRedirect = (value: string | null | undefined, appUrl: string) => string
type Shared = { loginUrl: LoginUrl; safeRedirect: SafeRedirect }

const loginUrlCases: [string, { returnTo?: string; path?: string } | undefined][] = [
  ['http://localhost:3000', undefined],
  ['http://localhost:3000', { returnTo: 'http://localhost:4000/users?page=2' }],
  ['https://lemind.example/app/', { path: '/login', returnTo: '/x' }],
  ['https://web.example', { path: '/entrar' }],
]

const ADMIN = 'http://localhost:4000'
const safeRedirectCases: [string | null, string][] = [
  ['/users?page=2', ADMIN],
  [`${ADMIN}/users/1#top`, ADMIN],
  ['//evil.example', ADMIN],
  ['/..//evil.example', ADMIN],
  ['/%252F%252Fevil.example', ADMIN],
  ['javascript:alert(1)', ADMIN],
  [null, `${ADMIN}/some/path`],
]

describe('the exports in the browser entry and in the server entry', () => {
  let outdir = ''
  const built: Record<'browser' | 'server', Shared | undefined> = { browser: undefined, server: undefined }

  beforeAll(async () => {
    const parent = join(root, '.test-output')
    await mkdir(parent, { recursive: true })
    outdir = await mkdtemp(join(parent, 'both-entries-'))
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
      built[name] = (await import(join(outdir, name, `${entry}.js`))) as Shared
    }
  })

  afterAll(async () => {
    if (outdir) await rm(outdir, { recursive: true, force: true })
  })

  test('both bundles export loginUrl and safeRedirect with the same arity', () => {
    for (const name of ['loginUrl', 'safeRedirect'] as const) {
      expect(typeof built.browser?.[name]).toBe('function')
      expect(typeof built.server?.[name]).toBe('function')
      expect(built.browser?.[name].length).toBe(built.server?.[name].length)
    }
  })

  test.each(loginUrlCases)('loginUrl(%p, %p) is the same URL from both bundles', (webUrl, options) => {
    const fromBrowser = built.browser?.loginUrl(webUrl, options)
    expect(fromBrowser).toBeString()
    expect(built.server?.loginUrl(webUrl, options)).toBe(fromBrowser as string)
  })

  test.each(safeRedirectCases)('safeRedirect(%p, %p) is the same URL from both bundles', (value, appUrl) => {
    const fromBrowser = built.browser?.safeRedirect(value, appUrl)
    expect(fromBrowser).toBeString()
    expect(built.server?.safeRedirect(value, appUrl)).toBe(fromBrowser as string)
  })
})
