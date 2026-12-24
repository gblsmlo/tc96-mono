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
// What it catches, for `emailVerified` or `email_verified` (any case; bare, quoted or computed as
// `['emailVerified']` or `[users.emailVerified.name]`):
// - a key or an assignment with a truthy value: `: true`, `= true`, `'true'`, `'t'`, `!0`, `!!x`, `Boolean(x)`,
//   `(true)`, `NOT false`, `` sql`true` ``, or a fallback to true (`x ?? true`, `x || true`); not `==`, `===`, `!==`
//   nor `=>`, and not a SQL comparison right after `WHERE`, `AND`, `OR`, `ON`, `WHEN` or `NOT`;
// - the shorthand property `{ emailVerified }` or `{ a, emailVerified }`, unless its braces are a destructuring
//   pattern, nested ones included (`const { user: { emailVerified } } = …`, `const [{ emailVerified }] = …`,
//   `({ emailVerified }) =>`, `({ emailVerified }: T)`);
// - a drizzle column of it (`emailVerified: boolean(…)` or `boolean('email_verified')`) whose declaration, up to its
//   own `,` across lines, has `.default(true)`, `.default(!0)`, `` .default(sql`true`) ``, `.$defaultFn(() => true)`,
//   `.$default(…)` or `.$onUpdate(…)` with true;
// - SQL: a `"email_verified" boolean` declaration with `DEFAULT true`, `'t'`, `'true'` or `(true)`, bounded to that
//   column (up to its `,`), `ALTER COLUMN … SET DEFAULT true`, and `SET (…, email_verified) = (…, true)`.
// A `.omit({ … })` or `.pick({ … })` mask is skipped: `{ emailVerified: true }` there picks a field, it sets nothing.
//
// What it does not catch: a value computed elsewhere and passed under another name (`{ ...flags }`,
// `set(column, value)`), an `INSERT … VALUES (…, true)` that does not name the column next to its value, a raw query
// built at run time, and code outside `src/**` (tests, scripts in config files). Review still owns those.

const REPOSITORY_ROOT = join(import.meta.dir, '..', '..', '..', '..')

/**
 * The files allowed to set the column, each with its reason. A path ending in `/` covers its folder. A new entry
 * needs a reason a reviewer accepts: no public request may reach it.
 */
const ALLOWED: Record<string, string> = {
  'packages/infra/database/src/seeds/':
    'development data written by `db:seed`, which refuses NODE_ENV=production and no request reaches; it may seed verified users',
}

const NAME = String.raw`\bemail_?verified\b`
/** The column as a key or a target: bare, quoted, or computed (`['emailVerified']`, `[users.emailVerified.name]`). */
const KEY = String.raw`(?:\[[^\]\n]*${NAME}[^\]\n]*\]|["'\x60]?${NAME}["'\x60]?)`
/** Not the right side of a SQL condition (`WHERE email_verified = true` compares, it sets nothing). */
const NOT_A_CONDITION = String.raw`(?<!\b(?:where|and|or|on|when|not)\s+)`
const ASSIGN = String.raw`\s*(?::|=(?![=>]))\s*`
const TRUE = String.raw`(?:["']?true\b["']?|'t'|!0\b|!!|not\s+false\b|\(\s*true\s*\)|sql\s*\x60\s*true\s*\x60)`

/** A key or an assignment whose value is true. */
const TRUTHY_VALUE = new RegExp(`${NOT_A_CONDITION}${KEY}${ASSIGN}${TRUE}`, 'gi')
/** A value that falls back to true: `x ?? true`, `x || true`. */
const FALLBACK_TRUE = new RegExp(
  String.raw`${NOT_A_CONDITION}${KEY}${ASSIGN}[^,;}\n]*?(?:\?\?|\|\|)\s*(?:true\b|!0\b)`,
  'gi',
)
/** `Boolean(…)` as the value: case-sensitive, so a drizzle `boolean()` column is not one. */
const COERCED_VALUE = new RegExp(
  String.raw`(?:\[[^\]\n]*\b(?:emailVerified|email_verified)\b[^\]\n]*\]|\b(?:emailVerified|email_verified)\b["'\x60]?)\s*(?::|=(?![=>]))\s*Boolean\s*\(`,
  'g',
)
/** The start of a drizzle column of it: `emailVerified: boolean(` or `boolean('email_verified'`. */
const DRIZZLE_COLUMN = new RegExp(
  String.raw`(?:${NAME}["'\x60]?\s*:\s*boolean\s*\(|boolean\s*\(\s*["'\x60]email_verified["'\x60])`,
  'gi',
)
/** A true default in a drizzle declaration. */
const DRIZZLE_TRUE_DEFAULT =
  /\.(?:default\s*\(\s*(?:true\b|!0\b|sql\s*`\s*true\s*`)|\$(?:default|defaultFn|onUpdate|onUpdateFn)\s*\(\s*\(\s*\)\s*=>\s*(?:true\b|!0\b))/i
/** A SQL column declaration with a true default, bounded to that column. */
const SQL_COLUMN_DEFAULT =
  /["'`]?\bemail_verified\b["'`]?\s+boolean\b[^,;\n]*?\bdefault\s*\(?\s*(?:true\b|'t(?:rue)?')/gi
/** `ALTER COLUMN "email_verified" SET DEFAULT true`. */
const SQL_SET_DEFAULT = /["'`]?\bemail_verified\b["'`]?\s+set\s+default\s*\(?\s*(?:true\b|'t(?:rue)?')/gi
/** `SET (a, email_verified) = (x, true)`. */
const SQL_TUPLE = /\bset\s*\(([^()]*)\)\s*=\s*\(([^()]*)\)/gi
const SQL_TRUE = /^(?:true|'t'|'true'|not\s+false)$/i
/** The shorthand property `emailVerified` between `{` or `,` and `,` or `}`. */
const SHORTHAND = /[{,]\s*emailVerified\s*(?=[,}])/g
/** A `.omit({ … })` or `.pick({ … })` mask, whose `true` picks a field. */
const MASK = /\.(?:omit|pick)\s*\(\s*\{/g

/** The index of the `{` that encloses `index`, or -1. */
const enclosingOpen = (text: string, index: number) => {
  let depth = 0
  for (let i = index - 1; i >= 0; i -= 1) {
    if (text[i] === '}') depth += 1
    else if (text[i] === '{') {
      if (depth === 0) return i
      depth -= 1
    }
  }
  return -1
}

/** The index of the `}` that closes the `{` at `open`, or -1. */
const matchingClose = (text: string, open: number) => {
  let depth = 0
  for (let i = open; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1
    else if (text[i] === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

/** Where a declaration that starts at `start` ends: its `,` or `;` at depth 0, or the bracket that closes its parent. */
const declarationEnd = (text: string, start: number) => {
  let depth = 0
  for (let i = start; i < text.length; i += 1) {
    const char = text[i]
    if (char === '(' || char === '[' || char === '{') depth += 1
    else if (char === ')' || char === ']' || char === '}') {
      if (depth === 0) return i
      depth -= 1
    } else if ((char === ',' || char === ';') && depth === 0) return i
  }
  return text.length
}

/** Whether the braces around `index` are a destructuring pattern, nested ones included, rather than an object literal. */
const isDestructuring = (text: string, index: number) => {
  let open = enclosingOpen(text, index)
  for (let level = 0; open >= 0 && level < 8; level += 1) {
    const close = matchingClose(text, open)
    if (close < 0) return false
    const before = text.slice(Math.max(0, open - 16), open)
    const after = text.slice(close + 1, close + 80).replace(/^[\s\]]*/, '')
    if (/\b(?:const|let|var)\s*\[?\s*$/.test(before)) return true
    if (/^(?:=(?![=>])|\)\s*(?:=>|\{)|:\s*[^=;?]*?\)\s*(?:=>|\{|:))/.test(after)) return true
    // A pattern nested in a bigger one (`{ user: { emailVerified } }`, `[{ emailVerified }]`): judge the outer one.
    if (!/^[,}]/.test(after) && !/[:,[{]\s*$/.test(before)) return false
    open = enclosingOpen(text, open)
  }
  return false
}

/** `text` with the inside of every `.omit({ … })` and `.pick({ … })` mask blanked, its line breaks kept. */
const withoutMasks = (text: string) => {
  let out = text
  for (const match of text.matchAll(MASK)) {
    const open = match.index + match[0].length - 1
    const close = matchingClose(text, open)
    if (close < 0) continue
    out = out.slice(0, open + 1) + out.slice(open + 1, close).replace(/[^\n]/g, ' ') + out.slice(close)
  }
  return out
}

/** The 1-based lines of `text` where a by-hand verification is set. */
const verifiedByHand = (source: string): number[] => {
  const text = withoutMasks(source)
  const indexes: number[] = []
  for (const pattern of [TRUTHY_VALUE, FALLBACK_TRUE, COERCED_VALUE, SQL_COLUMN_DEFAULT, SQL_SET_DEFAULT])
    for (const match of text.matchAll(pattern)) indexes.push(match.index)
  for (const match of text.matchAll(DRIZZLE_COLUMN))
    if (DRIZZLE_TRUE_DEFAULT.test(text.slice(match.index, declarationEnd(text, match.index)))) indexes.push(match.index)
  for (const match of text.matchAll(SQL_TUPLE)) {
    const columns = (match[1] ?? '').split(',').map((column) => column.trim().replace(/["'`]/g, ''))
    const values = (match[2] ?? '').split(',').map((value) => value.trim())
    const at = columns.findIndex((column) => /^email_?verified$/i.test(column))
    if (at >= 0 && SQL_TRUE.test(values[at] ?? '')) indexes.push(match.index)
  }
  for (const match of text.matchAll(SHORTHAND)) if (!isDestructuring(text, match.index + 1)) indexes.push(match.index)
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
    'emailVerified: boolean().notNull().$defaultFn(() => true),',
    'emailVerified: boolean().default(sql`true`),',
    'emailVerified: boolean().default(!0),',
    "verified: boolean('email_verified').default(true),",
    "{ ['emailVerified']: true }",
    '{ [users.emailVerified.name]: true }',
    'emailVerified: body.verified ?? true',
    'emailVerified: body.verified || true',
    `ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT 'true' NOT NULL;`,
    'ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT (true) NOT NULL;',
    `UPDATE "users" SET "email_verified" = 't' WHERE id = 1`,
    'UPDATE users SET email_verified = NOT false',
    "UPDATE users SET (name, email_verified) = ('x', true) WHERE id = 1",
    'const row = flag ? { emailVerified } : null',
  ])('flags %p', (line) => {
    expect(verifiedByHand(line)).toEqual([1])
  })

  test('flags a value split across lines, on the line of the column', () => {
    const text = ['await db.update(users).set({', '  name,', '  emailVerified:', '    true,', '})'].join('\n')
    expect(verifiedByHand(text)).toEqual([3])
    expect(verifiedByHand('const data = {\n  emailVerified\n}')).toEqual([1])
    const column = [
      "export const users = pgTable('users', {",
      '  emailVerified: boolean()',
      '    .notNull()',
      '    .default(true),',
      '})',
    ]
    expect(verifiedByHand(column.join('\n'))).toEqual([2])
  })

  test('skips an .omit() or .pick() mask, on one line or several', () => {
    expect(verifiedByHand('userSelect.omit({ emailVerified: true })')).toEqual([])
    expect(verifiedByHand('userSelect.pick({ id: true, emailVerified: true })')).toEqual([])
    expect(verifiedByHand(['userSelect.omit({', '  image: true,', '  emailVerified: true,', '})'].join('\n'))).toEqual(
      [],
    )
    // A mask does not hide a write next to it.
    expect(verifiedByHand('db.update(users).set({ emailVerified: true }).returning(cols.pick({ id: true }))')).toEqual([
      1,
    ])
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
    'const { user: { emailVerified } } = session',
    'const [{ emailVerified }] = rows',
    'const { a, b: { c, emailVerified } } = data',
    'ALTER TABLE "users" ADD COLUMN "email_verified" boolean DEFAULT false NOT NULL, ADD COLUMN "active" boolean DEFAULT true;',
    'emailVerified: boolean().default(false), active: boolean().default(true),',
    'SELECT * FROM users WHERE email_verified = true',
    'SELECT id FROM users WHERE active AND email_verified = true',
  ])('lets %p through', (line) => {
    expect(verifiedByHand(line)).toEqual([])
  })
})
