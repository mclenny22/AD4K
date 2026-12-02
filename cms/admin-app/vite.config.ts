import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// The Python CMS (and STRATO's .htaccess) serve the built editor: admin.html at
// /admin, everything else under /admin-assets/. During `npm run dev` Vite serves
// it at http://localhost:5173/admin-assets/admin.html and forwards data requests
// to the CMS given by CMS_URL.
const cms = process.env.CMS_URL || 'http://127.0.0.1:4174';
const website = fileURLToPath(new URL('../../website', import.meta.url));

export default defineConfig({
  base: '/admin-assets/',
  plugins: [react()],
  resolve: { alias: { '@website': website } },
  server: {
    port: 5173,
    fs: { allow: ['.', website] },
    proxy: {
      '/api': cms,
      '/uploads': cms,
      '/assets': cms,
      // Seed sample images live at root-level URLs such as /name.jpg.
      '^/[^/]+\\.(jpe?g|png|webp|gif|avif)$': cms,
    },
  },
  build: {
    target: 'es2022',
    rollupOptions: { input: fileURLToPath(new URL('./admin.html', import.meta.url)) },
    assetsDir: 'assets',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
