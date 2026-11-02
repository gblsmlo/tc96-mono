import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'
import { serverEnv } from '../src/features/core/server'

const srcDir = `${import.meta.dir}/../src`
const scan = (pattern: string) => Array.fromAsync(new Glob(pattern).scan(srcDir))

// A line that imports the server-only entry: `from '../../core/server'` or `from '../../features/core/server'`.
const SERVER_ENTRY_IMPORT = /from\s+'(?:\.\.?\/)+(?:features\/)?core\/server'/
// A module that is the server side by construction: it declares a server function, or it is a server route.
const isServerSide = (file: string, source: string) =>
  source.includes('createServerFn(') || (file.startsWith('routes/') && source.includes('server: {'))

describe('the server-only entry (I79)', () => {
  test('only a server function or a server route imports features/core/server', async () => {
    const files = (await scan('**/*.{ts,tsx}')).filter((file) => file !== 'routeTree.gen.ts')
    const importers: string[] = []
    const offenders: string[] = []
    for (const file of files) {
      const source = await Bun.file(`${srcDir}/${file}`).text()
      if (!SERVER_ENTRY_IMPORT.test(source)) continue
      importers.push(file)
      if (!isServerSide(file, source)) offenders.push(file)
    }
    expect(importers.length).toBeGreaterThan(10)
    expect(offenders).toEqual([])
  })

  test('the core barrel exports neither the api client nor the server env, and nothing else imports their files', async () => {
    const barrel = await Bun.file(`${srcDir}/features/core/index.ts`).text()
    expect(barrel).not.toMatch(/createApiClient|serverEnv|api\/api-client|api\/env/)

    const files = await scan('**/*.{ts,tsx}')
    const offenders: string[] = []
    for (const file of files) {
      if (file === 'features/core/server.ts' || file === 'features/core/api/api-client.ts') continue
      const source = await Bun.file(`${srcDir}/${file}`).text()
      if (/from\s+'[^']*api\/(api-client|env)'/.test(source)) offenders.push(file)
    }
    expect(offenders).toEqual([])
  })
})

describe('serverEnv', () => {
  test('AUTH_PROXY_SECRET is absent as an empty string, and the local addresses are the defaults', () => {
    const env = serverEnv({})
    expect(env.AUTH_PROXY_SECRET).toBe('')
    expect(env.API_URL).toBe('http://localhost:3000')
  })

  test('a set secret is read, and one shorter than the api accepts is refused', () => {
    const secret = 'k'.repeat(32)
    expect(serverEnv({ AUTH_PROXY_SECRET: secret }).AUTH_PROXY_SECRET).toBe(secret)
    expect(() => serverEnv({ AUTH_PROXY_SECRET: 'short' })).toThrow('AUTH_PROXY_SECRET')
  })

  test('.env.example documents it', async () => {
    expect(await Bun.file(`${import.meta.dir}/../.env.example`).text()).toContain('AUTH_PROXY_SECRET=')
  })
})
