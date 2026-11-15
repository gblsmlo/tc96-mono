import type { SignUpInput } from '@tc96/auth-schemas/validators'
import type { AuthClient, SignUpResult } from './auth-client'
import { authErrorMessage, EMAIL_TAKEN_CODE } from './auth-messages'
import { reachClient } from './reach-client'

/** What `signUpWithEmail` may add to the call. */
export type SignUpOptions = {
  /**
   * Where the verification link lands once the email is verified (Better Auth's `callbackURL`, an absolute URL on a
   * trusted origin). Without it, Better Auth uses `/` on its own base URL.
   */
  callbackURL?: string
}

const FALLBACK = 'Não foi possível criar a conta.'

/**
 * Creates an account with name, email and password through the Better Auth client. Name and email are trimmed; the
 * password goes as typed. Success resolves to `{ ok: true, verificationRequired }`, read from Better Auth's answer:
 * `data.token` a string is a session (`false`); `data.token === null` is an account created without a session because
 * the email must be verified first (`requireEmailVerification`, `true`), and the consumer must not go where a session
 * is needed. Any other success body (`null`, `{}`, a token of another type) fails closed, as `{ ok: false }` with the
 * fallback message; only a response with no `data` at all (a test double) counts as a session. A failed call resolves
 * to `{ ok: false }` with the pt-BR message of its code, and an email already registered is marked `field: 'email'`, so
 * a form can show it on that field. It never throws: a call that never reached the api (`fetch` failed) resolves to
 * `{ ok: false, message: NETWORK_ERROR_MESSAGE }`.
 */
export async function signUpWithEmail(
  client: AuthClient,
  input: SignUpInput,
  { callbackURL }: SignUpOptions = {},
): Promise<SignUpResult> {
  const { data, error } = await reachClient(() =>
    client.signUp.email({
      name: input.name.trim(),
      email: input.email.trim(),
      password: input.password,
      ...(callbackURL ? { callbackURL } : {}),
    }),
  )
  if (!error) {
    if (data === undefined || typeof data?.token === 'string') return { ok: true, verificationRequired: false }
    // `=== null`, not a falsy check: Better Auth answers `token: null` only when it created the user without a session.
    if (data?.token === null) return { ok: true, verificationRequired: true }
    return { ok: false, message: FALLBACK }
  }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, FALLBACK),
    ...(error.code === EMAIL_TAKEN_CODE ? { field: 'email' as const } : {}),
  }
}
