// تشغيل الخادم. المتغيرات: PORT و DB و STATIC
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createServer } from './app.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const web = process.env.STATIC || here('../android/www');
fs.mkdirSync(here('./data'), { recursive: true });
const s = await createServer({ port: +process.env.PORT || 8080, dbFile: process.env.DB || here('./data/ucb.db'), staticDir: fs.existsSync(web) ? web : null, adminToken: process.env.UCB_ADMIN_TOKEN || null });
if (!process.env.UCB_ADMIN_TOKEN) console.log('UCB_ADMIN_TOKEN غير مضبوط: لوحة المالك معطلة');
console.log(`UCB server on port ${s.port}`);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => s.close().then(() => process.exit(0)));
