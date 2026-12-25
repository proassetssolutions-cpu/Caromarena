// فيزياء الأقراص والكرات: احتكاك انزلاق ثم تدحرج، دوران خلفي/أمامي/جانبي، تصادم وارتداد وجيوب
// كل قيم الطاولة بالسنتيمتر: السرعة سم/ث، الاحتكاك سم/ث²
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
/* لوح ضخم إقليمي: قياسات موحّدة المقياس (كل الأرقام نسبةً إلى قرص اللاعب)
   الطول والعرض وسمك الإطار والقرص والمضرب والجيوب والخطوط والاحتكاك كلها قابلة للضبط لكل نمط على حدة */
/* o: { id, R نصف قطر القرص، W عرض السطح، H طوله، striker نسبة نصف قطر المضرب إلى القرص، pocket نسبة نصف قطر الجيب،
       corner بعد مركز الجيب عن الحافة بأنصاف أقطار الجيب، base بعد خط الرمي عن المركز بوحدة القرص، ink نوع الخطوط،
       baseX نصف مدى خط الرمي بوحدة القرص (يُقصّ عند الحافة إن لزم) } */
export const giant = (o) => {
  const r = o.R, W = o.W * r, H = o.H * r, sr = r * o.striker, c = (o.corner || 1.2) * o.pocket * r;
  const horiz = (o.seat || 'h') !== 'v', lim = (horiz ? W : H) / 2 - sr - 0.5 * r;
  return {
    id: o.id, type: 'carrom', giant: true, region: o.id, W, H, R: r, strikerR: sr, coinM: r * r * o.mass, strikerM: r * r * o.mass * o.strikerM,
    slide: 0, roll: o.roll * r, ballE: o.ballE, railE: o.railE, max: o.max * r, pocketScale: o.pocket, rail: o.rail, depth: o.depth, ink: o.ink,
    ring: o.ringInset ? { ro: sr, ri: sr - o.ringInset, rm: sr - o.ringInset / 2 } : null,
    baseY: o.base * r, baseX: Math.min(o.baseX * r, lim),
    pockets: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => ({ x: sx * (W / 2 - c), y: sy * (H / 2 - c), r: o.pocket * r })),
  };
};
export const TABLES = { pool: pool(), carrom: carrom() };
export const registerTable = (id, t) => { TABLES[id] = t; return t; };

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

/* فتحات الجيوب في الحافة: قطعة مستقيمة بين زاويتين لكل حافة */
const mouths = new WeakMap();
function pocketWalls(t) {
  let walls = mouths.get(t);
  if (walls) return walls;
  const hx = t.W / 2, hy = t.H / 2, inset = 0.55;
  walls = { v: [], h: [] };
  for (const p of t.pockets) {
    const along = Math.sqrt(Math.max(0, (p.r + inset) ** 2 - inset ** 2));
    if (Math.abs(Math.abs(p.x) - hx) < 1) walls.v.push([p.y - along, p.y + along]);
    if (Math.abs(Math.abs(p.y) - hy) < 1) walls.h.push([p.x - along, p.x + along]);
  }
  const merge = (list) => { list.sort((a, b) => a[0] - b[0]); const out = []; for (const s of list) { const l = out[out.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else out.push([s[0], s[1]]); } return out; };
  walls.v = merge(walls.v); walls.h = merge(walls.h); mouths.set(t, walls);
  return walls;
}
const inMouth = (list, v) => list.some((s) => v > s[0] && v < s[1]);

function pot(b, p, ev) {
  ev.push({ t: 'pot', a: b.id, x: p.x, y: p.y, v: Math.hypot(b.vx, b.vy) });
  b.on = false; b.vx = b.vy = b.sx = b.sy = b.z = 0; b.x = p.x; b.y = p.y;
}

function edges(b, t, ev, pk = t.pockets) {
  const x = t.W / 2 - b.r, y = t.H / 2 - b.r;
  if (t.type === 'carrom') {
    for (const p of pk) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < p.r * p.r) return pot(b, p, ev);
    if (t.giant) {
      if (!pk.length) { // دون جيوب: حواف كاملة بلا فتحات
        if (b.x > x) { bounce(b, t, 0, 1, ev); b.x = x; } else if (b.x < -x) { bounce(b, t, 0, -1, ev); b.x = -x; }
        if (b.y > y) { bounce(b, t, 1, 1, ev); b.y = y; } else if (b.y < -y) { bounce(b, t, 1, -1, ev); b.y = -y; }
        return;
      }
      const w = pocketWalls(t);
      if (!inMouth(w.v, b.y)) { if (b.x > x) { bounce(b, t, 0, 1, ev); b.x = x; } else if (b.x < -x) { bounce(b, t, 0, -1, ev); b.x = -x; } }
      if (!inMouth(w.h, b.x)) { if (b.y > y) { bounce(b, t, 1, 1, ev); b.y = y; } else if (b.y < -y) { bounce(b, t, 1, -1, ev); b.y = -y; } }
      // خلف الجيب: يُعدّ داخلاً في أقرب جيب
      if (Math.abs(b.x) > t.W / 2 + 0.6 || Math.abs(b.y) > t.H / 2 + 0.6) {
        let best = pk[0];
        for (const p of pk) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.x - best.x) ** 2 + (b.y - best.y) ** 2) best = p;
        return pot(b, best, ev);
      }
      return;
    }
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

/* هل الحجر عند فوهة جيب؟ (نفس شروط الفوهات المستعملة في edges تماماً) */
function atMouth(t, b, pk = t.pockets) {
  const hx = t.W / 2, hy = t.H / 2, ax = Math.abs(b.x), ay = Math.abs(b.y);
  if (t.type === 'carrom') {
    if (!t.giant || !pk.length) return false;
    const w = pocketWalls(t);
    return (ax >= hx - b.r - 1e-9 && inMouth(w.v, b.y)) || (ay >= hy - b.r - 1e-9 && inMouth(w.h, b.x));
  }
  // بلياردو: فتحة في الحافة الأفقية عند هذا x، وفتحة في الحافة الرأسية عند هذا y
  const mouthY = ax > hx - t.mouthC || ax < t.mouthS;
  const mouthX = ay > hy - t.mouthC;
  return (ay >= hy - b.r - 1e-9 && mouthY) || (ax >= hx - b.r - 1e-9 && mouthX);
}
const nearestPocket = (t, b, pk = t.pockets) => { let best = pk[0]; for (const p of pk) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.x - best.x) ** 2 + (b.y - best.y) ** 2) best = p; return best; };

/* شبكة أمان: لا يستقر حجر خارج سطح اللعب مهما حدث (دفع تصادم، سرعة عالية، خطأ عدد).
   لا تمس الحركة الطبيعية: لا تتدخل إلا إذا كان الحجر خارج الحافة فعلاً، وما دام في فوهة جيب يُترك يدخل
   كما هو، فتبقى فيزياء الكيرم الكلاسيكي والبلياردو ونتائجهما كما هي بالضبط */
export function contain(b, t, ev, pk = t.pockets) {
  if (!b.on) return;
  // قيمة غير صالحة: يُعاد الحجر إلى مركز اللوح ساكناً بدل أن يختفي
  if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.r) || !(b.r > 0)) {
    b.x = Number.isFinite(b.x) ? b.x : 0; b.y = Number.isFinite(b.y) ? b.y : 0;
    if (!Number.isFinite(b.r) || !(b.r > 0)) b.r = t.R;
    b.vx = b.vy = b.sx = b.sy = b.z = 0;
    if (ev) ev.push({ t: 'fix', a: b.id });
    return;
  }
  const mx = t.W / 2 - b.r, my = t.H / 2 - b.r;
  /* هامش تسامح: الدفع المجهري بين الأحجار في محلّل التصادمات قد يزيح حجراً جزءاً من الألف من السنتيمتر،
     وهذا جزء من الفيزياء الطبيعية ولا يُلمس. الشبكة لا تعمل إلا عند خروج حقيقي عن سطح اللعب */
  /* على اللوح الضخم تتدخل الشبكة عند أي خروج حقيقي. أما الكيرم الكلاسيكي والبلياردو فلهما منطق جيوب خاص
     يعمل أثناء الحركة، فتؤخَّر الشبكة إلى ما بعد نصف قطر الحجر كاملاً: لا تلمس كرة في طريقها إلى جيب،
     ولا تتدخل إلا إذا أفلتت كرة فعلاً من الطاولة (شبكة طوارئ أخيرة) */
  const tol = t.giant ? Math.max(0.05, b.r * 0.06) : Math.max(0.05, b.r * 0.06) + t.R * 1.2;
  const out = b.x > mx + tol || b.x < -mx - tol || b.y > my + tol || b.y < -my - tol;
  if (!out) return;
  // داخل جيب: يُدخل بالشرط نفسه المستعمل أثناء الحركة
  for (const p of pk) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < p.r * p.r) return pot(b, p, ev || []);
  // في فوهة جيب: إن تجاوز الحافة بهامش الجيوب يُعدّ داخلاً في أقرب جيب، وإلا يُترك ليدخل بنفسه
  if (atMouth(t, b, pk)) {
    const far = Math.abs(b.x) > t.W / 2 + 0.6 || Math.abs(b.y) > t.H / 2 + 0.6;
    if (far) return pot(b, nearestPocket(t, b, pk), ev || []);
    return;
  }
  // خارج اللعب وليس في فوهة: يُعاد إلى سطح اللعب ساكناً في هذا الاتجاه
  if (b.x > mx) { b.x = mx; if (b.vx > 0) b.vx = 0; if (b.sx > 0) b.sx = 0; }
  else if (b.x < -mx) { b.x = -mx; if (b.vx < 0) b.vx = 0; if (b.sx < 0) b.sx = 0; }
  if (b.y > my) { b.y = my; if (b.vy > 0) b.vy = 0; if (b.sy > 0) b.sy = 0; }
  else if (b.y < -my) { b.y = -my; if (b.vy < 0) b.vy = 0; if (b.sy < 0) b.sy = 0; }
  if (ev) ev.push({ t: 'fix', a: b.id });
}

export function step(balls, t, ev, opts) {
  /* خيارات ROYAL MARBLE: الحلقة الحقيقية المفتوحة (annulus) والجيوب اختيارية. غياب opts = بلا أي تغيير لأي طور آخر،
     وعلى طاولة فيها ring تكون الحلقة مفعّلة افتراضياً ولا تُطفأ إلا بـ annulus:false صراحة */
  const annulus = !!(t.ring && opts?.annulus !== false);
  const pk = opts?.pockets === false ? [] : t.pockets;
  let moving = false;
  for (const b of balls) {
    if (!b.on || (!b.vx && !b.vy && !b.sx && !b.sy)) continue;
    friction(b, t, DT);
    b.x += b.vx * DT; b.y += b.vy * DT;
    edges(b, t, ev, pk);
    if (b.on && (b.vx || b.vy || b.sx || b.sy)) moving = true;
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    if (!a.on) continue;
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      if (!b.on) continue;
      if (annulus && (a.kind === 's' || b.kind === 's')) continue; // المضرب الحلقي يُعالج في مرحلته الخاصة أدناه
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
  if (annulus) {
    /* تصادم الحلقة المضرب مع الأقراص على شريطها الحقيقي: خارجي عند Ro، وداخلي عند Ri.
       القرص حر تماماً داخل الفتحة ما دام d < Ri - r، ولا يمسّه المضرب ولا يدفعه هناك */
    const s = balls.find((b) => b.kind === 's'), { ro, ri, rm } = t.ring;
    if (s && s.on) for (const c of balls) {
      if (c === s || !c.on) continue;
      const dx = c.x - s.x, dy = c.y - s.y, d = Math.hypot(dx, dy);
      if (d < 1e-9 || d < ri - c.r || d > ro + c.r) continue;
      const nx = dx / d, ny = dy / d, outer = d >= rm, target = outer ? ro + c.r : ri - c.r;
      c.x = s.x + nx * target; c.y = s.y + ny * target;
      const u = (c.vx - s.vx) * nx + (c.vy - s.vy) * ny, closing = outer ? -u : u;
      if (closing <= 0) continue;
      const J = ((1 + t.ballE) * closing) / (1 / c.m + 1 / s.m), cx = outer ? nx : -nx, cy = outer ? ny : -ny;
      c.vx += (J / c.m) * cx; c.vy += (J / c.m) * cy;
      s.vx -= (J / s.m) * cx; s.vy -= (J / s.m) * cy;
      if (!t.slide) { c.sx = c.vx; c.sy = c.vy; s.sx = s.vx; s.sy = s.vy; }
      ev.push({ t: 'hit', a: s.id, b: c.id, ring: outer ? 'outer' : 'inner', v: closing });
      moving = true;
    }
  }
  // احتواء الجميع: الدفع بين الأحجار قد يزيح حجراً ساكناً إلى خارج الحافة
  for (const b of balls) if (b.on) contain(b, t, ev, pk);
  return moving;
}

export function simulate(balls, t, maxSeconds = 14, opts) {
  const ev = [];
  for (let i = 0, n = maxSeconds / DT; i < n; i++) if (!step(balls, t, ev, opts)) break;
  for (const b of balls) b.vx = b.vy = b.sx = b.sy = b.z = 0;
  const pk = opts?.pockets === false ? [] : t.pockets;
  for (const b of balls) contain(b, t, ev, pk); // ضمان أخير: لا حجر خارج اللوح عند انتهاء الضربة
  return ev;
}
