import { createServerEntry, getResponseHeaders } from '@tanstack/react-start/server'

/**
 * Runs `run` inside a TanStack Start request scope for `request`, as the server does for each request, so code that
 * reads the request through `@tanstack/react-start/server` (`getRequestHeader('cookie')`) runs for real. What `run`
 * returns or throws comes back as is.
 */
export async function inRequest<T>(request: Request, run: () => Promise<T>): Promise<T> {
  return (await respondIn(request, run)).value
}

/** `inRequest`, and the response headers the scope holds once `run` is done (what `setResponseHeader` set). */
export async function respondIn<T>(request: Request, run: () => Promise<T>) {
  let outcome: { ok: true; value: T } | { ok: false; error: unknown } | undefined
  let headers = new Headers()
  await createServerEntry({
    fetch: async () => {
      try {
        outcome = { ok: true, value: await run() }
      } catch (error) {
        outcome = { ok: false, error }
      }
      headers = new Headers(getResponseHeaders() as HeadersInit)
      return new Response(null)
    },
  }).fetch(request)
  if (!outcome) throw new Error('inRequest: the request scope never ran')
  if (!outcome.ok) throw outcome.error
  return { value: outcome.value, headers }
}

/** A request to the admin carrying `cookie`, as a signed-in visitor's browser sends it. */
export const visitorRequest = (cookie?: string) =>
  new Request('http://admin.test:4000/users', { headers: cookie ? { cookie } : {} })
