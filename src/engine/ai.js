// خصم الكمبيوتر: يولّد ضربات «الكرة الشبح» ثم يجربها بمحرك الفيزياء نفسه
import { clone, targets, strike, judge, tableOf, team, sideOf, strikerAt, spotFree, onTable, rng, isCarrom, isGiant, aimIn } from './rules.js';
import { simulate } from './physics.js';

export const LEVELS = {
  easy: { noise: 3.2, powerNoise: 0.18, tries: 6 },
  medium: { noise: 1.3, powerNoise: 0.09, tries: 18 },
  hard: { noise: 0.45, powerNoise: 0.04, tries: 45 },
  expert: { noise: 0.06, powerNoise: 0.01, tries: 110 },
};
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
function blocked(m, x1, y1, x2, y2, r, skip) {
  const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1;
  return m.balls.some((b) => b.on && b !== skip && b.kind !== 'cue' && b.kind !== 's' && (() => {
    const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / l));
    return dist(x1 + dx * t, y1 + dy * t, b.x, b.y) < r + b.r - 0.15;
  })());
}

export function candidates(m, rand) {
  const T = tableOf(m), list = [], carrom = isCarrom(m.game);
  const goals = targets(m, team(m));
  const bank = m.level?.type === 'bank';
  const sources = [];
  if (carrom) {
    for (let t = -1; t <= 1.001; t += 0.125) {
      const [x, y] = strikerAt(m, t);
      if (spotFree(m, x, y, T.strikerR)) sources.push({ x, y, t });
    }
  } else if (m.hand) {
    // كرة باليد: ضعها خلف خط كل هدف وجيب
    for (const b of goals) for (const p of T.pockets) {
      const d = dist(b.x, b.y, p.x, p.y) || 1, x = b.x - ((p.x - b.x) / d) * 26, y = b.y - ((p.y - b.y) / d) * 26;
      if (Math.abs(x) < T.W / 2 - T.R - 1 && Math.abs(y) < T.H / 2 - T.R - 1 && spotFree(m, x, y, T.R)) sources.push({ x, y, cue: [x, y], only: b.id });
    }
    sources.push({ x: m.balls[0].x, y: m.balls[0].y, cue: [m.balls[0].x, m.balls[0].y] });
  } else sources.push({ x: m.balls[0].x, y: m.balls[0].y });
  const sr = carrom ? T.strikerR : T.R;
  for (const s of sources) for (const b of goals) {
    if (s.only != null && s.only !== b.id) continue;
    for (const p of T.pockets) {
      const aims = bank
        ? [[p.x, 2 * (T.H / 2 - b.r) - p.y], [p.x, -2 * (T.H / 2 - b.r) - p.y], [2 * (T.W / 2 - b.r) - p.x, p.y], [-2 * (T.W / 2 - b.r) - p.x, p.y]]
        : [[p.x, p.y]];
      for (const [ax, ay] of aims) {
        const d2 = dist(b.x, b.y, ax, ay) || 1, ux = (ax - b.x) / d2, uy = (ay - b.y) / d2;
        const gx = b.x - ux * (b.r + sr), gy = b.y - uy * (b.r + sr), d1 = dist(s.x, s.y, gx, gy) || 1;
        const cut = ((gx - s.x) * ux + (gy - s.y) * uy) / d1;
        if (cut < 0.22) continue;
        const obstacles = blocked(m, s.x, s.y, gx, gy, sr, b) + (!bank && blocked(m, b.x, b.y, p.x, p.y, b.r, b));
        const need = carrom
          ? Math.sqrt(2 * T.roll * (d1 + d2 / Math.max(0.3, cut * cut) + 16)) / T.max * 1.15
          : Math.sqrt(2 * 60 * (d1 + (d2 / Math.max(0.3, cut)) * 1.2 + 30)) / T.max * 1.25;
        const value = cut * 2 - (d1 + d2) / (T.W * 2) - obstacles * 2 - (bank ? 0.5 : 0) + rand() * 0.02;
        list.push({ angle: Math.atan2(gy - s.y, gx - s.x), power: Math.min(1, need), t: s.t ?? 0, cue: s.cue, value });
      }
    }
  }
  return list.sort((a, b) => b.value - a.value);
}

function score(m, shot) {
  const c = clone(m), t = team(c);
  strike(c, shot);
  const ev = simulate(c.balls, tableOf(c), 9, c.royalOpts);
  const left = onTable(c).length;
  const r = judge(c, ev);
  if (c.over) return c.over.winner === (m.variant === 'challenge' ? 0 : t) ? 1000 : -1000;
  let v = 0;
  if (r.foul) v -= 120;
  for (const b of r.potted) {
    const mine = isGiant(m.game) ? targets(m, t).some((x) => x.id === b.id) || m.opening > 0 : !isCarrom(m.game) || m.variant !== 'classic' && m.variant !== 'discpool' ? true : b.kind === (t ? 'b' : 'w') || b.kind === 'q';
    v += mine ? 100 : -70;
    if (m.game === '8ball' && m.groups && b.kind !== 'eight' && b.kind !== m.groups[t]) v -= 140;
  }
  v += (onTable(m).length - left) * 2;
  if (r.keep && r.potted.length) v += 20;
  return v;
}

/* مولّد: يعطي فرصة للواجهة بين التجارب كي لا تتجمد */
export function* think(m, level = 'medium', seed = Date.now()) {
  const rand = rng(seed | 0), cfg = LEVELS[level], T = tableOf(m);
  let list = candidates(m, rand);
  if (m.breaking && m.variant !== 'challenge') {
    if (isCarrom(m.game)) list = [-0.3, 0, 0.3, 0.6].map((t) => ({ angle: aimIn(m, t), power: 0.95, t, value: 0 })); // نحو مركز التشكيلة من موضع المضرب
    else { const c = m.balls[0], b = m.balls[1]; list = [{ angle: Math.atan2(b.y - c.y, b.x - c.x), power: 1, value: 1 }]; }
  }
  let best = null, bv = -1e9, n = 0;
  for (const shot of list) {
    if (n >= cfg.tries || bv >= 1000) break;
    const variants = level === 'expert' || level === 'hard' ? [shot, { ...shot, power: Math.min(1, shot.power * 1.3) }] : [shot];
    for (const s of variants) {
      const v = score(m, s) + s.value;
      n++;
      if (v > bv) { bv = v; best = s; }
      yield;
    }
    if (level === 'expert' && bv >= 118) break;
  }
  // لا ضربة مباشرة: المس أقرب هدف
  if (!best || bv < 0) {
    const goals = targets(m), src = isCarrom(m.game) ? strikerAt(m, 0) : [m.balls[0].x, m.balls[0].y];
    for (let i = 0; i < (level === 'easy' ? 3 : 24) && goals.length; i++) {
      const b = goals[i % goals.length];
      const t = isCarrom(m.game) ? rand() * 1.6 - 0.8 : 0, from = isCarrom(m.game) ? strikerAt(m, t) : src;
      const s = { angle: Math.atan2(b.y - from[1], b.x - from[0]) + (rand() - 0.5) * 0.25, power: 0.45 + rand() * 0.35, t, value: 0 };
      if (isCarrom(m.game) && !spotFree(m, ...from, T.strikerR)) continue;
      const v = score(m, s);
      if (v > bv) { bv = v; best = s; }
      yield;
    }
  }
  best ||= { angle: rand() * 6.28, power: 0.5, t: 0 };
  return { ...best, angle: best.angle + ((rand() - 0.5) * 2 * cfg.noise * Math.PI) / 180, power: Math.max(0.08, Math.min(1, best.power * (1 + (rand() - 0.5) * 2 * cfg.powerNoise))), ideal: best, score: bv };
}
export function choose(m, level, seed) {
  const g = think(m, level, seed);
  let r;
  do r = g.next(); while (!r.done);
  return r.value;
}
