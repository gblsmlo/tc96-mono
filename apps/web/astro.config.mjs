import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { validatePublicEnv } from './src/public-env-integration.ts'

export default defineConfig({
  integrations: [react(), validatePublicEnv()],
  vite: { plugins: [tailwindcss()] },
})
