import { defineConfig } from 'drizzle-kit'

/**
 * The api owns its database. The tables are defined in the domain packages; this config lists the
 * ones this database holds, and the migrations are generated here, into ./drizzle.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: '../../packages/core/users/src/schema.ts',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
