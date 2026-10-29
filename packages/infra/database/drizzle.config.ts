import { defineConfig } from 'drizzle-kit'

// Paths are relative to this folder, where the scripts and the migration image run. `migrate`
// connects through postgres.js: drizzle-kit does not speak Bun SQL.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/schemas',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
