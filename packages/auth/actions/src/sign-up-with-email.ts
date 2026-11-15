import type { SignUpInput } from '@tc96/auth-schemas/validators'
import type { AuthClient, SignUpResult } from './auth-client'
import { authErrorMessage, EMAIL_TAKEN_CODE } from './auth-messages'

/** What `signUpWithEmail` may add to the call. */
export type SignUpOptions = {
  /**
   * Where the verification link lands once the email is verified (Better Auth's `callbackURL`, an absolute URL on a
   * trusted origin). Without it, Better Auth uses `/` on its own base URL.
   */
  callbackURL?: string
}

/**
 * Creates an account with name, email and password through the Better Auth client. Name and email are trimmed; the
 * password goes as typed. Success resolves to `{ ok: true, verificationRequired }`: `true` when Better Auth answered
 * `token: null`, that is, it created the user without a session because the email must be verified first
 * (`requireEmailVerification`); the consumer must not go where a session is needed. A failed call resolves to
 * `{ ok: false }` with the pt-BR message of its code, never a throw, and an email already registered is marked
 * `field: 'email'`, so a form can show it on that field.
 */
export async function signUpWithEmail(
  client: AuthClient,
  input: SignUpInput,
  { callbackURL }: SignUpOptions = {},
): Promise<SignUpResult> {
  const { data, error } = await client.signUp.email({
    name: input.name.trim(),
    email: input.email.trim(),
    password: input.password,
    ...(callbackURL ? { callbackURL } : {}),
  })
  // `=== null`, not a falsy check: Better Auth answers `token: null` only when it opened no session.
  if (!error) return { ok: true, verificationRequired: data?.token === null }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, 'Não foi possível criar a conta.'),
    ...(error.code === EMAIL_TAKEN_CODE ? { field: 'email' as const } : {}),
  }
}
