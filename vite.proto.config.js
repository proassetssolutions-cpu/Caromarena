// إعداد مؤقت لمعاينة نموذج ROYAL الأولي فقط — يُحذف بعد الالتقاط، لا يتصل بإعدادات اللعبة
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  base: './', plugins: [react()],
  server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts: true },
});
