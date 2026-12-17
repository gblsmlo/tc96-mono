import { redirectTo, signOut } from '@tc96/auth-actions'
import { Button } from '@tc96/ui/button'
import { useState } from 'react'
import { ROUTES } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { authClient } from '../lib/auth-client'

/**
 * "Sair" on the web's signed-in screens: ends the session on the api, which is the one the admin reads too, so both
 * apps are signed out, then opens the sign-in. A sign-out that fails keeps the visitor on the page, with the reason.
 */
export function SignOutButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string>()

  const leave = async () => {
    setPending(true)
    setError(undefined)
    const result = await signOut(authClient)
    if (result.ok) {
      redirectTo(ROUTES.signIn)
      return
    }
    setPending(false)
    setError(result.message)
  }

  return (
    <div className="flex items-center gap-3">
      {error ? (
        <p className="text-destructive-foreground text-sm" role="alert">
          {error}
        </p>
      ) : null}
      <Button disabled={pending} onClick={() => void leave()} size="sm" variant="outline">
        {pending ? vocabulary.auth.signOut.pending : vocabulary.auth.signOut.idle}
      </Button>
    </div>
  )
}
