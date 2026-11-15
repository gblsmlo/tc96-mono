import type { RequestPasswordResetInput } from '@tc96/auth-schemas/validators'
import type { AuthClient, AuthResult } from './auth-client'
import { authErrorMessage } from './auth-messages'
import { reachClient } from './reach-client'

/** Where the reset link sends the visitor. */
export type RequestPasswordResetOptions = {
  /**
   * The absolute URL of the page that sets the new password (the web's `/reset-password`), on an origin Better Auth
   * trusts. The link in the email goes to the api, which sends the visitor here with `?token=`, or with
   * `?error=INVALID_TOKEN` when the link is unknown or expired.
   */
  redirectTo: string
}

/**
 * Asks Better Auth to email a password reset link (`requestPasswordReset`). The email is trimmed. Success says only
 * that the request was taken: Better Auth answers the same whether the account exists or not, so the consumer must not
 * tell either. A failed call (the rate limiter, a server without a reset sender, an untrusted `redirectTo`) resolves to
 * `{ ok: false }` with its pt-BR message, and a call that never reached the api to
 * `{ ok: false, message: NETWORK_ERROR_MESSAGE }`: it never throws.
 */
export async function requestPasswordReset(
  client: AuthClient,
  input: RequestPasswordResetInput,
  { redirectTo }: RequestPasswordResetOptions,
): Promise<AuthResult> {
  const { error } = await reachClient(() => client.requestPasswordReset({ email: input.email.trim(), redirectTo }))
  if (!error) return { ok: true }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, 'Não foi possível enviar o link de redefinição.'),
  }
}
