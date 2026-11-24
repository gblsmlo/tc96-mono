import { authFeedback } from '@tc96/auth-actions'
import { Alert, AlertDescription } from '@tc96/ui/alert'
import { Button } from '@tc96/ui/button'
import { useEffect, useRef } from 'react'

export interface CheckEmailProps {
  signInHref: string
}

export function CheckEmail({ signInHref }: Readonly<CheckEmailProps>) {
  const status = useRef<HTMLDivElement>(null)
  const { title, description } = authFeedback.signUp.verificationRequired

  useEffect(() => {
    status.current?.focus()
  }, [])

  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="font-semibold text-2xl">{title}</h1>
        <Alert ref={status} role="status" tabIndex={-1} variant="success">
          <AlertDescription>{description}</AlertDescription>
        </Alert>
        <Button className="self-start" render={<a href={signInHref} />} size="sm" variant="link">
          Voltar para entrar
        </Button>
      </div>
    </main>
  )
}
