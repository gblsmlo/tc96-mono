import { Alert, AlertDescription } from '@tc96/ui/alert'
import { Button } from '@tc96/ui/button'
import { useEffect, useRef } from 'react'
import { TextLink } from './text-link'

export interface CheckEmailProps {
  /** What was sent, neutral: it never tells whether the account exists (the family's `authFeedback` description). */
  message: string
  /** What to do with it. */
  hint: string
  /** The sign-in page, with the `?redirect=` the page carries. */
  signInHref: string
  /** A second way out, besides signing in: "Usar outro e-mail" back to the form, say. */
  action?: { label: string; onClick: () => void }
}

/**
 * The "confira seu e-mail" screen, in place of a form once the api has taken it and an email is on its way (a sign-up
 * that waits for its email to be verified, a password reset request). The page's header carries its title (the
 * family's `authFeedback` title of the flow). It takes the focus when it appears: the form and its submit button are
 * gone, and the status is read out. The status is not interactive, so its focus shows no outline (a transparent one,
 * which forced colors still repaint). The ways out are the sign-in page and the optional `action`; there is no
 * "reenviar link", because the auth family exposes no action for `send-verification-email`.
 */
export function CheckEmail({ message, hint, signInHref, action }: Readonly<CheckEmailProps>) {
  const status = useRef<HTMLDivElement>(null)
  useEffect(() => {
    status.current?.focus()
  }, [])

  return (
    <div className="space-y-4">
      <Alert className="focus:outline-hidden" ref={status} role="status" tabIndex={-1} variant="success">
        <AlertDescription>
          <p>{message}</p>
          <p>{hint}</p>
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap items-center gap-4">
        {action ? (
          <Button onClick={action.onClick} size="sm" type="button" variant="outline">
            {action.label}
          </Button>
        ) : null}
        <TextLink href={signInHref}>Voltar para entrar</TextLink>
      </div>
    </div>
  )
}
