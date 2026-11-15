import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

// The role vocabulary has one source, `src/access/` of this package (AUTHZ-01). A quoted role (`'owner'`, `"admin"`,
// `'member'`) anywhere else in the repository's source fails here: import `ROLES`, `CREATOR_ROLE` or `ROLE_GRANTS`
// from `@tc96/auth-schemas/access` instead, or add the file below with the reason it cannot.

const ROOT = join(import.meta.dir, '..', '..', '..', '..')
const OWNER = 'packages/auth/schemas/src/access/'
const ROLE_LITERAL = /['"](owner|admin|member)['"]/
const SOURCES = ['apps/*/src/**/*.{ts,tsx,js,jsx,mjs,cjs,astro}', 'packages/**/src/**/*.{ts,tsx,js,jsx,mjs,cjs,astro}']

/**
 * Paths (a file, or a folder ending in `/`) allowed to write a role, each with the reason. The migrations
 * (`packages/infra/database/drizzle/`) sit outside `src/`, so the scan never reaches them.
 */
const ALLOWED: Record<string, string> = {
  'packages/infra/database/src/schemas/auth.ts':
    "the default of `members.role`, Better Auth's own default; an infra package may not import a contract",
  'packages/infra/database/src/seeds/': 'development data that writes members with a role; infra again',
  'packages/tooling/e2e/src/web-servers.ts': 'the Playwright server named after the admin app, not a role',
}

const isAllowed = (path: string) =>
  path.startsWith(OWNER) ||
  Object.keys(ALLOWED).some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry))

const scan = async () => {
  const offenders: string[] = []
  let scanned = 0
  for (const pattern of SOURCES)
    for (const path of new Bun.Glob(pattern).scanSync({ cwd: ROOT })) {
      if (path.includes('node_modules/') || isAllowed(path)) continue
      scanned += 1
      const lines = (await Bun.file(join(ROOT, path)).text()).split('\n')
      lines.forEach((line, index) => {
        if (ROLE_LITERAL.test(line)) offenders.push(`${path}:${index + 1}: ${line.trim()}`)
      })
    }
  return { offenders, scanned }
}

describe('the role vocabulary has one source', () => {
  test('no source file outside src/access/ writes a role literal', async () => {
    const { offenders, scanned } = await scan()
    expect(offenders).toEqual([])
    // Not vacuous: the scan reached the apps and the packages.
    expect(scanned).toBeGreaterThan(100)
  })

  test('the pattern catches a quoted role and nothing else', () => {
    for (const line of [`role: 'admin'`, `creatorRole: "owner"`, `['member']`])
      expect(ROLE_LITERAL.test(line)).toBe(true)
    for (const line of [`role: ROLES[0]`, `'administrator'`, `<p>owner</p>`, '`admin`', `'@tc96/admin'`])
      expect(ROLE_LITERAL.test(line)).toBe(false)
  })

  test('the owner itself writes the roles, so the scan would see them', async () => {
    expect(ROLE_LITERAL.test(await Bun.file(join(ROOT, OWNER, 'roles.ts')).text())).toBe(true)
  })

  test('every allowlist entry still exists, so a stale one is noticed', () => {
    for (const entry of Object.keys(ALLOWED))
      expect({ entry, exists: existsSync(join(ROOT, entry)) }).toEqual({ entry, exists: true })
  })
})
