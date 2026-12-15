import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: {
        enabled: true,
      },
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },
      manifest: {
        name: 'БРЕЙКПОИНТ — Дебаггер матана и физики',
        short_name: 'БРЕЙКПОИНТ',
        description:
          'Интерактивный дебаггер решений по матану и физике для первокурсников МГТУ им. Баумана (ИУ5). Поймай ошибку в шаге и увидь, как ломается реальность.',
        theme_color: '#0D2448',
        background_color: '#09172E',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: './',
        lang: 'ru',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
});
