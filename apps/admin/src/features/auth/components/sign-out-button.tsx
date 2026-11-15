import { Button } from '@tc96/ui/button'
import { useEffect, useState } from 'react'
import { signOutAndLeave } from '../sign-out'

/** Signs the visitor out and leaves for the web's sign-in; on failure it stays, with an alert. */
export function SignOutButton({ signInUrl }: { signInUrl: string }) {
  const [state, setState] = useState<'idle' | 'pending' | 'failed'>('idle')

  // Back from the sign-in page, the browser may restore this page from the bfcache as it was left: "Saindo…" and
  // disabled. A restored page (`persisted`) starts idle again.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setState('idle')
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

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
