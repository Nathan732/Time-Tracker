import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the site from /<repo-name>/, so assets need that base path.
const base = '/Time-Tracker/'

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app asks before updating, so a new version never reloads the page
      // under her while she's mid-task.
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Time Tracker',
        short_name: 'Time Tracker',
        description: 'Track your hours and send weekly invoices. All data stays on your device.',
        lang: 'en-US',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fafaf9',
        theme_color: '#fafaf9',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything the app needs to run offline, including the PDF library chunk.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // jsPDF can lazily load these for features this app doesn't use (HTML/SVG to PDF).
        // Leaving them out keeps the offline download about 400 KB smaller.
        globIgnores: ['**/html2canvas*', '**/purify*', '**/index.es-*'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
