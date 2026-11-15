/**
 * What an auth page shows in place of its form while the session is unknown or a signed-in visitor is being sent to
 * the admin: a status (a polite live region), never the form.
 */
export function SessionCheck() {
  return (
    <p className="text-muted-foreground text-sm" role="status">
      Verificando sua sessão…
    </p>
  )
}
