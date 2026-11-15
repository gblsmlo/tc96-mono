/**
 * The error a Better Auth client call answers with: a code of its routes, a message, and the HTTP status (`429` when
 * the rate limiter refused the call, which sends no code).
 */
export type AuthErrorLike = { code?: string | null; message?: string | null; status?: number | null }

/** What a Better Auth client call resolves to when it does not throw: `error` is set when the call failed. */
export type AuthClientResponse = { error?: AuthErrorLike | null }

/**
 * What `signUp.email` resolves to: on success, `data.token` is the new session's token, or `null` when Better Auth
 * created the user and opened no session (`emailAndPassword.requireEmailVerification`: the email is verified first).
 */
export type SignUpClientResponse = AuthClientResponse & { data?: { token?: string | null } | null }

/**
 * The part of a Better Auth client the actions use: `signIn.email`, `signUp.email`, `signOut`, `getSession`,
 * `requestPasswordReset` and `resetPassword`. `createAuthClient` from `better-auth/client` or `better-auth/react`
 * satisfies it (test/auth-client.test.ts proves it), and so does a test double with only these six calls.
 */
export type AuthClient = {
  signIn: { email: (input: { email: string; password: string }) => Promise<AuthClientResponse> }
  signUp: {
    email: (input: {
      name: string
      email: string
      password: string
      callbackURL?: string
    }) => Promise<SignUpClientResponse>
  }
  signOut: () => Promise<AuthClientResponse>
  getSession: () => Promise<AuthClientResponse & { data?: unknown }>
  requestPasswordReset: (input: { email: string; redirectTo?: string }) => Promise<AuthClientResponse>
  resetPassword: (input: { newPassword: string; token?: string }) => Promise<AuthClientResponse>
}

/**
 * The outcome of an action: it never throws for a credential error. `message` is ready to show (pt-BR), `code` is
 * Better Auth's, and `field: 'email'` marks the one error that belongs to a field: the email is already taken.
 */
export type AuthResult = { ok: true } | { ok: false; code?: string; message: string; field?: 'email' }

/**
 * The outcome of `signUpWithEmail`: an `AuthResult` whose success says whether the account waits for its email to be
 * verified. `verificationRequired: true` means Better Auth created the user and opened no session (`token: null`).
 */
export type SignUpResult = { ok: true; verificationRequired: boolean } | Extract<AuthResult, { ok: false }>

/** A toast in the shape of the consumer's toast manager (COSS `toastManager.add`). */
export type AuthFeedbackToast = { title: string; description: string; type: 'error' | 'success' }

/** The `fetch` a server handler calls; `globalThis.fetch` by default, a double in the tests. */
export type AuthFetch = (input: string | URL, init?: RequestInit) => Promise<Response>
