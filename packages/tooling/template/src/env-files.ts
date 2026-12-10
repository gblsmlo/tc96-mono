import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The env files `template:init` prepares: one per deployable app, plus the database's for drizzle-kit and the seed. */
export const ENV_DIRS = ['apps/api', 'apps/admin', 'apps/web', 'packages/infra/database']

/** Directories a copy must not enter: dependencies, build output, and a worktree's own copy of the tree. */
const SKIPPED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  '.output',
  '.tanstack',
  '.astro',
  '.test-output',
  '.claude',
])

const SECRET_KEY = 'BETTER_AUTH_SECRET'
const SECRET_LINE = new RegExp(`^${SECRET_KEY}=.*$`, 'm')

/** The public placeholders the template commits in place of a secret: never kept in a project's `.env`. */
export const SECRET_PLACEHOLDER = /^(dev|compose)-only-secret-change-me/

/** A random secret of 32 bytes, base64: what `openssl rand -base64 32` gives. */
export const randomSecret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64')

// The value of `key` in an env text, or undefined when the key is absent; `''` when it is present but empty.
const valueOf = (text: string, key: string) => {
  const line = text.split('\n').find((candidate) => candidate.startsWith(`${key}=`))
  return line === undefined ? undefined : line.slice(key.length + 1).trim()
}

/** The api's `.env` text with a real secret: the example's own value kept, a missing one or a placeholder replaced. */
const withSecret = (text: string, secret: () => string): { text: string; note?: string } => {
  const value = valueOf(text, SECRET_KEY)
  if (value !== undefined && value !== '' && !SECRET_PLACEHOLDER.test(value)) return { text }
  const line = `${SECRET_KEY}=${secret()}`
  if (value === undefined) return { text: `${text.replace(/\n?$/, '\n')}${line}\n`, note: `${SECRET_KEY} generated` }
  // A function replacement: a `$` in the secret is never read as a replacement pattern.
  return {
    text: text.replace(SECRET_LINE, () => line),
    note:
      value === ''
        ? `${SECRET_KEY} generated`
        : `${SECRET_KEY} set to a new random value (the example held a public placeholder)`,
  }
}

const envLabel = (dir: string) => (dir === '' ? '.env' : `${dir}/.env`)

/**
 * Copies `<dir>/.env.example` to `<dir>/.env`. Never over an existing `.env` (the write itself refuses one,
 * `flag: 'wx'`), and the new file is readable by the owner only. In `apps/api`, a `BETTER_AUTH_SECRET` the example
 * leaves out, leaves empty or fills with a public placeholder gets a random secret, never printed. Returns the
 * status line, or `undefined` when the directory has no `.env` and no `.env.example`.
 */
const copyEnvFile = (root: string, dir: string, secret: () => string): string | undefined => {
  const example = join(root, dir, '.env.example')
  const env = join(root, dir, '.env')
  const label = envLabel(dir)
  if (existsSync(env)) return `${label}: kept (it already exists)`
  if (!existsSync(example)) return undefined

  const { text, note } =
    dir === 'apps/api' ? withSecret(readFileSync(example, 'utf8'), secret) : { text: readFileSync(example, 'utf8') }
  writeFileSync(env, text, { flag: 'wx', mode: 0o600 })
  return `${label}: created from .env.example${note ? `, ${note}` : ''}`
}

/** Every `.env.example` under `root`, relative and with `/` separators, outside `SKIPPED_DIRS`. */
const envExamplesOf = (root: string, dir = ''): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => {
      const path = dir === '' ? entry.name : `${dir}/${entry.name}`
      if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : envExamplesOf(root, path)
      return entry.isFile() && entry.name === '.env.example' ? [path] : []
    })

const dirOfExample = (example: string) => (example === '.env.example' ? '' : example.slice(0, -'/.env.example'.length))

/**
 * Copies each directory of `ENV_DIRS` from `.env.example` to `.env`, never over an existing `.env`. A directory
 * with no example is reported as skipped. Returns one line per directory.
 */
export const prepareEnvFiles = (root: string, secret: () => string = randomSecret): string[] =>
  ENV_DIRS.map((dir) => copyEnvFile(root, dir, secret) ?? `${dir}/.env: skipped (no .env.example)`)

/**
 * Copies every `.env.example` in the tree to the `.env` beside it, never over an existing `.env`, with the same
 * secret rule as `prepareEnvFiles` for `apps/api`. One line per file, or a single line when the tree has none.
 */
export const copyEnvExamples = (root: string, secret: () => string = randomSecret): string[] => {
  const found = envExamplesOf(root)
  if (found.length === 0) return ['no .env.example found']
  return found.map(
    (example) => copyEnvFile(root, dirOfExample(example), secret) ?? `${example}: skipped (no .env.example)`,
  )
}
