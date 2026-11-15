import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// AUTH-03 (#71): only Better Auth's own verification link marks an email verified. Setting the column by hand on a
// path a visitor reaches (a sign-up that "provisions" the user verified, an invitation shortcut) defeats
// `requireEmailVerification` and `requireEmailVerificationOnInvitation`: anyone could sign up with an address they do
// not own and accept the invitations sent to it.
//
// What the scan reads: every `{apps,packages}/**/src/**` source file (`.ts`, `.tsx`, `.js`, `.astro`, `.sql` and
// alike), comments and strings included, and every migration in `packages/infra/database/drizzle/*.sql`. It reads
// the text, not the syntax tree, with whitespace and line breaks allowed between the parts of a match.
//
// What it catches, for `emailVerified` or `email_verified` (any case, quoted or not):
// - a key or an assignment with a truthy literal or a coercion: `: true`, `= true`, `'true'`, `!0`, `!!x`,
//   `Boolean(x)`, `` sql`true` `` (not `==`, `===`, `!==` nor `=>`);
// - the shorthand property `{ emailVerified }` or `{ a, emailVerified }`, unless it is a destructuring pattern
//   (`const { emailVerified } = …`, `({ emailVerified }) =>`, `({ emailVerified }: T)`);
// - a column default of true: `.default(true)` in a schema, `DEFAULT true` or `SET DEFAULT true` in SQL, and
//   `"email_verified" = true` in an `UPDATE`.
//
// What it does not catch: a value computed elsewhere and passed under another name (`{ ...flags }`,
// `set(column, value)`), an `INSERT … VALUES (…, true)` that does not name the column next to its value, a raw query
// built at run time, and code outside `src/**` (tests, scripts in config files). Review still owns those.

const REPOSITORY_ROOT = join(import.meta.dir, '..', '..', '..')

/**
 * The files allowed to set the column, each with its reason. A path ending in `/` covers its folder. A new entry
 * needs a reason a reviewer accepts: no public request may reach it.
 */
const ALLOWED: Record<string, string> = {
  'packages/infra/database/src/seeds/':
    'development data written by `db:seed`, which refuses NODE_ENV=production and no request reaches; it may seed verified users',
}

const COLUMN = String.raw`\bemail_?verified\b["'\x60]?`

/** A key or an assignment whose value is true or forced to a boolean. */
const TRUTHY_VALUE = new RegExp(
  String.raw`${COLUMN}\s*(?::|=(?![=>]))\s*(?:["']?true\b["']?|!0\b|!!|sql\s*\x60\s*true\s*\x60)`,
  'gi',
)
/** `Boolean(…)` as the value: case-sensitive, so a drizzle `boolean()` column is not one. */
const COERCED_VALUE = /\b(?:emailVerified|email_verified)\b["'\x60]?\s*(?::|=(?![=>]))\s*Boolean\s*\(/g
/** A column default of true: drizzle's `.default(true)` on the same declaration, or SQL's `DEFAULT true`. */
const TRUE_DEFAULT = new RegExp(String.raw`${COLUMN}[^;\n]*?(?:\.default\(\s*true\s*\)|\bdefault\s+true\b)`, 'gi')
/** The shorthand property `emailVerified` between `{` or `,` and `,` or `}`. */
const SHORTHAND = /[{,]\s*emailVerified\s*(?=[,}])/g

/** Whether the braces around `index` are a destructuring pattern rather than an object literal. */
const isDestructuring = (text: string, index: number) => {
  const open = text.lastIndexOf('{', index)
  const close = text.indexOf('}', index)
  if (open < 0 || close < 0) return false
  const before = text.slice(Math.max(0, open - 12), open)
  const after = text.slice(close + 1, close + 40)
  return /\b(?:const|let|var)\s*$/.test(before) || /^\s*(?:=(?![=>])|\)\s*(?:=>|\{|:)|:)/.test(after)
}

/** The 1-based lines of `text` where a by-hand verification is set. */
const verifiedByHand = (text: string): number[] => {
  const indexes: number[] = []
  for (const pattern of [TRUTHY_VALUE, COERCED_VALUE, TRUE_DEFAULT])
    for (const match of text.matchAll(pattern)) indexes.push(match.index)
  for (const match of text.matchAll(SHORTHAND)) if (!isDestructuring(text, match.index)) indexes.push(match.index)
  const lines = indexes.map((index) => text.slice(0, index).split('\n').length)
  return [...new Set(lines)].sort((a, b) => a - b)
}

const SOURCES = new Bun.Glob('{apps,packages}/**/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,astro,sql}')
const MIGRATIONS = new Bun.Glob('packages/infra/database/drizzle/*.sql')

const isAllowed = (path: string) =>
  Object.keys(ALLOWED).some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry))

const scanned = () =>
  [...SOURCES.scanSync({ cwd: REPOSITORY_ROOT }), ...MIGRATIONS.scanSync({ cwd: REPOSITORY_ROOT })].filter(
    (path) => !path.includes('/node_modules/') && !path.includes('/dist/'),
  )

const offenders = () => {
  const found: string[] = []
  for (const path of scanned()) {
    if (isAllowed(path)) continue
    const text = readFileSync(join(REPOSITORY_ROOT, path), 'utf8')
    for (const line of verifiedByHand(text)) found.push(`${path}:${line}: ${text.split('\n')[line - 1]?.trim()}`)
  }
  return found
}

describe('no emailVerified bypass', () => {
  test('no src/** nor migration of the repository marks an email verified outside the allowlist', () => {
    expect(offenders()).toEqual([])
  })

  test('the scan reaches the sources of the apps and the packages, and the migrations', () => {
    const paths = scanned()
    expect(paths).toContain('apps/api/src/index.ts')
    expect(paths).toContain('packages/auth/config/src/create-auth.ts')
    expect(paths).toContain('packages/infra/database/src/schemas/users.ts')
    expect(paths).toContain('packages/infra/database/src/seeds/users.ts')
    expect(paths).toContain('packages/infra/database/drizzle/0001_auth.sql')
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
    "emailVerified: 'true'",
    'emailVerified: !!body.verified',
    'emailVerified: Boolean(invite)',
    'await db.insert(users).values({ name, email, emailVerified })',
    'const row = { emailVerified }',
    'return { id, emailVerified, name }',
    'emailVerified: boolean().notNull().default(true)',
    'ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT true NOT NULL;',
    'ALTER TABLE "users" ALTER COLUMN "email_verified" SET DEFAULT true;',
  ])('flags %p', (line) => {
    expect(verifiedByHand(line)).toEqual([1])
  })

  test('flags a value split across lines, on the line of the column', () => {
    const text = ['await db.update(users).set({', '  name,', '  emailVerified:', '    true,', '})'].join('\n')
    expect(verifiedByHand(text)).toEqual([3])
    expect(verifiedByHand('const data = {\n  emailVerified\n}')).toEqual([1])
  })

  test.each([
    'emailVerified: false',
    'emailVerified: boolean().notNull().default(false)',
    'ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT false NOT NULL;',
    'if (user.emailVerified === true) return',
    'if (user.emailVerified == true) return',
    'if (user.emailVerified !== true) return',
    'emailVerified: row.emailVerified',
    'const emailVerifiedTrue = 1',
    'const { emailVerified } = session.user',
    'for (const { emailVerified } of rows) count(emailVerified)',
    'const pick = ({ emailVerified }) => emailVerified',
    'function f({ id, emailVerified }: User) {}',
    'emailVerified: z.boolean()',
    'emailVerified: boolean',
  ])('lets %p through', (line) => {
    expect(verifiedByHand(line)).toEqual([])
  })
})
