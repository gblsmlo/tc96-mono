import type { SignUpInput } from '@tc96/auth-schemas/validators'
import type { AuthClient, AuthResult } from './auth-client'
import { authErrorMessage, EMAIL_TAKEN_CODE } from './auth-messages'

/**
 * Creates an account with name, email and password through the Better Auth client. Name and email are trimmed; the
 * password goes as typed. A failed call resolves to `{ ok: false }` with the pt-BR message of its code, never a throw,
 * and an email already registered is marked `field: 'email'`, so a form can show it on that field.
 */
export async function signUpWithEmail(client: AuthClient, input: SignUpInput): Promise<AuthResult> {
  const { error } = await client.signUp.email({
    name: input.name.trim(),
    email: input.email.trim(),
    password: input.password,
  })
  if (!error) return { ok: true }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, 'Não foi possível criar a conta.'),
    ...(error.code === EMAIL_TAKEN_CODE ? { field: 'email' as const } : {}),
  }
}
