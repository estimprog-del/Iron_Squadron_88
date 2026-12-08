import { defineConfig } from 'vite';

// base: './' keeps every asset URL relative so the same build works on
// GitHub Pages sub-paths, any static host, and inside the Capacitor WebView.
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    sourcemap: false,
  },
});
