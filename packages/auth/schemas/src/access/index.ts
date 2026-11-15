/** `@tc96/auth-schemas/access`: the roles, the resources and their actions, and what each role may do, on zod only. */
// `export *`, not a named re-export: Bun drops the modules behind a named re-export (`export { x } from './file'`)
// in some bundles (names exported with no declaration). test/entries.test.ts bundles each entry and fails if that
// happens again.
export * from './grants'
export * from './roles'
export * from './statements'
