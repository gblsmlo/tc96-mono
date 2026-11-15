import { Alert, AlertDescription, AlertTitle } from '@tc96/ui/alert'
import { useEffect, useRef } from 'react'
import { TextLink } from './text-link'

export interface CheckEmailProps {
  /** What was sent, neutral: it never tells whether the account exists (the family's `authFeedback` description). */
  message: string
  /** What to do with it. */
  hint: string
  /** The sign-in page, with the `?redirect=` the page carries. */
  signInHref: string
}

/**
 * The "confira seu e-mail" screen, in place of a form once the api has taken it and an email is on its way (a sign-up
 * that waits for its email to be verified, a password reset request). It takes the focus when it appears: the form and
 * its submit button are gone, and the status is read out. The way back is the sign-in page; there is no "reenviar link",
 * because the auth family exposes no action for `send-verification-email` (the password reset asks again from its own
 * form).
 */
export function CheckEmail({ message, hint, signInHref }: Readonly<CheckEmailProps>) {
  const status = useRef<HTMLDivElement>(null)
  useEffect(() => {
    status.current?.focus()
  }, [])

  return (
    <div className="space-y-4">
      <Alert ref={status} role="status" tabIndex={-1} variant="success">
        <AlertTitle>Confira seu e-mail</AlertTitle>
        <AlertDescription>
          <p>{message}</p>
          <p>{hint}</p>
        </AlertDescription>
      </Alert>
      <p className="text-sm">
        <TextLink href={signInHref}>Voltar para entrar</TextLink>
      </p>
    </div>
  )
}
