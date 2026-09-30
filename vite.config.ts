import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// base: served from https://<user>.github.io/CrapsCount/ on GitHub Pages;
// keep '/' in dev so localhost URLs stay clean.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/CrapsCount/' : '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'CrapsCount — Craps Payout Trainer',
        short_name: 'CrapsCount',
        description: 'Learn every craps payout cold — standard and crapless',
        theme_color: '#0b1220',
        background_color: '#0b1220',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
}))
