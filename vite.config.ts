import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'

const modelFiles = new Map<string, string>()
const pkg = 'node_modules/@vladmandic/face-api/'
const prefix = 'face-1.7.15/'
modelFiles.set(prefix + 'LICENSE', pkg + 'LICENSE')
for (const model of ['tiny_face_detector', 'face_landmark_68_tiny', 'face_recognition']) {
  for (const suffix of ['.bin', '-weights_manifest.json']) {
    const file = model + '_model' + suffix
    modelFiles.set(prefix + file, pkg + 'model/' + file)
  }
}

export default defineConfig({
  plugins: [
    vue(),
    {
      name: 'local-face-models',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const file = req.url?.slice(1)
          if (!file || !modelFiles.has(file)) return next()
          res.end(readFileSync(modelFiles.get(file)!))
        })
      },
      generateBundle() {
        for (const [fileName, path] of modelFiles)
          this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
      }
    },
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/*.svg', 'assets/*.webp', 'licenses/*.pdf'],
      manifest: {
        name: 'Party Box — 聚會遊戲盒',
        short_name: 'Party Box',
        description: '一部裝置，整桌歡樂。可離線遊玩的多人派對遊戲。',
        lang: 'zh-Hant',
        theme_color: '#080b14',
        background_color: '#080b14',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'any',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icons/icon-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globIgnores: ['**/model-*.js'],
        runtimeCaching: [{
          urlPattern: ({ sameOrigin, url }) => sameOrigin && /\/(face-1\.7\.15\/|assets\/model-[\w-]+\.js$)/.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'party-face-1.7.15', expiration: { maxEntries: 10 } }
        }],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,wav,mp3}'],
        navigateFallback: 'index.html'
      },
      devOptions: { enabled: true }
    })
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { watch: { ignored: ['**/.artifacts/**'] } },
  base: './'
})
