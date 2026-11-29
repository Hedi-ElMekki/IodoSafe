/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Vite : React + PWA. Tout est précaché pour que l'application fonctionne sans internet.
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'IodoSafe — prototype pédagogique',
        short_name: 'IodoSafe',
        description:
          "Aide à la préparation de l'injection de contraste iodé en scanner de perfusion (AVC). Prototype pédagogique, données fictives uniquement.",
        lang: 'fr',
        start_url: '.',
        display: 'standalone',
        background_color: '#0f172a',
        theme_color: '#0f172a',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,json,woff2}'] },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
});
