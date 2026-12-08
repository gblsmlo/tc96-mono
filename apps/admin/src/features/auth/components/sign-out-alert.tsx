import type { SignOutState } from '../hooks/use-sign-out'
import { authVocabulary } from '../vocabulary'

/** Says that "Sair" failed, so the visitor knows the session is still open and can try again; nothing otherwise. */
export function SignOutAlert({ state }: { state: SignOutState }) {
  return state === 'failed' ? <span role="alert">{authVocabulary.signOut.failed}</span> : null
}
