import { execSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const commit = () => { try { return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { return 'lokal' } }
const base = '/spanisch-app/'
export default defineConfig({
  base,
  define: { __VERSION__: JSON.stringify(process.env.APP_VERSION ?? `${new Date().toISOString().slice(0, 10)} (${commit()})`) },
  json: { stringify: true },
  build: { target: 'es2023', chunkSizeWarningLimit: 6000 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: base, name: 'Spanisch', short_name: 'Spanisch', description: 'Spanisch lernen mit Karteikarten, Verben und Grammatik',
        lang: 'de', start_url: base, scope: base, display: 'standalone', background_color: '#ffffff', theme_color: '#0e3b2c',
        icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
      workbox: {
        cacheId: 'spanisch-app',
        globPatterns: ['**/*.{js,css,html,woff2,svg,png}'],
        maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
        navigateFallback: base + 'index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false,
      },
    }),
  ],
})
