// فيزياء الأقراص والكرات: احتكاك انزلاق ثم تدحرج، دوران خلفي/أمامي/جانبي، تصادم وارتداد وجيوب
export const DT = 1 / 600;

const pool = () => {
  const W = 254, H = 127, x = W / 2, y = H / 2;
  return {
    type: 'pool', W, H, R: 2.86, slide: 190, roll: 19, ballE: 0.95, railE: 0.78, max: 620,
    mouthC: 7.2, mouthS: 5.8,
    pockets: [[-x - 0.8, -y - 0.8, 5.6], [0, -y - 2.6, 5.2], [x + 0.8, -y - 0.8, 5.6], [-x - 0.8, y + 0.8, 5.6], [0, y + 2.6, 5.2], [x + 0.8, y + 0.8, 5.6]].map(([px, py, r]) => ({ x: px, y: py, r })),
  };
};
const carrom = () => {
  const W = 74, H = 74, c = 37 - 2.3;
  return {
    type: 'carrom', W, H, R: 1.6, strikerR: 2.07, coinM: 5.5, strikerM: 15, slide: 0, roll: 128, ballE: 0.92, railE: 0.74, max: 430,
    baseY: 25.6, baseX: 23.5,
    pockets: [[-c, -c], [c, -c], [-c, c], [c, c]].map(([px, py]) => ({ x: px, y: py, r: 2.55 })),
  };
};
export const TABLES = { pool: pool(), carrom: carrom() };

export const ball = (id, kind, x, y, r, m = 1) => ({ id, kind, x, y, vx: 0, vy: 0, sx: 0, sy: 0, z: 0, r, m, on: true });

function friction(b, t, dt) {
  const ux = b.vx - b.sx, uy = b.vy - b.sy, u = Math.hypot(ux, uy);
  if (t.slide && u > 0.8) {
    // انزلاق: السرعة والدوران يتقاربان حتى التدحرج
    const k = Math.min(t.slide * dt, u / 3.5) / u;
    b.vx -= ux * k; b.vy -= uy * k;
    b.sx += ux * k * 2.5; b.sy += uy * k * 2.5;
  } else {
    const v = Math.hypot(b.vx, b.vy), n = v - t.roll * dt;
    if (n <= 0.35) { b.vx = b.vy = b.sx = b.sy = b.z = 0; return; }
    b.vx *= n / v; b.vy *= n / v;
    b.sx = b.vx; b.sy = b.vy;
  }
  b.z *= 1 - 0.35 * dt;
}

/* ارتداد على محور: axis = 0 أفقي (حافة x) أو 1 */
function bounce(b, t, axis, sign, ev) {
  const v = axis ? b.vy : b.vx;
  if (v * sign <= 0) return;
  const speed = Math.abs(v);
  if (axis) { b.vy = -v * t.railE; b.sy *= -0.4; b.vx = b.vx * 0.97 - b.z * sign * 0.35; b.sx *= 0.7; }
  else { b.vx = -v * t.railE; b.sx *= -0.4; b.vy = b.vy * 0.97 + b.z * sign * 0.35; b.sy *= 0.7; }
  b.z *= 0.6;
  if (speed > 6) ev.push({ t: 'rail', a: b.id, v: speed });
}

function edges(b, t, ev) {
  const x = t.W / 2 - b.r, y = t.H / 2 - b.r;
  if (t.type === 'carrom') {
    for (const p of t.pockets) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < p.r * p.r) return pot(b, p, ev);
  } else {
    for (const p of t.pockets) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < p.r * p.r) return pot(b, p, ev);
    const ax = Math.abs(b.x), ay = Math.abs(b.y);
    const mouthY = ax > t.W / 2 - t.mouthC || ax < t.mouthS; // فتحة على الحافة الطويلة
    const mouthX = ay > t.H / 2 - t.mouthC;
    if ((ay > t.H / 2 + 0.6 && mouthY) || (ax > t.W / 2 + 0.6 && mouthX)) {
      let best = t.pockets[0];
      for (const p of t.pockets) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.x - best.x) ** 2 + (b.y - best.y) ** 2) best = p;
      return pot(b, best, ev);
    }
    if (!mouthX) { if (b.x > x) { bounce(b, t, 0, 1, ev); b.x = x; } else if (b.x < -x) { bounce(b, t, 0, -1, ev); b.x = -x; } }
    if (!mouthY) { if (b.y > y) { bounce(b, t, 1, 1, ev); b.y = y; } else if (b.y < -y) { bounce(b, t, 1, -1, ev); b.y = -y; } }
    return;
  }
  if (b.x > x) { bounce(b, t, 0, 1, ev); b.x = x; } else if (b.x < -x) { bounce(b, t, 0, -1, ev); b.x = -x; }
  if (b.y > y) { bounce(b, t, 1, 1, ev); b.y = y; } else if (b.y < -y) { bounce(b, t, 1, -1, ev); b.y = -y; }
}
function pot(b, p, ev) {
  ev.push({ t: 'pot', a: b.id, x: p.x, y: p.y, v: Math.hypot(b.vx, b.vy) });
  b.on = false; b.vx = b.vy = b.sx = b.sy = b.z = 0; b.x = p.x; b.y = p.y;
}

export function step(balls, t, ev) {
  let moving = false;
  for (const b of balls) {
    if (!b.on || (!b.vx && !b.vy && !b.sx && !b.sy)) continue;
    friction(b, t, DT);
    b.x += b.vx * DT; b.y += b.vy * DT;
    edges(b, t, ev);
    if (b.on && (b.vx || b.vy || b.sx || b.sy)) moving = true;
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a.on) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (!b.on) continue;
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
      const push = (min - d) / (a.m + b.m);
      a.x -= nx * push * b.m; a.y -= ny * push * b.m; b.x += nx * push * a.m; b.y += ny * push * a.m;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const J = ((1 + t.ballE) * rel) / (1 / a.m + 1 / b.m);
      a.vx -= (J / a.m) * nx; a.vy -= (J / a.m) * ny;
      b.vx += (J / b.m) * nx; b.vy += (J / b.m) * ny;
      if (!t.slide) { a.sx = a.vx; a.sy = a.vy; b.sx = b.vx; b.sy = b.vy; }
      ev.push({ t: 'hit', a: a.id, b: b.id, v: rel });
      moving = true;
    }
  }
  return moving;
}

export function simulate(balls, t, maxSeconds = 14) {
  const ev = [];
  for (let i = 0, n = maxSeconds / DT; i < n; i++) if (!step(balls, t, ev)) break;
  for (const b of balls) b.vx = b.vy = b.sx = b.sy = b.z = 0;
  return ev;
}
