import type { AstroIntegration } from 'astro'
import { loadEnv } from 'vite'
import { parsePublicEnv } from './public-env'

/** Fails `astro build` when `PUBLIC_API_URL` or `PUBLIC_ADMIN_URL` is missing or not an http(s) origin. */
export function validatePublicEnv(root = process.cwd()): AstroIntegration {
  return {
    name: 'validate-public-env',
    hooks: {
      'astro:config:setup': ({ command }) => {
        if (command !== 'build') return
        // The shell wins over the files, as it does for Astro's own `import.meta.env`.
        parsePublicEnv({ ...loadEnv('production', root, 'PUBLIC_'), ...process.env })
      },
    },
  }
}
