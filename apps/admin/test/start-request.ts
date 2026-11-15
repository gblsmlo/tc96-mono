import { createServerEntry } from '@tanstack/react-start/server'

/**
 * Runs `run` inside a TanStack Start request scope for `request`, as the server does for each request, so code that
 * reads the request through `@tanstack/react-start/server` (`getRequestHeader('cookie')`) runs for real. What `run`
 * returns or throws comes back as is.
 */
export async function inRequest<T>(request: Request, run: () => Promise<T>): Promise<T> {
  let outcome: { ok: true; value: T } | { ok: false; error: unknown } | undefined
  await createServerEntry({
    fetch: async () => {
      try {
        outcome = { ok: true, value: await run() }
      } catch (error) {
        outcome = { ok: false, error }
      }
      return new Response(null)
    },
  }).fetch(request)
  if (!outcome) throw new Error('inRequest: the request scope never ran')
  if (!outcome.ok) throw outcome.error
  return outcome.value
}

/** A request to the admin carrying `cookie`, as a signed-in visitor's browser sends it. */
export const visitorRequest = (cookie?: string) =>
  new Request('http://admin.test:4000/users', { headers: cookie ? { cookie } : {} })
