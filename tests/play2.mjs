// لعب حقيقي: لمس وسحب، ضربات، أدوار الكمبيوتر، نهاية مباراة ومكافآت (ابنِ بـ VITE_E2E=1)
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 854, height: 480 } });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(process.env.URL || 'http://localhost:4180/');
const wait = (t) => page.waitForTimeout(t), btn = (n) => page.getByRole('button', { name: n }).first();
const state = () => page.evaluate(() => { const g = window.__game.g, m = g.m; return { phase: g.phase, turn: m.turn, shots: m.shots, on: m.balls.filter((b) => b.on).length, over: m.over || null }; });
const until = async (f, t = 120000) => { const end = Date.now() + t; for (;;) { const s = await state(); if (f(s)) return s; if (Date.now() > end) throw new Error('timeout ' + JSON.stringify(s)); await wait(300); } };
const home = async () => { for (let i = 0; i < 4 && (await page.evaluate(() => window.__back())); i++) await wait(150); };
const drag = async (a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); await page.mouse.move(...b); await wait(300); };
await wait(800);


const shoot = (o) => page.evaluate((o) => window.__game.shoot(o), o);
const over = async (n) => { await page.screenshot({ path: `/tmp/p-${n}.png` }); };
// بلياردو: ضربات ضعيفة حتى ينتقل الدور للكمبيوتر ثم يعود
await btn('8 Ball Pool').click(); await btn('ابدأ المباراة').click(); await wait(2000);
await shoot({ angle: Math.PI, power: 0.1, t: 0 });
await until((s) => s.phase === 'aim' && s.turn === 0 && s.shots >= 2, 400000); console.log('pool AI ok', await state()); await over('pool');
await page.goto(page.url()); await wait(800);
// المتجر: شراء وتجهيز
await btn('المتجر').click(); await page.getByText('الصقر الأصيل').first().click(); await btn('شراء').click(); await wait(500); await over('buy'); console.log('save', await page.evaluate(() => localStorage.getItem('ucb.save.v1').slice(0, 300))); await home();
// المكافأة اليومية
await btn('المكافآت').click(); await btn('استلام').click(); await wait(600); await over('daily'); await home();
// المرحلة 1
await btn('المراحل').click(); await page.locator('.node.cur').click(); await wait(600); await over('level');
await page.getByRole('button', { name: /ابدأ|العب/ }).first().click(); await wait(2500); await over('level-play'); await home(); await home(); await home();
await page.goto(page.url()); await wait(800);
// الإعدادات واللغة
await btn('الإعدادات').click(); await wait(500); await over('settings'); await btn('English').click(); await wait(500); await home(); await over('en');
console.log(errors.length ? errors : 'لا أخطاء');
await browser.close();
