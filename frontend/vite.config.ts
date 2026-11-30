import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// APP_BASE=/Appetit/ builds the site for a sub-folder of a domain (shared hosting)
const base = (process.env.APP_BASE || '/').replace(/\/?$/, '/');

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icons/*.png', 'sw-mandatory.js'],
      manifest: {
        name: 'Appetit — Cheesesteak & Burgers',
        short_name: 'Appetit',
        description: 'Philly cheesesteak, burger va kombo to\'plamlarni onlayn buyurtma qiling',
        lang: 'uz',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#151515',
        theme_color: '#151515',
        categories: ['food', 'shopping'],
        icons: [
          { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
          { src: `${base}icons/maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Menyu', url: `${base}menu`, icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192' }] },
          { name: 'Savatcha', url: `${base}cart`, icons: [{ src: `${base}icons/icon-192.png`, sizes: '192x192' }] },
        ],
      },
      workbox: {
        navigateFallback: `${base}index.html`,
        navigateFallbackDenylist: [new RegExp(`^${base}api/`)],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        cleanupOutdatedCaches: true,
        // new versions activate immediately; see public/sw-mandatory.js
        importScripts: ['sw-mandatory.js'],
        runtimeCaching: [
          {
            // catalog data: fresh when online, cached copy when offline
            urlPattern: ({ url }) =>
              // runs inside the service worker: derive the site base from its scope
              url.pathname.startsWith(new URL((globalThis as unknown as { registration: { scope: string } }).registration.scope).pathname + 'api/') &&
              /\/api\/(config|home|categories|banners|products)/.test(url.pathname),
            handler: 'NetworkFirst',
            method: 'GET',
            options: {
              cacheName: 'api-catalog',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 7 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url, request }) =>
              request.destination === 'image' &&
              (url.hostname === 'images.unsplash.com' || /\/api\/media\/|\/api\/uploads\/|\/img\//.test(url.pathname)),
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.hostname.endsWith('tile.openstreetmap.org'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'map-tiles', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14 } },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  preview: {
    port: 4173,
    proxy: { '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false } },
  },
  build: {
    target: 'es2019',
    rollupOptions: {
      output: {
        manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], leaflet: ['leaflet'] },
      },
    },
  },
});
