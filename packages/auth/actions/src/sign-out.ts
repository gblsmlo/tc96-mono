import type { AuthClient, AuthResult } from './auth-client'
import { authErrorMessage } from './auth-messages'
import { reachClient } from './reach-client'

/**
 * Ends the session through the Better Auth client. A failed call, or one that never reached the api, resolves to
 * `{ ok: false }`, never a throw.
 */
export async function signOut(client: AuthClient): Promise<AuthResult> {
  const { error } = await reachClient(() => client.signOut())
  if (!error) return { ok: true }
  return {
    ok: false,
    ...(error.code ? { code: error.code } : {}),
    message: authErrorMessage(error, 'Não foi possível sair.'),
  }
}
