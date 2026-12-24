// يفتح كل طور من نسخة أندرويد ويضرب ضربة حقيقية ثم ينهي المباراة (ابنِ بـ VITE_E2E=1)
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 800, height: 360 }, hasTouch: true });
const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://localhost:4180/');
await page.evaluate(() => localStorage.setItem('ucb.save.v1', JSON.stringify({ quality: 'low' }))); await page.reload();
const wait = (t) => page.waitForTimeout(t), btn = (n) => page.getByRole('button', { name: n }).first();
const fresh = async () => { await page.reload(); await wait(500); };
const state = () => page.evaluate(() => { const g = window.__game.g, m = g.m; return { phase: g.phase, turn: m.turn, shots: m.shots, on: m.balls.filter((b) => b.on).length, players: m.players.length, variant: m.variant }; });
async function play(name) {
  await wait(1200);
  await page.evaluate(() => window.__game.shoot({ angle: window.__game.g.angle, power: 0.6, t: 0 }));
  const end = Date.now() + 90000; let s;
  do { await wait(300); s = await state(); } while (s.phase === 'moving' && Date.now() < end);
  console.log(name, JSON.stringify(s));
  await page.screenshot({ path: `/tmp/m-${name}.png` });
  await page.evaluate(() => window.__game.end(0)); await wait(1800);
  await page.screenshot({ path: `/tmp/m-${name}-end.png` });
}
await page.screenshot({ path: '/tmp/m-home.png' });
for (const v of ['حر (نقاط)', 'Disc Pool', 'تدريب']) { await btn('الكيرم Carrom').click(); await btn(v).click(); await btn('ابدأ المباراة').click(); await play('c-' + v[0]); await fresh(); }
await btn('الكيرم Carrom').click(); await btn('2 vs 2').click(); await btn('ابدأ المباراة').click(); await play('2v2'); await fresh();
await btn('9 Ball Pool').click(); await btn('ابدأ المباراة').click(); await play('9ball'); await fresh();
await btn('8 Ball Pool').click(); await btn('تحدي اليوم').click(); await btn('ابدأ المباراة').click(); await play('daily'); await fresh();
await btn('8 Ball Pool').click(); await btn('ضربات استعراضية').click(); await btn('ضربة 1').click(); await play('trick'); await fresh();
for (const t of [null, 'البلياردو']) { await btn('المراحل').click(); if (t) await btn(/البلياردو/).click(); await page.locator('.node.cur').click(); await btn('ابدأ').click(); await play('career-' + (t ? 'pool' : 'carrom')); await fresh(); }
await btn('البطولات').click(); await btn(/البطولة اليومية/).click(); await btn('سجّل في البطولة').click(); await wait(400); await page.screenshot({ path: '/tmp/m-cup.png' }); await btn(/العب/).click(); await play('cup');
console.log(errors.length ? errors : 'لا أخطاء');
await browser.close();
