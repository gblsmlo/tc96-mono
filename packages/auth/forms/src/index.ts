/**
 * `@tc96/auth-forms`: `SignInForm`, `SignUpForm`, `RequestPasswordResetForm` and `ResetPasswordForm` of the auth
 * family (CORE-03), with the consumer's UI injected through `AuthFormsProvider`: the package imports no UI kit.
 */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again. `submit-button` and
// `merge-auth-form-labels` are internal: the barrel leaves them out.
export * from './auth-form-labels'
export * from './auth-forms-provider'
export * from './auth-forms-ui'
export * from './request-password-reset-form'
export * from './reset-password-form'
export * from './sign-in-form'
export * from './sign-up-form'
