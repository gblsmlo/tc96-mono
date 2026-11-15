import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// AUTH-03 (#71): only Better Auth's own verification link marks an email verified. Setting the column by hand on a
// path a visitor reaches (a sign-up that "provisions" the user verified, an invitation shortcut) defeats
// `requireEmailVerification` and `requireEmailVerificationOnInvitation`: anyone could sign up with an address they do
// not own and accept the invitations sent to it. This scans the `src/**` of every app and package, comments included.

const REPOSITORY_ROOT = join(import.meta.dir, '..', '..', '..')

/**
 * The files allowed to set the column, each with its reason. A path ending in `/` covers its folder. A new entry
 * needs a reason a reviewer accepts: no public request may reach it.
 */
const ALLOWED: Record<string, string> = {
  'packages/infra/database/src/seeds/':
    'development data written by `db:seed`, which refuses NODE_ENV=production and no request reaches; it may seed verified users',
}

/** `emailVerified: true`, `emailVerified = true`, `"email_verified" = true`, `emailVerified: !0` and alike. */
const VERIFIED_BY_HAND = /\bemail_?verified\b["'`]?\s*(?::|=(?!=))\s*(?:true\b|!0\b|sql`\s*true\s*`)/i

const SOURCES = new Bun.Glob('{apps,packages}/**/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,astro,sql}')

const isAllowed = (path: string) =>
  Object.keys(ALLOWED).some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry))

const offenders = () => {
  const found: string[] = []
  for (const path of SOURCES.scanSync({ cwd: REPOSITORY_ROOT })) {
    if (path.includes('/node_modules/') || path.includes('/dist/') || isAllowed(path)) continue
    readFileSync(join(REPOSITORY_ROOT, path), 'utf8')
      .split('\n')
      .forEach((line, index) => {
        if (VERIFIED_BY_HAND.test(line)) found.push(`${path}:${index + 1}: ${line.trim()}`)
      })
  }
  return found
}

describe('no emailVerified bypass', () => {
  test('no src/** of the repository marks an email verified outside the allowlist', () => {
    expect(offenders()).toEqual([])
  })

  test('the scan reaches the sources of the apps and the packages', () => {
    const paths = [...SOURCES.scanSync({ cwd: REPOSITORY_ROOT })]
    expect(paths).toContain('apps/api/src/index.ts')
    expect(paths).toContain('packages/auth/config/src/create-auth.ts')
    expect(paths).toContain('packages/infra/database/src/seeds/users.ts')
  })

  test('every allowlisted path exists and has a reason', () => {
    for (const [path, reason] of Object.entries(ALLOWED)) {
      expect(existsSync(join(REPOSITORY_ROOT, path)), path).toBe(true)
      expect(reason.length, path).toBeGreaterThan(20)
    }
  })

  test.each([
    'await db.update(users).set({ emailVerified: true })',
    'emailVerified:true,',
    "{ 'emailVerified': true }",
    'user.emailVerified = true',
    'update users set "email_verified" = true',
    'data: { emailVerified: !0 }',
    'emailVerified: sql`true`',
  ])('flags %p', (line) => {
    expect(VERIFIED_BY_HAND.test(line)).toBe(true)
  })

  test.each([
    'emailVerified: false',
    'emailVerified: boolean().notNull().default(false)',
    'if (user.emailVerified === true) return',
    'emailVerified: row.emailVerified',
    'const emailVerifiedTrue = 1',
  ])('lets %p through', (line) => {
    expect(VERIFIED_BY_HAND.test(line)).toBe(false)
  })
})
