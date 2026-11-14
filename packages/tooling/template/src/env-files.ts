import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The env files of the template: one per deployable app, plus the database's for drizzle-kit and the seed. */
export const ENV_DIRS = ['apps/api', 'apps/admin', 'apps/web', 'packages/infra/database']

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

/**
 * Copies each `<dir>/.env.example` to `<dir>/.env`, never over an existing `.env` (the write itself refuses one,
 * `flag: 'wx'`), readable by the owner only. In the api's new `.env`, a `BETTER_AUTH_SECRET` the example leaves out,
 * leaves empty or fills with a public placeholder gets a random secret, never printed. Returns one line per directory.
 */
export const prepareEnvFiles = (root: string, secret: () => string = randomSecret): string[] =>
  ENV_DIRS.map((dir) => {
    const example = join(root, dir, '.env.example')
    const env = join(root, dir, '.env')
    if (existsSync(env)) return `${dir}/.env: kept (it already exists)`
    if (!existsSync(example)) return `${dir}/.env: skipped (no .env.example)`

    const { text, note } =
      dir === 'apps/api' ? withSecret(readFileSync(example, 'utf8'), secret) : { text: readFileSync(example, 'utf8') }
    writeFileSync(env, text, { flag: 'wx', mode: 0o600 })
    return `${dir}/.env: created from .env.example${note ? `, ${note}` : ''}`
  })
