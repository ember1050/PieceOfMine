import {
  defineConfig,
  minimal2023Preset as preset,
} from '@vite-pwa/assets-generator/config'

const studioCream = '#f3ede4'

export default defineConfig({
  headLinkOptions: {
    preset: '2023',
  },
  preset: {
    ...preset,
    // Opaque icons (Home Screen, Android masks) get the app's cream background.
    maskable: {
      ...preset.maskable,
      padding: 0.18,
      resizeOptions: { background: studioCream },
    },
    apple: {
      ...preset.apple,
      padding: 0.12,
      resizeOptions: { background: studioCream },
    },
  },
  images: ['public/favicon.svg'],
})
