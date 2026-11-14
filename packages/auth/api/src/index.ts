/** `@tc96/auth-api`: `authPlugin(auth)` for Elysia, and the Problem Details body of its 401. */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again.
export * from './auth-plugin'
export * from './unauthorized-problem'
