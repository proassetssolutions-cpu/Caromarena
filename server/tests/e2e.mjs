// لاعبان في متصفحين يلعبان عبر الخادم من واجهة اللعبة نفسها (ابنِ أولاً: VITE_E2E=1 OUT=/tmp/ucb)
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import { createServer } from '../app.js';

fs.rmSync('/tmp/ucb-e2e.db', { force: true });
const server = await createServer({ port: 0, dbFile: '/tmp/ucb-e2e.db', staticDir: process.env.WEB || '/tmp/ucb', graceMs: 4000 });
const url = `http://localhost:${server.port}/`;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const errors = [];
const player = async (name) => {
  const ctx = await browser.newContext({ viewport: { width: 854, height: 480 } });
  await ctx.addInitScript(() => localStorage.setItem('ucb.save.v1', JSON.stringify({ settings: { lang: 'ar', music: 0, sfx: 0, quality: 'low' } })));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  await p.goto(url);
  await p.getByRole('button', { name: /أونلاين/ }).click();
  await p.getByLabel('اسم اللاعب').fill(name);
  await p.getByRole('button', { name: 'إنشاء الحساب' }).click();
  await p.getByText('مباراة مصنفة').waitFor();
  return p;
};
const wait = (t) => new Promise((r) => setTimeout(r, t));
const state = (p) => p.evaluate(() => { const g = window.__game.g; return { phase: g.phase, turn: g.m.turn, seat: g.seat, n: g.n, balls: g.m.balls.map((b) => [b.id, b.on, +b.x.toFixed(3), +b.y.toFixed(3)]) }; });
const until = async (p, f, t = 90000) => { const end = Date.now() + t; for (;;) { const s = await state(p); if (f(s)) return s; if (Date.now() > end) throw new Error('timeout ' + JSON.stringify({ ...s, balls: 0 })); await wait(300); } };
const shot = async (p, n) => { await wait(600); await p.screenshot({ path: `/tmp/o-${n}.png` }); };

const a = await player('صادق'), b = await player('سارة');
await shot(a, 'lobby');
// الصداقة والدعوة
await a.getByRole('button', { name: 'الأصدقاء' }).click(); await a.getByLabel('اسم صديقك').fill('سارة'); await a.getByRole('button', { name: 'إضافة' }).click();
await b.getByRole('button', { name: 'الأصدقاء' }).click(); await b.getByRole('button', { name: 'قبول' }).click();
await a.getByRole('button', { name: 'الكيرم' }).click(); await a.getByRole('button', { name: 'دعوة' }).click();
await b.getByRole('alertdialog').waitFor(); await shot(b, 'invite');
await b.getByRole('button', { name: 'قبول' }).click();
await a.waitForFunction(() => window.__game?.g); await b.waitForFunction(() => window.__game?.g);
let sa = await state(a), sb = await state(b);
const P = []; P[sa.seat] = a; P[sb.seat] = b;
await wait(1500);
// ضربة بالسحب الحقيقي من صاحب الدور
const first = P[sa.turn], second = P[1 - sa.turn];
await first.mouse.move(427, 347); await first.mouse.down(); await first.mouse.move(430, 400); await first.mouse.move(433, 430); await wait(300); await shot(first, 'aim'); await first.mouse.up();
await until(a, (s) => s.n === 1 && ['aim', 'wait'].includes(s.phase)); await until(b, (s) => s.n === 1 && ['aim', 'wait'].includes(s.phase));
sa = await state(a); sb = await state(b);
console.log('ضربة كيرم متزامنة:', JSON.stringify(sa.balls) === JSON.stringify(sb.balls), 'الدور', sa.turn, sb.turn);
await shot(a, 'a'); await shot(b, 'b');
await P[sa.turn].getByRole('button', { name: 'رسائل' }).click(); await P[sa.turn].getByRole('button', { name: /ضربة رائعة/ }).click(); await shot(P[1 - sa.turn], 'chat');
// انقطاع وعودة: إعادة تحميل الصفحة تستعيد المباراة
await second.reload(); await second.waitForFunction(() => window.__game?.g, null, { timeout: 30000 });
const sr = await until(second, (s) => ['aim', 'wait'].includes(s.phase));
console.log('استعادة بعد إعادة التحميل:', sr.n === 1 && JSON.stringify(sr.balls) === JSON.stringify(sa.balls));
// انسحاب
await first.getByRole('button', { name: 'إيقاف مؤقت' }).click(); await first.getByRole('button', { name: /انسحاب/ }).click();
await second.getByText('فوز رائع').waitFor({ timeout: 20000 }); await shot(second, 'end');
// مطابقة مصنفة على البلياردو
await first.goto(url); await second.goto(url);
for (const p of [first, second]) { await p.getByRole('button', { name: /أونلاين/ }).click(); await p.getByRole('button', { name: '\u200E8 Ball' }).first().click(); }
await a.waitForFunction(() => window.__game?.g); await b.waitForFunction(() => window.__game?.g);
sa = await state(a); sb = await state(b); const Q = []; Q[sa.seat] = a; Q[sb.seat] = b;
await wait(1500);
await Q[sa.turn].mouse.move(32, 120); await Q[sa.turn].mouse.down(); await Q[sa.turn].mouse.move(32, 430); await Q[sa.turn].mouse.up();
await until(a, (s) => s.n === 1 && ['aim', 'wait'].includes(s.phase)); await until(b, (s) => s.n === 1 && ['aim', 'wait'].includes(s.phase));
sa = await state(a); sb = await state(b);
console.log('ضربة بلياردو متزامنة:', JSON.stringify(sa.balls) === JSON.stringify(sb.balls));
await shot(a, 'pool');
// الخصم يغلق التطبيق ولا يعود
await b.context().close();
await a.getByText('انقطاع الاتصال').waitFor({ timeout: 20000 }); await shot(a, 'dc');
await a.getByRole('button', { name: 'متابعة' }).click();
await a.getByRole('button', { name: 'الترتيب' }).click(); await shot(a, 'board');
console.log(errors.length ? errors : 'لا أخطاء');
await browser.close(); await server.close(); process.exit(0);
