import assert from 'node:assert/strict';
import { newMatch, play, clone, strike, judge, tableOf, targets, strikerSpot, sideOf } from '../src/engine/rules.js';
import { TABLES, ball, simulate } from '../src/engine/physics.js';
import { choose } from '../src/engine/ai.js';
import { REGIONS, REGION_IDS } from '../src/engine/regional.js';
for (const id of REGION_IDS) {
  const T = TABLES[id];
  console.log(id, 'W×H', T.W.toFixed(1), T.H.toFixed(1), 'R', T.R, 'strikerR', T.strikerR.toFixed(2), 'pocket r', T.pockets[0].r.toFixed(2), 'baseY', T.baseY.toFixed(1), 'baseX', T.baseX.toFixed(1), 'roll', T.roll, 'max', T.max);
  const players = [{ name: 'a', ai: 'hard' }, { name: 'b', ai: 'medium' }];
  for (const ai of ['easy', 'medium', 'hard']) {
    const m = newMatch({ game: id, variant: 'classic', players: [{ name: 'a', ai }, { name: 'b', ai: 'medium' }], seed: 5 });
    let i = 0, fouls = 0;
    const t0 = Date.now();
    while (!m.over && i < 400) {
      const shot = choose(m, m.players[m.turn].ai, i + 3);
      const r = play(m, shot);
      if (r.foul) fouls++;
      for (const b of m.balls) if (b.on) assert.ok(Number.isFinite(b.x) && Math.abs(b.x) <= T.W / 2 + 1 && Math.abs(b.y) <= T.H / 2 + 1, JSON.stringify(b));
      i++;
    }
    console.log(' ', ai, m.over ? '✓' : '✗ لم تنتهِ', 'ضربات', i, 'الفائز', m.over?.winner, 'نقاط', m.over?.points, 'أخطاء', fouls, 'زمن', Date.now() - t0, 'ms', 'لون', m.colours, 'ملكة', m.queen, 'bonus', m.bonus, 'opening', m.opening);
  }
}
// a direct pot into a corner pocket must pot; a shot straight at the middle of the rail must bounce
for (const id of REGION_IDS) {
  const T = TABLES[id];
  const p = T.pockets[0];
  const b = ball(1, 'w', p.x - Math.sign(p.x) * 30 * (T.R / 3), p.y - Math.sign(p.y) * 30 * (T.R / 3), T.R, T.coinM);
  b.vx = Math.sign(p.x) * T.max * 0.5; b.vy = Math.sign(p.y) * T.max * 0.5;
  const ev = simulate([b], T);
  const r = ball(2, 'w', 0, 0, T.R, T.coinM); r.vx = 0; r.vy = -T.max * 0.6; r.x = T.W / 2; r.y = 0; r.vx = T.max * 0.6; r.vy = 0;
  const ev2 = simulate([r], T);
  console.log(id, 'جيب:', ev.some((e) => e.t === 'pot'), 'ارتداد عن الحافة:', ev2.some((e) => e.t === 'rail'), 'بقي داخل اللوح:', r.on && Math.abs(r.x) <= T.W / 2 && Math.abs(r.y) <= T.H / 2);
}
