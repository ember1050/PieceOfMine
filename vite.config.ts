import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as { version: string }
const commit = process.env.GITHUB_SHA?.slice(0, 7)

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app from /PieceOfMine/; CI sets this.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'PieceOfMine',
        short_name: 'PieceOfMine',
        description:
          'A visual, data-rich pottery tracker for pieces, studio days, materials, and firings.',
        theme_color: '#f3ede4',
        background_color: '#f3ede4',
        display: 'standalone',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Icons are added from includeAssets and the manifest.
        globPatterns: ['**/*.{js,css,html,wasm}'],
        // The encrypted (mc-) SQLite builds load only with an encryption key.
        globIgnores: ['**/mc-wa-sqlite*'],
        // The IndexedDB SQLite build is 2.3 MB, above the 2 MiB default.
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
      },
    }),
  ],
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
