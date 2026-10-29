import { buildViteApp } from '@tc96/config/build/vite'

/** The server lands in `.output/server/index.mjs`, which `start` and the Dockerfile run. */
export const buildAdmin = async () => {
  await buildViteApp(import.meta.dir)
  return `${import.meta.dir}/.output/server/index.mjs`
}

if (import.meta.main) await buildAdmin()
