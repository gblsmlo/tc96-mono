import { buildBunApp } from '@tc96/config/build/bun'

/** The server and the migration runner. `db/migrate.js` finds `drizzle/` through `import.meta.dir`. */
export const buildApi = (outdir?: string) =>
  buildBunApp({ dir: import.meta.dir, entrypoints: ['src/index.ts', 'src/db/migrate.ts'], outdir })

if (import.meta.main) await buildApi()
