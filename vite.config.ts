import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  server: {
    port: Number(process.env.PORT) || 5173,
    strictPort: false
  },
  preview: {
    port: Number(process.env.PORT) || 4173
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icon.svg'],
      manifest: {
        name: 'Habitree — Habit Tracker',
        short_name: 'Habitree',
        description:
          'Grow your habits with a calm, private, offline tracker — streaks, heatmaps, and gentle gamification, all on your device.',
        theme_color: '#2f9e63',
        background_color: '#0f1713',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        categories: ['productivity', 'lifestyle', 'health'],
        icons: [
          {
            src: './icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: 'index.html'
      },
      devOptions: {
        enabled: false
      }
    })
  ],
  build: {
    target: 'es2020',
    outDir: 'dist'
  }
});
