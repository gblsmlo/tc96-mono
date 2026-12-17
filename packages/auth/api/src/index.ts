/** `@tc96/auth-api`: `authPlugin(auth)` and `crossOriginPolicy` for Elysia, and the Problem Details bodies they answer. */
// `export *`, not a named re-export: with `sideEffects: false`, Bun 1.3 drops the modules behind a named
// re-export (`export { x } from './file'`) and emits an invalid bundle (names exported with no declaration).
// test/entries.test.ts bundles the entry and fails if that happens again.
export * from './auth-plugin'
export * from './cross-origin-policy'
export * from './forbidden-problem'
export * from './unauthorized-problem'
