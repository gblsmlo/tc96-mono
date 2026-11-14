import type { SignInInput } from '@tc96/auth-schemas/validators'
import type { AuthClient, AuthResult } from './auth-client'
import { authErrorMessage } from './auth-messages'

/**
 * Signs in with email and password through the Better Auth client. The email is trimmed; the password goes as typed.
 * A failed call resolves to `{ ok: false }` with the pt-BR message of its code, never a throw.
 */
export async function signInWithEmail(client: AuthClient, input: SignInInput): Promise<AuthResult> {
  const { error } = await client.signIn.email({ email: input.email.trim(), password: input.password })
  if (!error) return { ok: true }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, 'Não foi possível autenticar.'),
  }
}
