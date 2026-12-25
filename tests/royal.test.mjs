// اختبارات ROYAL MARBLE النهائية: الطاولة المعتمدة، الفيزياء الحلقية (خارجي/داخلي/حر)، الجيوب، ومباراة كاملة
import assert from 'node:assert/strict';
import { TABLES, ball, step, simulate, DT } from '../src/engine/physics.js';
import { REGIONS } from '../src/engine/regional.js';
import { newMatch, play, tableOf, onTable } from '../src/engine/rules.js';
import { choose } from '../src/engine/ai.js';

const T = TABLES.royalmarble;
assert.ok(T && REGIONS.royalmarble, 'جدول رويال ماربل مسجل');
assert.ok(Math.abs(T.W - 114.4) < 1e-6 && Math.abs(T.H - 79.2) < 1e-6, `الأبعاد المعتمدة ${T.W}×${T.H}`);
assert.equal(T.pockets.length, 4);
assert.ok(Math.abs(T.pockets[0].r - 3.3) < 1e-9, 'نصف قطر الجيب المعتمد');
assert.ok(Math.abs(T.ring.ro - 5.72) < 1e-9 && Math.abs(T.ring.ri - 4.02) < 1e-9, `حلقة ${T.ring.ro}/${T.ring.ri}`);
console.log('✓ أبعاد رويال ماربل المعتمدة وحلقتها وجيوبها');

/* التشكيلة: 19 قطعة (9 بيضاء و9 سوداء وملكة)، داخل اللوح، بلا تداخل ولا قرص داخل جيب */
const m0 = newMatch({ game: 'royalmarble', variant: 'classic', players: [{ name: 'a' }, { name: 'b' }], seed: 5 });
assert.equal(m0.balls.length, 19);
assert.equal(m0.balls.filter((b) => b.kind === 'w').length, 9);
assert.equal(m0.balls.filter((b) => b.kind === 'b').length, 9);
assert.equal(m0.balls.filter((b) => b.kind === 'q').length, 1);
for (const b of m0.balls) {
  assert.ok(Math.abs(b.x) + b.r <= T.W / 2 + 1e-9 && Math.abs(b.y) + b.r <= T.H / 2 + 1e-9, `داخل اللوح ${b.id}`);
  for (const p of T.pockets) assert.ok(Math.hypot(b.x - p.x, b.y - p.y) > p.r + b.r, `لا قرص داخل جيب ${b.id}`);
}
for (let i = 0; i < m0.balls.length; i++) for (let j = i + 1; j < m0.balls.length; j++) {
  const a = m0.balls[i], b = m0.balls[j];
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1e-9, `لا تداخل ${a.id}/${b.id}: ${Math.hypot(a.x - b.x, a.y - b.y)}`);
}
console.log('✓ تشكيلة 19 قطعة سليمة بلا تداخل');

/* خيارات المباراة: الحلقة افتراضياً تعمل، والجيوب مفروضة في المباراة واختيارية في التدريب */
assert.deepEqual(m0.royalOpts, { annulus: true, pockets: true });
const mClassicOff = newMatch({ game: 'royalmarble', variant: 'classic', players: [{ name: 'a' }, { name: 'b' }], royalOpts: { pockets: false, annulus: false } });
assert.deepEqual(mClassicOff.royalOpts, { annulus: false, pockets: true });
const mPracticeOff = newMatch({ game: 'royalmarble', variant: 'practice', players: [{ name: 'a' }], royalOpts: { pockets: false } });
assert.deepEqual(mPracticeOff.royalOpts, { annulus: true, pockets: false });
console.log('✓ خيارات الحلقة/الجيوب مضبوطة');

/* ١) خارجي: الحلقة المتحركة تضرب قرصاً أمامها عن جدارها الخارجي */
{
  const s = ball('s', 's', -20, 0, T.strikerR, T.strikerM); s.vx = 95;
  const c = ball(1, 'w', 0, 0, T.R, T.coinM);
  const bs = [s, c], ev = [];
  let maxCoinX = -1e9;
  for (let i = 0; i < 900; i++) { step(bs, T, ev, { annulus: true, pockets: true }); maxCoinX = Math.max(maxCoinX, c.x); }
  assert.ok(ev.some((e) => e.t === 'hit' && e.ring === 'outer'), 'حدث تصادم حلقي خارجي');
  assert.ok(maxCoinX > 10, `القرص انطلق أمام الحلقة (أقصى x=${maxCoinX.toFixed(1)})`);
  console.log('✓ تصادم حلقي خارجي');
}

/* ٢) داخلي: قرص داخل الفتحة يلامس جدارها الداخلي فيدفع الحلقة */
{
  const s = ball('s', 's', 0, 0, T.strikerR, T.strikerM);
  const c = ball(1, 'w', 1, 0, T.R, T.coinM); c.vx = 60;
  const bs = [s, c], ev = [];
  for (let i = 0; i < 240; i++) step(bs, T, ev, { annulus: true, pockets: true });
  assert.ok(ev.some((e) => e.t === 'hit' && e.ring === 'inner'), 'حدث تصادم حلقي داخلي');
  assert.ok(s.x > 0.05, `الحلقة اندفعت مع اتجاه القرص من جدارها الداخلي (x=${s.x.toFixed(2)})`);
  console.log('✓ تصادم حلقي داخلي');
}

/* ٣) حر داخل الفتحة: نفس السرعة = مسافة ثابتة ولا أي تصادم */
{
  const s = ball('s', 's', 0, 0, T.strikerR, T.strikerM); s.vx = 60;
  const c = ball(1, 'w', 1, 0, T.R, T.coinM); c.vx = 60;
  const bs = [s, c], ev = [];
  let maxDev = 0;
  for (let i = 0; i < 300; i++) { step(bs, T, ev, { annulus: true, pockets: true }); maxDev = Math.max(maxDev, Math.abs(Math.hypot(c.x - s.x, c.y - s.y) - 1)); }
  assert.ok(maxDev < 0.01, `مسافة ثابتة داخل الفتحة (انحراف ${maxDev})`);
  assert.ok(!ev.some((e) => e.t === 'hit'), 'لا تصادمات داخل الفتحة');
  console.log('✓ قرص حر داخل فتحة الحلقة');
}

/* ٤) الجيوب: مع الجيوب تُلتقط الكرة، ودونها ترتد عن الحافة وتبقى على اللوح */
{
  const p = T.pockets[3], dx = p.x - (p.x - 10), dy = p.y - (p.y - 10), L = Math.hypot(dx, dy);
  const mk = () => { const b = ball(1, 'w', p.x - 10, p.y - 10, T.R, T.coinM); b.vx = 80 * dx / L; b.vy = 80 * dy / L; return b; };
  const bOn = mk(), evOn = simulate([bOn], T, 4, { annulus: true, pockets: true });
  assert.ok(evOn.some((e) => e.t === 'pot'), 'مع الجيوب: إدخال في الزاوية');
  const bOff = mk(), evOff = simulate([bOff], T, 4, { annulus: true, pockets: false });
  assert.ok(!evOff.some((e) => e.t === 'pot') && bOff.on && Math.abs(bOff.x) <= T.W / 2 - T.R + 1e-6 && Math.abs(bOff.y) <= T.H / 2 - T.R + 1e-6, 'دون جيوب: لا إدخال وبقاء داخل اللوح');
  console.log('✓ تبديل الجيوب يعمل في الفيزياء');
}

/* ٥) مباراة كاملة كمبيوتر ضد كمبيوتر: تنتهي، وكل الأقراص طوال الوقت داخل اللوح وبمواضع صالحة */
{
  const m = newMatch({ game: 'royalmarble', variant: 'classic', players: [{ name: 'a', ai: 'easy' }, { name: 'b', ai: 'easy' }], seed: 11 });
  let i = 0;
  const t0 = Date.now();
  while (!m.over && i < 400) {
    play(m, choose(m, 'easy', i + 3));
    for (const b of m.balls) if (b.on) assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Math.abs(b.x) <= T.W / 2 + 1 && Math.abs(b.y) <= T.H / 2 + 1, `قرص داخل اللوح ${JSON.stringify(b)}`);
    i++;
  }
  console.log('رويال ماربل:', m.over ? '✓' : '✗ لم تنتهِ', 'ضربات', i, 'الفائز', m.over?.winner, 'نقاط', m.over?.points, 'زمن', Date.now() - t0, 'ms');
  assert.ok(m.over, 'مباراة رويال ماربل تنتهي');
  assert.equal(onTable(m).length >= 0, true);
}
console.log('✓ كل اختبارات رويال ماربل ناجحة');
