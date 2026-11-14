import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** The env files of the template: one per deployable app, plus the database's for drizzle-kit and the seed. */
export const ENV_DIRS = ['apps/api', 'apps/admin', 'apps/web', 'packages/infra/database']

const SECRET_KEY = 'BETTER_AUTH_SECRET'

/** A random secret of 32 bytes, base64: what `openssl rand -base64 32` gives. */
export const randomSecret = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64')

// The value of `key` in an env text, or undefined when the key is absent; `''` when it is present but empty.
const valueOf = (text: string, key: string) => {
  const line = text.split('\n').find((candidate) => candidate.startsWith(`${key}=`))
  return line === undefined ? undefined : line.slice(key.length + 1).trim()
}

/**
 * Copies each `<dir>/.env.example` to `<dir>/.env`, never over an existing `.env`. In the api's new `.env`, a
 * `BETTER_AUTH_SECRET` that the example leaves out or empty gets a random secret (never printed); a value the example
 * carries for development stays. Returns one line per directory, for the log.
 */
export const prepareEnvFiles = (root: string, secret: () => string = randomSecret): string[] =>
  ENV_DIRS.map((dir) => {
    const example = join(root, dir, '.env.example')
    const env = join(root, dir, '.env')
    if (existsSync(env)) return `${dir}/.env: kept (it already exists)`
    if (!existsSync(example)) return `${dir}/.env: skipped (no .env.example)`

    let text = readFileSync(example, 'utf8')
    let generated = false
    if (dir === 'apps/api' && !valueOf(text, SECRET_KEY)) {
      const line = `${SECRET_KEY}=${secret()}`
      text =
        valueOf(text, SECRET_KEY) === undefined
          ? `${text.replace(/\n?$/, '\n')}${line}\n`
          : text.replace(new RegExp(`^${SECRET_KEY}=.*$`, 'm'), line)
      generated = true
    }
    writeFileSync(env, text)
    return `${dir}/.env: created from .env.example${generated ? `, ${SECRET_KEY} generated` : ''}`
  })
