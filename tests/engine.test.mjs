import assert from 'node:assert';
import { TABLES, ball, simulate } from '../src/engine/physics.js';
import { newMatch, play, clone } from '../src/engine/rules.js';
import { choose } from '../src/engine/ai.js';
const P = TABLES.pool;
const cue = (vx, sx = 0) => Object.assign(ball(0, 'cue', -60, 10, P.R), { vx, sx });
// تصادم مركزي: ضربة عادية، ودوران أمامي يتبع، وخلفي يرجع
const after = (spin) => { const a = cue(120, spin), b = ball(1, 'solid', 0, 10, P.R); simulate([a, b], P); return { a, b }; };
const f = after(140), n = after(0), d = after(-140);
assert.ok(f.a.x > n.a.x + 5 && n.a.x > d.a.x + 5, `دوران: ${f.a.x} ${n.a.x} ${d.a.x}`);
assert.ok(n.b.x > 20 || !n.b.on);
console.log('✓ الدوران الأمامي والخلفي يغيّر مسار الضاربة');
const lone = cue(600); simulate([lone], P); assert.ok(lone.on && Math.abs(lone.x) <= P.W / 2 && Math.abs(lone.y) <= P.H / 2);
const straight = ball(1, 'solid', 100, 40, P.R); straight.vx = 120 * 0.77; straight.vy = 120 * 0.64;
assert.ok(simulate([straight], P).some((e) => e.t === 'pot'), 'جيب الزاوية');
console.log('✓ الارتداد يبقي الكرة داخل الطاولة، والجيوب تلتقطها');
// مباريات كاملة كمبيوتر ضد كمبيوتر
const players = [{ name: 'a', ai: 'hard' }, { name: 'b', ai: 'medium' }];
for (const [game, variant] of [['8ball', 'classic'], ['9ball', 'classic'], ['carrom', 'classic'], ['carrom', 'freestyle'], ['carrom', 'discpool']]) {
  const m = newMatch({ game, variant, players, seed: 5 });
  let i = 0;
  const t0 = Date.now();
  while (!m.over && i < 260) {
    const shot = choose(m, m.players[m.turn].ai, i + 3);
    play(m, shot);
    for (const b of m.balls) if (b.on) assert.ok(Number.isFinite(b.x) && Math.abs(b.x) <= 130 && Math.abs(b.y) <= 70);
    i++;
  }
  console.log(m.over ? '✓' : '✗', game, variant, 'ضربات', i, 'الفائز', m.over?.winner, 'زمن', Date.now() - t0, 'ms');
  assert.ok(m.over, 'المباراة تنتهي');
}
