import { Button } from '@tc96/ui/button'
import { useState } from 'react'
import { signOutAndLeave } from '../sign-out'

/** Signs the visitor out and leaves for the web's sign-in; on failure it stays, with an alert. */
export function SignOutButton({ signInUrl }: { signInUrl: string }) {
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle')

  const signOut = async () => {
    setState('pending')
    try {
      await signOutAndLeave(signInUrl)
    } catch {
      setState('failed')
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={signOut} disabled={state === 'pending'}>
        {state === 'pending' ? 'Saindo…' : 'Sair'}
      </Button>
      {state === 'failed' && <span role="alert">Não foi possível sair. Tente de novo.</span>}
    </>
  )
}
