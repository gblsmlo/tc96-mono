import { join } from 'node:path'

/**
 * The fixture migrations of the auth family: the SQL of the `users` table of tc96-mono plus the six tables of
 * `authSchema`, as a consumer's deploy runs it. `@tc96/auth-schemas` owns and generates them (`bun run db:generate`
 * in `packages/auth/schemas` writes here, CORE-04 decision 4); `config` and `api` migrate PGlite from this folder with
 * `createPgliteDb` of `@tc96/test-kit`.
 */
export const fixtureMigrationsFolder = join(import.meta.dir, '..', 'drizzle')
