import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  worker: {
    format: 'es',
  },
  optimizeDeps: {
    // PowerSync ships web workers and WASM; Vite must not pre-bundle them.
    exclude: ['@journeyapps/wa-sqlite', '@powersync/web'],
  },
})
