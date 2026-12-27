import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// 하위 경로 배포(GitHub Pages: /EOP/)는 BASE_PATH로 지정한다. 기본은 도메인 최상위.
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // 'prompt': 녹음·모의고사 도중 새 버전이 앱을 강제로 새로고침하지 않게 한다.
      registerType: 'prompt',
      manifestFilename: 'manifest.json',
      includeAssets: ['icons/favicon-64.png', 'icons/apple-touch-icon.png'],
      manifest: {
        id: base,
        name: 'AI 영어 선생님 · OPIc IM3',
        short_name: 'AI 영어쌤',
        description: '하루 25분, 옆에서 같이 진행하는 OPIc IM3 코치',
        lang: 'ko',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#f3f5ef',
        theme_color: '#1c4438',
        categories: ['education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg}'],
        navigateFallbackDenylist: [/^\/__\//, /\/apk\//], // Firebase Auth 핸들러, APK 다운로드
      },
    }),
  ],
  test: { include: ['src/**/*.test.js'] },
});
