import { createAuth } from '@tc96/auth-config'
import * as schema from '@tc96/database/schemas'
import { createTestDb } from '@tc96/database/testing'
import { createApiApp } from '../src/app'
import { allowedOriginsFrom, type AuthEnv, authOptionsFrom } from '../src/auth-options'

/**
 * Run by test/auth-options.test.ts in a process of its own, with `NODE_ENV=development`, because Better Auth skips its
 * check of a `callbackURL` under `test`. Signs in as a native app does, with no `Origin`, and prints as JSON the status
 * for the app's own scheme, for another scheme, and for the app's scheme on an api without `MOBILE_APP_SCHEME`. Then
 * signs out with the session cookie and the header the app sends in place of `Origin`, on both apis.
 */
const env: AuthEnv = {
  BETTER_AUTH_SECRET: 'test-secret-at-least-32-characters-long',
  BETTER_AUTH_URL: 'http://localhost:3001',
  WEB_URL: 'http://localhost:3000',
  ADMIN_URL: 'http://localhost:4000',
}
const person = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'correct horse battery' }

const db = await createTestDb()
const post = (apiEnv: AuthEnv, path: string, body: unknown, headers: Record<string, string> = {}) =>
  createApiApp({
    db,
    allowedOrigins: allowedOriginsFrom(apiEnv),
    auth: createAuth(db, { schema, ...authOptionsFrom(apiEnv) }),
    log: () => {},
  }).handle(
    new Request(`http://localhost${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
    }),
  )
const signIn = async (apiEnv: AuthEnv, callbackURL: string) =>
  (await post(apiEnv, '/api/auth/sign-in/email', { email: person.email, password: person.password, callbackURL }))
    .status

const signOut = async (apiEnv: AuthEnv, appOrigin: string) => {
  const signedIn = await post(env, '/api/auth/sign-in/email', { email: person.email, password: person.password })
  const cookie = signedIn.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
  return (await post(apiEnv, '/api/auth/sign-out', {}, { cookie, 'expo-origin': appOrigin })).status
}

const withScheme: AuthEnv = { ...env, MOBILE_APP_SCHEME: 'tc96' }
await post(env, '/api/auth/sign-up/email', person)
console.log(
  JSON.stringify({
    nodeEnv: process.env.NODE_ENV,
    own: await signIn(withScheme, 'tc96://tasks'),
    other: await signIn(withScheme, 'other://tasks'),
    unset: await signIn(env, 'tc96://tasks'),
    signOut: await signOut(withScheme, 'tc96://'),
    signOutOther: await signOut(withScheme, 'other://'),
    signOutUnset: await signOut(env, 'tc96://'),
  }),
)
await db.$client.close()
