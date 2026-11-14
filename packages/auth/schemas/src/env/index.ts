/** `@tc96/auth-schemas/env`: the env shapes of auth a client app exposes to the browser, on zod only. */
// `export *`, not a named re-export: Bun drops the modules behind a named re-export (`export { x } from './file'`)
// in some bundles (names exported with no declaration). test/entries.test.ts bundles each entry and fails if that
// happens again.
export * from './auth-client-env'
