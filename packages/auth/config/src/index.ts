/**
 * `@tc96/auth-config`: `createAuth(db, options)` on Better Auth, the server env shape of auth (`authEnv`), and the
 * two access controls built from `@tc96/auth-schemas/access`: the organization's (`accessControl`, `accessRoles`) and
 * the platform's (`platformAccessControl`, `platformAccessRoles`).
 */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again.
export * from './access-control'
export * from './auth-env'
export * from './create-auth'
export * from './platform-access-control'
