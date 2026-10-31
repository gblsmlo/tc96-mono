import { describe, expect, test } from 'bun:test'
import { Glob } from 'bun'

// ADR-0004: the public web owns the credential screens; the admin has none.

const root = `${import.meta.dir}/../..`
const list = (dir: string, pattern: string) => [...new Glob(pattern).scanSync({ cwd: `${root}/${dir}` })]

describe('auth pages', () => {
  test('the web has login and signup pages', () => {
    const pages = list('web/src/pages', '*.astro').map((file) => file.replace(/\.astro$/, ''))
    expect(pages).toContain('login')
    expect(pages).toContain('signup')
  })

  test('the admin has no login, signup, sign-in or auth route', () => {
    const routes = list('admin/src/routes', '**/*.{ts,tsx}').filter((file) =>
      /(^|[/.])(login|signup|sign-in|auth)([/.]|$)/.test(file),
    )
    // The admin proxies `/api/auth/*` (api/auth/$.ts, L4b): a proxy is not a screen, so only pages count.
    expect(routes.filter((file) => !file.startsWith('api/'))).toEqual([])
  })
})
