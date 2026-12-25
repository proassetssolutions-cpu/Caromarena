// يبني نسخة ملف واحد مستقلة من النموذج الأولي: royal-prototype-standalone.html
// كل JS/CSS مضمّن داخل الملف — يفتح مباشرة في أي متصفح (حتى من القرص) دون خادم.
// التشغيل من جذر المشروع: node prototype/build-standalone.mjs
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'prototype-dist');

execSync('npx vite build --config prototype/vite.standalone.config.js', { cwd: root, stdio: 'inherit' });

let html = fs.readFileSync(path.join(dist, 'royal.html'), 'utf8');
html = html.replace(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g, (m, src) => {
  const js = fs.readFileSync(path.join(dist, src), 'utf8');
  return '<script>\n' + js.replaceAll('</script', '<\\/script') + '\n</script>';
});
html = html.replace(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (m, href) => {
  const css = fs.readFileSync(path.join(dist, href), 'utf8');
  return '<style>\n' + css + '\n</style>';
});
// Vite يضع السكربت في head؛ ننقله قبل </body> حتى يجد DOM والقماش عند التنفيذ الفوري
const m = html.match(/<script>\n([\s\S]*?)\n<\/script>/);
if (m) {
  html = html.replace(m[0], '');
  html = html.replace('</body>', () => '<script>\n' + m[1] + '\n</script>\n</body>');
}
const out = path.join(root, 'royal-prototype-standalone.html');
fs.writeFileSync(out, html);
fs.rmSync(dist, { recursive: true, force: true });
console.log('written:', out, '(' + html.length + ' bytes)');
