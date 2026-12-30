import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon-192.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'YEMEL GYM — Entrenador personal',
        short_name: 'Yemel Gym',
        description: 'Entrenamiento de fuerza local-first, sin cuentas ni suscripciones.',
        lang: 'es',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        // Biblioteca de ejercicios: no se precarga; se guarda en caché al consultarla (carga bajo demanda)
        runtimeCaching: [
          // Grafo de calles de Melilla (se guarda al usarlo; permite generar rutas sin conexión)
          { urlPattern: /\/data\/melilla\/graph\.json$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'routes-graph', expiration: { maxEntries: 2 } } },
          // Teselas de OSM: solo las que el usuario ve (nunca se precargan en bloque, según la política de uso de OSM)
          { urlPattern: /^https:\/\/tile\.openstreetmap\.org\//, handler: 'CacheFirst', options: { cacheName: 'osm-tiles', expiration: { maxEntries: 250, maxAgeSeconds: 60 * 60 * 24 * 14 }, cacheableResponse: { statuses: [0, 200] } } },
          { urlPattern: /\/data\/library\/(index|ex\/[^/]+)\.json$/, handler: 'StaleWhileRevalidate', options: { cacheName: 'library-data', expiration: { maxEntries: 1000 } } },
          { urlPattern: /\/data\/library\/img\/.+\.webp$/, handler: 'CacheFirst', options: { cacheName: 'library-img', expiration: { maxEntries: 150 } } },
          { urlPattern: /\/models\/anatomy\/.+\.glb$/, handler: 'CacheFirst', options: { cacheName: 'anatomy-model', expiration: { maxEntries: 2 } } },
          { urlPattern: /\/media\/.+\.(gif|mp4|webm)$/, handler: 'CacheFirst', options: { cacheName: 'exercise-media', expiration: { maxEntries: 60 } } },
          { urlPattern: /^https:\/\/raw\.githubusercontent\.com\/yuhonas\/free-exercise-db\//, handler: 'CacheFirst', options: { cacheName: 'library-photos', expiration: { maxEntries: 80 }, cacheableResponse: { statuses: [0, 200] } } },
        ],
      },
    }),
  ],
})
