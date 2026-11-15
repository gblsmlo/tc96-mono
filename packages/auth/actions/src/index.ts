/**
 * `@tc96/auth-actions`: the framework-free actions of the auth family that run in the browser (sign in, sign up
 * and sign out by email over a Better Auth client, the password reset, their pt-BR messages and toasts, the redirect,
 * the sign out through an app's proxy, the login URL and the rule of a safe `?redirect=`). The server handlers of an
 * app that proxies `/api/auth/*` are in the entry `./server` (`src/server.ts`), built for node (CORE-04, decision 5).
 */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again.
export * from './auth-client'
export * from './auth-feedback'
export * from './auth-messages'
export * from './login-url'
export * from './redirect-to'
export * from './request-password-reset'
export * from './reset-password'
export * from './safe-redirect'
export * from './sign-in-with-email'
export * from './sign-out'
export * from './sign-out-through-proxy'
export * from './sign-up-with-email'
