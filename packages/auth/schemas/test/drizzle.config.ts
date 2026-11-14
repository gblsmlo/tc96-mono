import { defineConfig } from 'drizzle-kit'

// The fixture migrations of the family, generated from test/schema.ts by `bun run db:generate` into the kit
// @tc96/auth-testing, which config and api migrate from (CORE-04, decision 4). Paths are relative to the package
// root, where the script runs. No dbCredentials: the tests migrate PGlite in memory.
export default defineConfig({
  dialect: 'postgresql',
  schema: './test/schema.ts',
  out: '../testing/drizzle',
  casing: 'snake_case',
})
