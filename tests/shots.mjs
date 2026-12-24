// لقطات سريعة لكل شاشة على مقاس هاتف أفقي
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import fs from 'node:fs';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(process.env.URL || 'file:///tmp/ucb/index.html');
const wait = (t) => page.waitForTimeout(t), btn = (n) => page.getByRole('button', { name: n }).first();
const shot = async (n) => { await wait(700); await page.screenshot({ path: `/tmp/u-${n}.png` }); };
const home = async () => { for (let i = 0; i < 4 && (await page.evaluate(() => window.__back())); i++) await wait(150); };
await shot('home');
await btn('ابدأ اللعب').click(); await shot('select'); await home();
await btn('8 Ball Pool').click(); await shot('setup'); await btn('ابدأ المباراة').click(); await wait(3500); await shot('pool'); await home();
await home(); await btn('الكيرم Carrom').click(); await btn('ابدأ المباراة').click(); await wait(3500); await shot('carrom'); await home(); await home();
for (const [b, n] of [['المراحل', 'career'], ['البطولات', 'cups'], ['المتجر', 'shop'], ['المكافآت', 'rewards'], ['الملف الشخصي', 'profile']]) { await btn(b).click(); await shot(n); await home(); }
console.log(errors.length ? errors : 'لا أخطاء');
await browser.close();
