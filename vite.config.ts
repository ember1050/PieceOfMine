import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }
const commit = process.env.GITHUB_SHA?.slice(0, 7)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(commit ? `${version} (${commit})` : version),
  },
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    // PowerSync ships web workers and WASM; Vite must not pre-bundle them.
    exclude: ['@journeyapps/wa-sqlite', '@powersync/web'],
  },
})
