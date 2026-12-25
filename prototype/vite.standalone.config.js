// إعداد بناء النسخة المستقلة (ملف واحد) — يُستخدم من build-standalone.mjs فقط، لا يغيّر إعدادات اللعبة.
import { defineConfig } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
export default defineConfig({
  root: path.join(root, 'prototype'),
  base: './',
  build: {
    outDir: path.join(root, 'prototype-dist'),
    emptyOutDir: true,
    minify: true,
    rollupOptions: { input: path.join(root, 'prototype/royal.html') },
  },
});
