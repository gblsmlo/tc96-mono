/** A client that reads the session as a hook: `useSession` of the Better Auth React client, or a test double. */
export type SessionClient<TSession> = { useSession: () => TSession }

/**
 * The session of the Better Auth React client (`client.useSession()`): `{ data, isPending, error, refetch, … }`,
 * re-rendering when it changes. A hook: call it at the top level of a component.
 */
export function useSession<TSession>(client: SessionClient<TSession>): TSession {
  return client.useSession()
}
