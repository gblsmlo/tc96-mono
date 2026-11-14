/** The error a Better Auth client call answers with: a code of its `emailAndPassword` routes and a message. */
export type AuthErrorLike = { code?: string | null; message?: string | null }

/** What a Better Auth client call resolves to when it does not throw: `error` is set when the call failed. */
export type AuthClientResponse = { error?: AuthErrorLike | null }

/**
 * The part of a Better Auth client the actions use: `signIn.email`, `signUp.email`, `signOut` and `getSession`.
 * `createAuthClient` from `better-auth/client` or `better-auth/react` satisfies it (test/auth-client.test.ts proves
 * it), and so does a test double with only these four calls.
 */
export type AuthClient = {
  signIn: { email: (input: { email: string; password: string }) => Promise<AuthClientResponse> }
  signUp: { email: (input: { name: string; email: string; password: string }) => Promise<AuthClientResponse> }
  signOut: () => Promise<AuthClientResponse>
  getSession: () => Promise<AuthClientResponse & { data?: unknown }>
}

/**
 * The outcome of an action: it never throws for a credential error. `message` is ready to show (pt-BR), `code` is
 * Better Auth's, and `field: 'email'` marks the one error that belongs to a field: the email is already taken.
 */
export type AuthResult = { ok: true } | { ok: false; code?: string; message: string; field?: 'email' }

/** A toast in the shape of the consumer's toast manager (COSS `toastManager.add`). */
export type AuthFeedbackToast = { title: string; description: string; type: 'error' | 'success' }

/** The `fetch` a server handler calls; `globalThis.fetch` by default, a double in the tests. */
export type AuthFetch = (input: string | URL, init?: RequestInit) => Promise<Response>
