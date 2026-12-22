import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { APP_URL } from './scripts/app-url.ts'

export default defineConfig({
  base: new URL(APP_URL).pathname,
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    vue(),
    { name: 'app-url', transformIndexHtml: (html) => html.replaceAll('%APP_URL%', APP_URL) },
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectRegister: false, // see src/services/appUpdate.ts
      injectManifest: { globPatterns: ['**/*.{js,css,html,woff2}', 'icons/*.png'] },
      manifest: {
        name: 'Baby Name Finder',
        short_name: 'Baby Namen',
        description: 'Findet gemeinsam den Vornamen, der euch beiden gefällt.',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#e3f0f1',
        theme_color: '#e3f0f1',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
