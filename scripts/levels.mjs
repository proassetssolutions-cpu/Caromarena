// يولّد 100 مرحلة لكل لعبة، ويتأكد أن كلاً منها تُحل فعلاً بالمحرك نفسه
import fs from 'node:fs';
import { newMatch, play, rng } from '../src/engine/rules.js';
import { choose } from '../src/engine/ai.js';

export function solve(level, max = 14) {
  const m = newMatch({ game: level.game === 'carrom' ? 'carrom' : '8ball', variant: 'challenge', players: [{ name: 's' }], level: { ...level, limit: max } });
  let i = 0;
  while (!m.over) play(m, choose(m, 'hard', level.seed + i++).ideal);
  return m.over.winner === 0 ? m.shots : null;
}
const AI = ['easy', 'easy', 'medium', 'hard', 'expert'];
const out = {};
for (const game of ['carrom', 'pool']) {
  out[game] = [];
  for (let i = 0; i < 100; i++) {
    const zone = Math.floor(i / 20), k = i % 20, t0 = Date.now();
    if (k % 10 === 9) { out[game].push({ type: 'boss', ai: AI[zone === 0 && k < 10 ? 0 : Math.min(4, zone + (k > 10 ? 1 : 0))], nine: game === 'pool' && k === 9 && zone % 2 === 0 }); continue; }
    const special = game === 'pool' ? 'order' : 'queen';
    const type = i < 4 ? 'clear' : k % 5 === 4 ? 'bank' : k % 5 === 2 ? special : 'clear';
    let n = type === 'bank' ? 1 + (zone > 2 ? 1 : 0) : Math.min(7, 1 + zone + Math.floor(k / 7) + (i > 1 ? 1 : 0));
    let level = null;
    for (let a = 0; a < 40 && !level; a++) {
      const l = { game, type, n, seed: (game === 'pool' ? 5000 : 100) + i * 41 + a };
      const par = solve(l, n * 2 + 5);
      if (par) level = { ...l, par, limit: par + Math.max(1, 3 - Math.floor(zone / 2)) };
      else if (a % 8 === 7 && n > 1) n--;
    }
    if (!level) throw new Error(`تعذر ${game} ${i}`);
    out[game].push(level);
    if (i % 20 === 18) console.log(game, i, level.n, level.type, level.par, Date.now() - t0, 'ms');
  }
}
// الضربات الاستعراضية: كل كرة ترتد من الحافة قبل الجيب
out.trick = [];
for (let i = 0; out.trick.length < 24 && i < 400; i++) {
  const l = { game: 'pool', type: 'bank', n: 1 + Math.floor(out.trick.length / 10), seed: 9000 + i * 17 };
  const par = solve(l, 8);
  if (par) out.trick.push({ ...l, par, limit: par + 2 });
}
console.log('ضربات استعراضية', out.trick.length);
fs.writeFileSync(new URL('../src/engine/levels.json', import.meta.url), JSON.stringify(out));
console.log('✓ 200 مرحلة');
