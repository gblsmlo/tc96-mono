import type { ResetPasswordInput } from '@tc96/auth-schemas/validators'
import type { AuthClient, AuthResult } from './auth-client'
import { authErrorMessage } from './auth-messages'
import { reachClient } from './reach-client'

/**
 * Sets a new password with the token of a reset link (`resetPassword`). Token and password go as given. A link that is
 * unknown, expired or already used resolves to `{ ok: false, code: 'INVALID_TOKEN' }` (`INVALID_TOKEN_CODE`) with its
 * pt-BR message; any failure resolves, never throws (a call that never reached the api is
 * `{ ok: false, message: NETWORK_ERROR_MESSAGE }`). Success opens no session: the visitor signs in with the new
 * password.
 */
export async function resetPassword(client: AuthClient, input: ResetPasswordInput): Promise<AuthResult> {
  const { error } = await reachClient(() => client.resetPassword({ newPassword: input.password, token: input.token }))
  if (!error) return { ok: true }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, 'Não foi possível redefinir a senha.'),
  }
}
