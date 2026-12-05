import { Button } from '@tc96/ui/button'
import { useSignOut } from '../hooks/use-sign-out'
import { authVocabulary } from '../vocabulary'

/** Signs the visitor out and leaves for the web's sign-in; on failure it stays, with an alert. */
export function SignOutButton({ signInUrl }: { signInUrl: string }) {
  const { state, signOut } = useSignOut(signInUrl)

  return (
    <>
      <Button type="button" variant="outline" onClick={signOut} disabled={state === 'pending'}>
        {state === 'pending' ? authVocabulary.signOut.pending : authVocabulary.signOut.idle}
      </Button>
      {state === 'failed' && <span role="alert">{authVocabulary.signOut.failed}</span>}
    </>
  )
}
