import { createBuilder } from 'vite-plus'

/**
 * Builds every Vite environment of an app (client, ssr, nitro) like `vp build` does, reading the
 * app's own `vite.config.ts`.
 *
 * `dir` is the app's folder, from its own `import.meta.dir` — MONO-08.
 */
export const buildViteApp = async (dir: string) => {
  const builder = await createBuilder({ root: dir, logLevel: 'warn' })
  await builder.buildApp()
}
