import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

// The role vocabulary has one source, `src/access/` of this package (AUTHZ-01). A role written in code anywhere else
// in the repository's source fails here: import `ROLES`, `CREATOR_ROLE`, `DEFAULT_ROLE` or `ROLE_GRANTS` from
// `@tc96/auth-schemas/access` instead, or add the file below with the reason it cannot.
//
// "Written in code" is a string literal in single quotes, double quotes or backticks (`'owner'`, `"admin"`, a
// template `member`), or an unquoted object key (`{ owner: … }`). Comments are stripped first: they name the roles
// in prose and in Markdown code spans, and are not code.
//
// A guard, not a proof: a role built at runtime (`'own' + 'er'`, `['ad', 'min'].join('')`) passes, as does any
// computed string. It catches the literal someone writes by habit; review catches the rest.

const ROOT = join(import.meta.dir, '..', '..', '..', '..')
const OWNER = 'packages/auth/schemas/src/access/'
const ROLE_LITERAL = /(['"`])(owner|admin|member)\1/
const ROLE_KEY = /(?:^|[{,])\s*(owner|admin|member)\??\s*:(?!:)/
const isRoleInCode = (line: string) => ROLE_LITERAL.test(line) || ROLE_KEY.test(line)

/**
 * The source without its comments, newlines kept so line numbers still match. A small scanner, not a regex: it walks
 * the code and the string literals (single, double and template quotes, with their escapes), so a `/*` or a `//`
 * inside a string (a glob, a URL) stays code. A single- or double-quoted string ends at its line, as in JavaScript.
 * It does not parse regex literals: a quote inside one opens a string up to the end of that line at most.
 */
const stripComments = (code: string) => {
  let out = ''
  let i = 0
  while (i < code.length) {
    const char = code[i] ?? ''
    const next = code[i + 1]
    if (char === '/' && next === '/') {
      while (i < code.length && code[i] !== '\n') {
        out += ' '
        i += 1
      }
    } else if (char === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2)
      const stop = end === -1 ? code.length : end + 2
      out += code.slice(i, stop).replace(/[^\n]/g, ' ')
      i = stop
    } else if (char === "'" || char === '"' || char === '`') {
      out += char
      i += 1
      while (i < code.length && code[i] !== char && (char === '`' || code[i] !== '\n')) {
        if (code[i] === '\\') {
          out += code.slice(i, i + 2)
          i += 2
        } else {
          out += code[i]
          i += 1
        }
      }
      if (i < code.length && code[i] === char) {
        out += char
        i += 1
      }
    } else {
      out += char
      i += 1
    }
  }
  return out
}
const SOURCES = ['apps/*/src/**/*.{ts,tsx,js,jsx,mjs,cjs,astro}', 'packages/**/src/**/*.{ts,tsx,js,jsx,mjs,cjs,astro}']

/**
 * Paths (a file, or a folder ending in `/`) allowed to write a role, each with the reason. The migrations
 * (`packages/infra/database/drizzle/`) sit outside `src/`, so the scan never reaches them.
 */
const ALLOWED: Record<string, string> = {
  'packages/infra/database/src/schemas/auth.ts':
    "the default of `members.role`, Better Auth's own default; an infra package may not import a contract",
  'apps/playwright/src/web-servers.ts': 'the Playwright server named after the admin app, not a role',
  'packages/tooling/dev-proxy/src/main.ts': 'the upstream named after the admin app, not a role',
  'apps/admin/src/features/auth/pages/members-page.tsx':
    "the `member` resource of Better Auth's statements, asked to `roleCan`, not a role",
  'apps/admin/src/features/auth/pages/workspaces-page.tsx':
    "the `member` resource of Better Auth's statements, which putting a person in a workspace asks, not a role",
  'packages/ui/src/lib/vocabulary.ts':
    'the `owner` property of a record (its Responsável), copied from tc96-ui by `@tc96/cli`, not a role',
  'packages/ui/src/vocabulary.ts':
    'the `owner` property label of a record (its Responsável), copied from tc96-ui by `@tc96/cli`, not a role',
  'packages/ui/src/patterns/collection/lib/define-collection.ts':
    'a parameter named `member` (a member of a definition list), copied from tc96-ui by `@tc96/cli`, not a role',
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
      const lines = stripComments(await Bun.file(join(ROOT, path)).text()).split('\n')
      lines.forEach((line, index) => {
        if (isRoleInCode(line)) offenders.push(`${path}:${index + 1}: ${line.trim()}`)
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

  test('the patterns catch a role in a literal or as a key, and nothing else', () => {
    const caught = [
      `role: 'admin'`,
      `creatorRole: "owner"`,
      `['member']`,
      'const role = `admin`',
      `const grants = { owner: ['update'] }`,
      `  admin: accessControl.newRole(grants),`,
      `{ id: 1, member?: true }`,
    ]
    for (const line of caught) expect({ line, caught: isRoleInCode(line) }).toEqual({ line, caught: true })
    const ignored = [
      `role: ROLES[0]`,
      `'administrator'`,
      '`admin-panel`',
      `<p>owner</p>`,
      `'@tc96/admin'`,
      `ROLE_GRANTS.owner`,
      `const isOwner = (member: Member) => member.role`,
      `cond ? owner : admin`,
      `owner::method`,
    ]
    for (const line of ignored) expect({ line, caught: isRoleInCode(line) }).toEqual({ line, caught: false })
  })

  test('comments are stripped, lines and URLs kept', () => {
    const code = [
      `/**`,
      ` * \`owner\` and \`admin\` hold it; \`member\` does not.`,
      ` */`,
      `const url = 'http://example.com' // the 'admin' app`,
      `const role = 'member' /* inline */`,
    ].join('\n')
    const lines = stripComments(code).split('\n')
    expect(lines).toHaveLength(5)
    expect(lines.map(isRoleInCode)).toEqual([false, false, false, false, true])
    expect(lines[3]).toContain(`'http://example.com'`)
  })

  test('a comment marker inside a string stays code: the two misses of the review', () => {
    // A `/*` in a glob once blanked every line up to the next `*/`, the role below included.
    const glob = [`const sources = 'apps/*/src'`, `const role = 'admin'`, `/* a comment */`].join('\n')
    expect(stripComments(glob).split('\n').map(isRoleInCode)).toEqual([false, true, false])
    // A `//` in a string once cut the rest of its line, the role after it included.
    const url = `const url = "a//b"; const role = 'owner'`
    expect(isRoleInCode(stripComments(url))).toBe(true)
    // An escaped quote does not close the string, and a template spans lines.
    const escaped = [
      `const s = 'it\\'s /* not a comment'`,
      'const t = `line',
      `/* still the template */ 'member'\``,
    ].join('\n')
    expect(stripComments(escaped)).toBe(escaped)
  })

  test('the owner itself writes the roles, so the scan would see them', async () => {
    expect(isRoleInCode(await Bun.file(join(ROOT, OWNER, 'roles.ts')).text())).toBe(true)
    expect(isRoleInCode(await Bun.file(join(ROOT, OWNER, 'grants.ts')).text())).toBe(true)
  })

  test('every allowlist entry still exists, so a stale one is noticed', () => {
    for (const entry of Object.keys(ALLOWED))
      expect({ entry, exists: existsSync(join(ROOT, entry)) }).toEqual({ entry, exists: true })
  })
})
