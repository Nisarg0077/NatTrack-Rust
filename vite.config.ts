import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  clearScreen: false,
  // Use relative paths so Tauri's custom protocol (tauri://localhost) can resolve assets
  base: './',
  server: {
    port: 1430,
    strictPort: true,
    host: '0.0.0.0',
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: ['es2020', 'chrome105', 'safari14'],
    minify: true,
  },
});
