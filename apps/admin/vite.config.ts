import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // The domain packages are workspace source, not prebuilt dependencies: keep Vite's dev
  // dependency scanner out of them.
  optimizeDeps: { exclude: ['@tc96/users'] },
  plugins: [nitro({ preset: 'bun' }), tanstackStart(), viteReact()],
})
