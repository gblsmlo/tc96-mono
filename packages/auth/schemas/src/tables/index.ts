/** `@tc96/auth-schemas/tables`: the auth column builders and the `authSchema({ users })` factory, on drizzle-orm only. */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration). test/entries.test.ts
// bundles each entry and fails if that happens again.
export * from './auth-columns'
export * from './auth-tables'
