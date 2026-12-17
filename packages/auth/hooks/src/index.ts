/**
 * `@tc96/auth-hooks`: the React hooks of the auth family (CORE-03): the sign-in, sign-up and password reset forms on
 * TanStack Form, the session, the redirect of a visitor already signed in, and the Better Auth React client in one
 * place.
 */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again.
export * from './auth-client'
export * from './use-invitation'
export * from './use-redirect-signed-in'
export * from './use-request-password-reset-form'
export * from './use-reset-password-form'
export * from './use-session'
export * from './use-sign-in-form'
export * from './use-sign-up-form'
