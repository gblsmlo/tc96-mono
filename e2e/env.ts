// The local default hosts (ADR-0004): every app on `localhost`, each on its port, the session cookie host-only
// (`AUTH_COOKIE_DOMAIN` empty). The E2E database is its own, so `test:e2e` never empties a developer's `tc96`.

// Opt-in (ADR-0004, gap Q16): `E2E_LOCALHOST_NAME=<name>` runs the same journeys on `<name>.localhost`,
// `app.<name>.localhost` and `api.<name>.localhost`, with the cookie on `Domain=<name>.localhost`. Tried once and
// reported, never gated: the default run stays on plain `localhost`.
const name = process.env.E2E_LOCALHOST_NAME ?? ''
const host = (prefix: string) => (name ? `${prefix}${name}.localhost` : 'localhost')

export const API_URL = `http://${host('api.')}:3000`
export const ADMIN_URL = `http://${host('app.')}:4000`
export const WEB_URL = `http://${host('')}:5000`
export const AUTH_COOKIE_DOMAIN = name ? `${name}.localhost` : ''

export const DATABASE_NAME = 'tc96_e2e'
export const ADMIN_DATABASE_URL =
  process.env.E2E_ADMIN_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres'
export const DATABASE_URL = ADMIN_DATABASE_URL.replace(/\/[^/]*$/, `/${DATABASE_NAME}`)

export const SECRET = 'e2e-only-secret-0123456789abcdef0123456789abcdef'

// Set by the seed (`@tc96/database/seeds`): the workspace owner and the password every seeded user signs in with.
export const OWNER = { email: 'dono@estudio-exemplo.test', name: 'Marina Souza', password: 'tc96-dev-password' }
export const SEEDED_SLUG = 'estudio-exemplo'
