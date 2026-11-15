/** `@tc96/auth-api`: `authPlugin(auth)` for Elysia, and the Problem Details bodies of its 401 and 403. */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again.
export * from './auth-plugin'
export * from './forbidden-problem'
export * from './unauthorized-problem'
