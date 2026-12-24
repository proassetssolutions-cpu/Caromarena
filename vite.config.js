import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: './', plugins: [react()],
  build: { target: ['chrome70', 'safari12'], outDir: process.env.OUT || 'dist', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000, cssCodeSplit: false, modulePreload: false },
});
