// قواعد اللعبتين: إنشاء المباراة، تنفيذ الضربة، ثم الحكم على نتيجتها
import { TABLES, ball, simulate } from './physics.js';
import { REGIONS, RULES, seatSpot, SEAT_YAW } from './regional.js';

export const isCarrom = (g) => g === 'carrom' || !!REGIONS[g];
export const isGiant = (g) => !!REGIONS[g];
export const regionOf = (m) => (REGIONS[m.game] ? REGIONS[m.game] : null);
export const ruleOf = (m) => regionOf(m)?.rules || null;
/* اتجاه جلوس اللاعب في لعبة كيرم (راديان): الكاميرا خلف خطه. v المدى الأفقي للوح */
export const seatYaw = (m, p = m.turn) => { const s = isCarrom(m.game) ? ruleOf(m)?.seat || 'h' : 'h'; return m.players.length === 4 ? SEAT_YAW[s][p] : SEAT_YAW[s][team(m, p)]; };
/* أول ضربة في مباراة كيرم: من موضع المضرب نحو المركز (أو نحو مركز التشكيلة) */
export const aimIn = (m, t) => { const [x, y] = strikerAt(m, t), b = m.balls.filter((q) => q.on && q.kind !== 's' && q.kind !== 'cue'); const cx = b.length ? b.reduce((a, q) => a + q.x, 0) / b.length : 0, cy = b.length ? b.reduce((a, q) => a + q.y, 0) / b.length : 0; return Math.hypot(cx - x, cy - y) > 1 ? Math.atan2(cy - y, cx - x) : Math.atan2(-y, -x); };

export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
export const tableOf = (m) => TABLES[m.game] || TABLES.pool;
/* نسخة مستقلة تماماً من حالة المباراة: كل ما يغيّره الحكم يُنسخ بالقيمة لا بالمرجع،
   وإلا فإن تجارب الكمبيوتر الوهمية (clone ثم judge) كانت تعدّل نقاط وعقوبات المباراة الحقيقية */
export const clone = (m) => ({
  ...m,
  balls: m.balls.map((b) => ({ ...b })),
  score: [...m.score],
  groups: m.groups && [...m.groups],
  colours: m.colours ? [...m.colours] : m.colours,
  due: m.due ? [...m.due] : m.due,
  bonus: m.bonus ? [...m.bonus] : m.bonus,
  over: m.over ? { ...m.over } : m.over,
});
export const team = (m, p = m.turn) => p % 2;

const R = TABLES.pool.R;
function rack(order, rows, rand) {
  const out = [], d = R * 2 + 0.04, x0 = TABLES.pool.W / 4;
  let k = 0;
  rows.forEach((n, i) => { for (let j = 0; j < n; j++) out.push([order[k++], x0 + i * d * 0.866 + rand() * 0.02, (j - (n - 1) / 2) * d + rand() * 0.02]); });
  return out;
}
const kindOf = (n) => (n === 8 ? 'eight' : n < 8 ? 'solid' : 'stripe');
const poolBall = (n, x, y) => ball(n, n === 0 ? 'cue' : kindOf(n), x, y, R);
const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function carromBalls(queen) {
  const T = TABLES.carrom, d = T.R * 2 + 0.02, out = [];
  const add = (kind, x, y) => out.push(ball(out.length + 1, kind, x, y, T.R, T.coinM));
  if (queen) add('q', 0, 0);
  const ring = (n, r, off, kinds) => { for (let i = 0; i < n; i++) { const a = off + (i / n) * Math.PI * 2; add(kinds(i), Math.cos(a) * r, Math.sin(a) * r); } };
  ring(6, d, Math.PI / 6, (i) => (i % 2 ? 'b' : 'w'));
  // الحلقة الخارجية: ستة على المحاور البعيدة وستة بينها
  ring(12, d * 2, Math.PI / 6, (i) => (i % 2 ? 'b' : 'w'));
  return out;
}

/* config: {game:'carrom'|'8ball'|'9ball', variant, players:[{name, ai}], seed} */
export function newMatch({ game, variant = 'classic', players, seed = 1, level = null, royalOpts = null }) {
  const rand = rng(seed);
  const m = { game, variant, players, turn: 0, score: [0, 0], groups: null, over: null, shots: 0, hand: false, breaking: true, queen: null, msg: null, level, balls: [] };
  if (variant === 'challenge') {
    m.breaking = false; m.balls = levelBalls(level);
    m.hand = false;
  } else if (REGIONS[game]) {
    /* التوزيع مكتوب بوحدة نصف قطر القرص (نصف قطر القرص فيه 1)، كبقية مقاسات الطاولة، فيُحوَّل إلى سنتيمتر بضربه في نصف القطر */
    const TR = TABLES[game].R;
    m.balls = RULES[game].layout(TABLES[game]).map((c, i) => ball(i + 1, c.kind, c.x * TR, c.y * TR, TR, TABLES[game].coinM));
    m.opening = REGIONS[game].rules.breakShots; // ضربات الافتتاح المتبقية
    m.due = [0, 0]; m.bonus = [0, 0];
    /* خيارات رويال ماربل: الفيزياء الحلقية مفعّلة افتراضياً. «دون جيوب» للتدريب الحر فقط (ساحة رماية بلا فوز)،
       فالمباراة التنافسية بلا جيوب لا يمكن أن تنتهي بإدخال الأقراص؛ لذا تُفرض الجيوب في أي متغير آخر */
    if (game === 'royalmarble') m.royalOpts = { annulus: royalOpts?.annulus !== false, pockets: variant === 'practice' ? royalOpts?.pockets !== false : true };
  } else if (game === 'carrom') {
    m.balls = carromBalls(variant === 'classic' || variant === 'freestyle');
    if (variant === 'practice') m.balls = carromBalls(true);
  } else if (game === '9ball') {
    const rest = shuffle([2, 3, 4, 5, 6, 7, 8], rand);
    m.balls = [poolBall(0, -TABLES.pool.W / 4, 0), ...rack([1, rest[0], rest[1], rest[2], 9, rest[3], rest[4], rest[5], rest[6]], [1, 2, 3, 2, 1], rand).map(([n, x, y]) => poolBall(n, x, y))];
  } else {
    const rest = shuffle([2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15], rand);
    const order = [1, 9, rest[0], rest[1], 8, rest[2], rest[3], rest[4], rest[5], rest[6], rest[7], rest[8], rest[9], rest[10], rest[11]];
    m.balls = [poolBall(0, -TABLES.pool.W / 4, 0), ...rack(order, [1, 2, 3, 4, 5], rand).map(([n, x, y]) => poolBall(n, x, y))];
  }
  return m;
}

/* توزيعة مرحلة من بذرتها */
export function levelBalls({ game, seed, n, type }) {
  const rand = rng(seed * 7919 + 13), T = TABLES[game === 'carrom' ? 'carrom' : 'pool'], out = [];
  const free = (x, y, r) => out.every((b) => Math.hypot(b.x - x, b.y - y) > b.r + r + 0.6) && T.pockets.every((p) => Math.hypot(p.x - x, p.y - y) > p.r + r + 3);
  const spot = (w, h, r) => { for (let i = 0; i < 400; i++) { const x = (rand() - 0.5) * w, y = (rand() - 0.5) * h; if (free(x, y, r)) return [x, y]; } return [0, 0]; };
  if (game === 'carrom') {
    for (let i = 0; i < n; i++) { const [x, y] = spot(54, 42, T.R); const kind = i === 0 && type === 'queen' ? 'q' : i % 2 ? 'b' : 'w'; out.push(ball(i + 1, kind, x, y - 3, T.R, T.coinM)); }
  } else {
    const cue = spot(T.W * 0.7, T.H * 0.7, R); out.push(poolBall(0, ...cue));
    for (let i = 1; i <= n; i++) out.push(poolBall(i, ...spot(T.W - 26, T.H - 26, R)));
  }
  return out;
}

export const onTable = (m) => m.balls.filter((b) => b.on && b.kind !== 'cue' && b.kind !== 's');
/* الكرات المسموح ضربها أولاً */
export function targets(m, t = team(m)) {
  const on = onTable(m);
  if (m.variant === 'challenge') return m.level.type === 'order' ? [on.reduce((a, b) => (a.id < b.id ? a : b), on[0])].filter(Boolean) : on;
  if (m.variant === 'practice') return on;
  if (REGIONS[m.game]) {
    if (m.opening > 0) return on; // في الافتتاح يُضرب أي قرص
    const q = on.filter((b) => b.kind === 'q');
    if (!m.colours) return on.filter((b) => b.kind !== 'q'); // يُحدَّد اللون بعد افتتاح غير حاسم
    const mine = on.filter((b) => b.kind === m.colours[t]);
    const rs = regionOf(m).rules;
    if (rs.queen === 'own' && typeof m.queen !== 'number' && mine.length <= rs.ready) return [...(mine.length > 1 ? mine : []), ...q];
    if (rs.queen === 'bonus' && q.length) return [...mine, ...q];
    return mine;
  }
  if (m.game === 'carrom') {
    if (m.variant === 'freestyle') return on;
    const mine = on.filter((b) => b.kind === (t ? 'b' : 'w'));
    if (m.variant === 'classic' && m.queen == null && on.some((b) => b.kind === 'q') && mine.length <= 7) return [...mine.length > 1 ? mine : [], ...on.filter((b) => b.kind === 'q')];
    return mine;
  }
  if (m.game === '9ball') return on.length ? [on.reduce((a, b) => (a.id < b.id ? a : b))] : [];
  if (!m.groups) return on.filter((b) => b.kind !== 'eight');
  const mine = on.filter((b) => b.kind === m.groups[t]);
  return mine.length ? mine : on.filter((b) => b.kind === 'eight');
}

/* موضع المضرب على خط اللاعب: side 0 أسفل، 1 أعلى، 2 يسار، 3 يمين */
export function strikerSpot(side, t, table = 'carrom', seat = 'h') {
  const T = TABLES[table] || TABLES.carrom, u = t * T.baseX;
  if (T.giant) return seatSpot(T, seat, side, u);
  return side === 0 ? [u, T.baseY] : side === 1 ? [-u, -T.baseY] : side === 2 ? [-T.baseY, u] : [T.baseY, -u];
}
/* موضع مضرب اللاعب صاحب الدور، بمقعد النمط نفسه؛ كل من يحتاج موضع المضرب يمر من هنا */
export const strikerAt = (m, t, side = sideOf(m)) => spotFor(m, t, side);
const spotFor = (m, t, side = sideOf(m)) => { const rs = ruleOf(m); return strikerSpot(side, t, m.game, rs ? rs.seat : 'h'); };
/* الأول أسفل، الثاني أعلى، ثم يسار ويمين في الزوجي */
export const sideOf = (m, p = m.turn) => (m.players.length === 4 ? [0, 2, 1, 3][p] : p);
/* هل المضرب يسع هذا الموضع: لا يمس قرصاً ولا يقع في جيب اللوح الضخم */
export function spotFree(m, x, y, r) {
  const T = tableOf(m);
  if (T.giant && T.pockets.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + r)) return false;
  /* مضرب رويال الحلقي: الموضع صالح إذا لم يقطع أي قرص شريط الحلقة — قرص داخل الفتحة (d <= Ri-r) أو خارجها كلياً (d >= Ro+r)
     لا يتعارض مع الحلقة، بخلاف القرص المصمت الذي يحتاج d >= strikerR+r من المركز */
  if (T.ring && m.royalOpts?.annulus !== false && r >= T.strikerR - 1e-9)
    return m.balls.every((b) => {
      if (!b.on || b.kind === 's' || b.kind === 'cue') return true;
      const d = Math.hypot(b.x - x, b.y - y);
      return d <= T.ring.ri - b.r || d >= T.ring.ro + b.r;
    });
  return m.balls.every((b) => !b.on || b.kind === 's' || b.kind === 'cue' || Math.hypot(b.x - x, b.y - y) >= b.r + r);
}
/* أقرب موضع خالٍ على خط الرمي إلى t؛ يعيد t نفسه إن كان خالياً، وإلا يبحث على الجانبين ثم على طول الخط كله */
export function freeStriker(m, t) {
  for (let k = 0; k <= 40; k++) for (const s of [1, -1]) {
    const u = Math.max(-1, Math.min(1, t + s * k * 0.05)), [x, y] = strikerAt(m, u);
    if (spotFree(m, x, y, tableOf(m).strikerR)) return u;
  }
  return t;
}

/* shot: {angle, power 0..1, spinX, spinY, t (موضع المضرب), cue:[x,y]} — يجهز السرعات */
export function strike(m, shot, stats = {}) {
  const T = tableOf(m), speed = T.max * (stats.power || 1) * Math.max(0.04, Math.min(1, shot.power));
  const dx = Math.cos(shot.angle), dy = Math.sin(shot.angle);
  let c;
  if (isCarrom(m.game)) {
    const [x, y] = spotFor(m, shot.t);
    c = ball('s', 's', x, y, T.strikerR, T.strikerM);
    m.balls.push(c);
  } else {
    c = m.balls[0];
    if (m.hand && shot.cue) [c.x, c.y] = shot.cue;
    c.on = true;
    const k = (stats.spin || 1) * 1.25;
    c.sx = dx * speed * (shot.spinY || 0) * k; c.sy = dy * speed * (shot.spinY || 0) * k;
    c.z = speed * (shot.spinX || 0) * 0.6 * (stats.spin || 1);
  }
  c.vx = dx * speed; c.vy = dy * speed;
  if (isCarrom(m.game)) { c.sx = c.vx; c.sy = c.vy; }
}

function respot(m, b) {
  const T = tableOf(m), step = b.r * 2.05;
  const ox = isCarrom(m.game) ? 0 : T.W / 4;
  for (let k = 0; k < 200; k++) {
    const a = k * 2.39996, d = step * 0.55 * Math.sqrt(k), x = ox + Math.cos(a) * d, y = Math.sin(a) * d;
    if (spotFree(m, x, y, b.r)) { b.x = x; b.y = y; b.on = true; return; }
  }
  b.x = ox; b.y = 0; b.on = true;
}
const M = (ar, en) => ({ ar, en });

/* يحكم على أحداث الضربة ويعدّل المباراة. يعيد {foul, keep, potted, msg} */
export function judge(m, ev) {
  const byId = new Map(m.balls.map((b) => [b.id, b]));
  const cueId = isCarrom(m.game) ? 's' : 0;
  const potted = ev.filter((e) => e.t === 'pot' && e.a !== cueId).map((e) => byId.get(e.a));
  const scratched = ev.some((e) => e.t === 'pot' && e.a === cueId);
  const firstHit = ev.find((e) => e.t === 'hit' && (e.a === cueId || e.b === cueId));
  const first = firstHit && byId.get(firstHit.a === cueId ? firstHit.b : firstHit.a);
  const t = team(m), wasBreak = m.breaking;
  m.shots++; m.breaking = false; m.hand = false;
  if (isCarrom(m.game)) m.balls = m.balls.filter((b) => b.kind !== 's');
  // الأهداف كما كانت قبل الضربة
  const before = clone(m); for (const p of potted) before.balls.find((b) => b.id === p.id).on = true;
  const legal = targets(before, t).map((b) => b.id);
  let foul = null, keep = false, msg = null;

  if (m.variant === 'challenge') {
    const cue = m.game !== 'carrom' && m.balls[0];
    if (scratched) foul = M('سقطت الضاربة', 'Cue ball potted');
    else if (m.level.type === 'order' && potted.length + (first ? 1 : 0) && first && !legal.includes(first.id)) foul = M('ابدأ بأصغر رقم', 'Hit the lowest number first');
    let good = potted;
    if (m.level.type === 'bank') {
      const railed = new Set();
      for (const e of ev) { if (e.t === 'rail') railed.add(e.a); if (e.t === 'pot' && e.a !== cueId && !railed.has(e.a)) { respot(m, byId.get(e.a)); good = good.filter((b) => b.id !== e.a); msg = M('يجب أن ترتد من الحافة أولاً', 'Must bounce off a cushion first'); } }
    }
    if (foul) { good.forEach((b) => respot(m, b)); good = []; m.shots++; }
    if (cue && !cue.on) respot(m, cue);
    if (!onTable(m).length) m.over = { winner: 0 };
    else if (m.shots >= m.level.limit) m.over = { winner: 1 };
    return { foul, keep: true, potted: good, msg: foul || msg };
  }

  if (m.variant === 'practice') {
    if (scratched && m.game !== 'carrom') { respot(m, m.balls[0]); m.hand = true; }
    if (!onTable(m).length) m.over = { winner: 0 };
    return { foul: null, keep: true, potted, msg: null };
  }

  if (REGIONS[m.game]) return judgeRegion(m, { byId, potted, scratched, first, t });
  if (m.game === 'carrom') {
    const mineKind = t ? 'b' : 'w';
    if (scratched) foul = M('خطأ: سقط المضرب', 'Foul: striker pocketed');
    const own = potted.filter((b) => (m.variant === 'freestyle' ? b.kind !== 'q' : b.kind === mineKind));
    const queen = potted.find((b) => b.kind === 'q');
    if (m.variant === 'freestyle') {
      if (foul) { potted.forEach((b) => respot(m, b)); m.score[t] = Math.max(0, m.score[t] - 10); }
      else potted.forEach((b) => (m.score[t] += b.kind === 'w' ? 20 : b.kind === 'b' ? 10 : 50));
      keep = !foul && potted.length > 0;
      if (!onTable(m).length) m.over = { winner: m.score[0] === m.score[1] ? t : m.score[0] > m.score[1] ? 0 : 1 };
    } else {
      keep = !foul && (own.length > 0 || !!queen);
      // الملكة تحتاج تغطية بقرص من لونك
      if (m.queen === 'w' + t) {
        if (own.length && !foul) { m.queen = t; msg = M('غُطيت الملكة 👑', 'Queen covered 👑'); }
        else { respot(m, m.balls.find((b) => b.kind === 'q')); m.queen = null; msg = M('لم تُغطَّ الملكة فعادت', 'Queen not covered, returned'); }
      }
      if (queen) {
        if (foul) respot(m, queen);
        else if (own.length) { m.queen = t; msg = M('غُطيت الملكة 👑', 'Queen covered 👑'); }
        else { m.queen = 'w' + t; msg = M('غطِّ الملكة بقرصك التالي', 'Cover the queen'); }
      }
      if (foul) {
        potted.filter((b) => b.kind === mineKind).forEach((b) => respot(m, b));
        const gone = m.balls.find((b) => b.kind === mineKind && !b.on);
        if (gone) respot(m, gone);
      }
      for (const who of [0, 1]) {
        const k = who ? 'b' : 'w', left = m.balls.filter((b) => b.kind === k && b.on).length;
        // لا يخرج آخر قرص والملكة على اللوح
        if (!left && m.variant === 'classic' && typeof m.queen !== 'number' && !(m.queen === 'w' + who)) {
          const last = potted.find((b) => b.kind === k);
          if (last) { respot(m, last); msg = M('لا تُنهِ قبل الملكة', 'Cover the queen before finishing'); keep = false; }
        } else if (!left && typeof m.queen === 'string' && m.queen === 'w' + who) { keep = true; continue; }
        else if (!left && !m.over) {
          const other = m.balls.filter((b) => b.kind === (who ? 'w' : 'b') && b.on).length;
          m.over = { winner: who, points: other + (m.queen === who ? 3 : 0) };
        }
      }
      m.score = [m.balls.filter((b) => b.kind === 'w' && !b.on).length, m.balls.filter((b) => b.kind === 'b' && !b.on).length];
    }
  } else {
    const cue = m.balls[0];
    if (scratched) foul = M('خطأ: سقطت الكرة البيضاء', 'Foul: scratch');
    else if (!first) foul = M('خطأ: لم تلمس أي كرة', 'Foul: no ball hit');
    else if (!legal.includes(first.id)) foul = M('خطأ: ضربت كرة ليست لك أولاً', 'Foul: wrong ball first');
    else if (!potted.length) {
      const i = ev.indexOf(firstHit);
      if (!ev.slice(i).some((e) => e.t === 'rail')) foul = M('خطأ: لم تصل أي كرة إلى الحافة', 'Foul: no cushion after contact');
    }
    if (m.game === '9ball') {
      const nine = potted.find((b) => b.id === 9);
      if (nine && !foul) m.over = { winner: t };
      else if (nine) respot(m, nine);
      keep = !foul && potted.length > 0;
      m.score[t] += foul ? 0 : potted.length;
    } else {
      const eight = potted.find((b) => b.kind === 'eight');
      const mine = m.groups ? potted.filter((b) => b.kind === m.groups[t]) : potted.filter((b) => b.kind !== 'eight');
      if (eight && wasBreak) respot(m, eight);
      else if (eight) m.over = { winner: !foul && legal.includes(eight.id) ? t : 1 - t };
      if (!m.groups && !foul && !wasBreak && mine.length) {
        const k = mine[0].kind, o = k === 'solid' ? 'stripe' : 'solid';
        m.groups = t ? [o, k] : [k, o];
        msg = M(k === 'solid' ? 'لك الكرات المصمتة' : 'لك الكرات المخططة', k === 'solid' ? 'You have solids' : 'You have stripes');
      }
      keep = !foul && (wasBreak ? potted.length > 0 : m.groups ? potted.some((b) => b.kind === m.groups[t]) : mine.length > 0);
      if (m.groups) m.score = [0, 1].map((i) => m.balls.filter((b) => b.kind === m.groups[i] && !b.on).length);
    }
    if (!cue.on) respot(m, cue);
    if (foul) { m.hand = true; keep = false; }
  }
  if (!m.over && !keep) m.turn = (m.turn + 1) % m.players.length;
  return { foul, keep, potted, msg: foul || msg };
}

/* ضربة كاملة فورية (للذكاء الاصطناعي والاختبارات) */
/* حكم الأنماط الإقليمية: لكل نمط قواعده من REGIONS[game].rules */
function judgeRegion(m, { potted, scratched, t }) {
  const rs = regionOf(m).rules;
  let foul = null, keep = false, msg = null;
  const put = (b) => respot(m, b);
  const decide = (k) => { m.colours = t ? [k === 'w' ? 'b' : 'w', k] : [k, k === 'w' ? 'b' : 'w']; msg = m.colours[t] === 'w' ? M('لك الأقراص البيضاء', 'You play white') : M('لك الأقراص السوداء', 'You play black'); };
  const ownKind = () => m.colours?.[t];
  const isOwn = (b) => !!ownKind() && b.kind === ownKind();
  const colName = () => (ownKind() === 'w' ? M('الأبيض', 'white') : M('الأسود', 'black'));
  const countGone = () => (ownKind() ? m.balls.filter((b) => b.kind === ownKind() && !b.on).length : 0);
  /* يرجع n من أقراصك الداخلة إلى الوسط؛ أولها ما أدخلته في هذه الضربة ثم ما أدخلته قبلها. يعيد ما رجع */
  const returnOwn = (n) => {
    const list = [...potted.filter((b) => isOwn(b)), ...m.balls.filter((b) => isOwn(b) && !b.on && !potted.includes(b))].slice(0, n);
    list.forEach(put); return list.length;
  };
  /* قرص لم يُدخل من أقراصك (يبقى خارجاً إن كنت أنهيت)، أو قرص أدخلته الآن */
  const spare = () => m.balls.find((b) => isOwn(b) && b.on && !potted.includes(b)) || potted.find((b) => isOwn(b));

  if (m.due[t] > 0 && !scratched) {
    // عقوبة مستحقة: لا تُحتسب ضربتك حتى تعيد قرصاً من أقراصك إلى الوسط
    if (!ownKind()) { m.due[t] = 0; keep = false; }
    else {
      const n = returnOwn(1), left = m.balls.filter((b) => isOwn(b) && b.on).length;
      m.due[t]--;
      msg = n ? M('عاد قرص من أقراصك إلى الوسط وفّى العقوبة', 'One of your coins returned, foul paid') : M('لا قرص لك يُعاد: سقطت العقوبة', 'No coin to return, foul waived');
      keep = m.due[t] > 0 && left > 0;
      if (!left && rs.queen !== 'none' && typeof m.queen !== 'number') msg = M('لا تُنهِ قبل الملكة', 'Cover the queen before finishing');
    }
  } else if (scratched) {
    foul = M('خطأ: سقط المضرب في الجيب', 'Foul: striker pocketed');
    if (m.opening > 0 || !m.colours) {
      potted.forEach(put);
      if (!m.colours && m.opening > 0) m.opening--;
    } else if (rs.foul === 'due') {
      const n = returnOwn(rs.due), due = rs.due - n, sp = due ? spare() : null;
      if (sp) m.due[t] = due;
      msg = n ? M(`عاد ${n} من أقراصك إلى الوسط`, `${n} of your coins returned`) : sp ? M('عليك عقوبة: أعد قرصاً من أقراصك في ضربتك التالية', 'You owe a foul: return one of your coins next shot') : null;
    } else if (rs.foul === 'one') {
      const gold = potted.find((b) => b.kind === 'q');
      if (gold) put(gold);
      const n = returnOwn(1);
      if (!n && !gold) { const sp = spare(); if (sp) m.due[t] = 1; }
    } else potted.forEach(put); // لا عقوبة: تُلغى نتيجة الضربة
  } else if (m.opening > 0 || !m.colours) {
    // الافتتاح: ضربات محددة يُضرب فيها أي قرص، وأول قرص من لون يُدخل يحدد اللون
    const solid = potted.filter((b) => b.kind !== 'q');
    if (m.opening > 0) m.opening--;
    if (rs.queen === 'bonus') { const g = potted.find((b) => b.kind === 'q'); if (g) { m.bonus[t] += 2; msg = M('القرص الذهبي لك: نقطتان', 'Golden coin: two points'); } }
    if (solid.length && !m.colours) { decide(solid[0].kind); keep = true; }
    else if (!m.colours) keep = m.opening > 0;
    else keep = solid.some(isOwn) || (rs.queen === 'bonus' && potted.some((b) => b.kind === 'q'));
  } else {
    const mine = potted.filter(isOwn), q = potted.find((b) => b.kind === 'q');
    if (rs.queen === 'own') {
      if (m.queen === 'w' + t) {
        if (mine.length) { m.queen = t; msg = M('غُطيت الملكة 👑', 'Queen covered 👑'); } else { put(m.balls.find((b) => b.kind === 'q')); m.queen = null; msg = M('لم تُغطَّ الملكة فعادت', 'Queen not covered, returned'); }
      }
      if (q) {
        if (mine.length) { m.queen = t; msg = M('غُطيت الملكة 👑', 'Queen covered 👑'); } else { m.queen = 'w' + t; msg = M('غطِّ الملكة بقرص من لونك في الضربة التالية', 'Cover the queen with one of your coins on the next shot'); }
      }
      keep = mine.length > 0 || !!q;
    } else if (rs.queen === 'bonus') {
      if (q) { m.bonus[t] += 2; msg = M('القرص الذهبي لك: نقطتان', 'Golden coin: two points'); }
      keep = mine.length > 0 || !!q;
    } else keep = mine.length > 0;
  }
  // الحافة: لا يُدخل آخر قرص والملكة لم تُغطَّ
  if (rs.queen === 'own' && m.colours && typeof m.queen !== 'number' && m.queen !== 'w' + t) {
    const left = m.balls.filter((b) => isOwn(b) && b.on).length;
    if (!left) { const last = potted.find(isOwn); if (last) { put(last); keep = false; msg = M('لا تُنهِ قبل الملكة', 'Cover the queen before finishing'); } }
  }
  if (m.colours && !m.over) for (const who of [0, 1]) {
    const k = m.colours[who];
    if (m.balls.some((b) => b.kind === k && b.on)) continue;
    if (m.queen === 'w' + who) continue;
    const other = m.balls.filter((b) => b.kind === m.colours[1 - who] && b.on).length;
    const pts = other + (rs.queen === 'own' && m.queen === who ? 3 : 0) + (rs.queen === 'bonus' ? m.bonus[who] || 0 : 0);
    m.over = { winner: who, points: pts };
  }
  if (!m.over && !keep) m.turn = (m.turn + 1) % m.players.length;
  m.score = [0, 1].map((i) => (m.colours ? m.balls.filter((b) => b.kind === m.colours[i] && !b.on).length : 0));
  void colName; void countGone;
  return { foul, keep, potted, msg: foul ? (msg ? { ar: `${foul.ar} ${msg.ar}`, en: `${foul.en} ${msg.en}` } : foul) : msg };
}

export function play(m, shot, stats) {
  strike(m, shot, stats);
  const ev = simulate(m.balls, tableOf(m), 14, m.royalOpts);
  return { ev, ...judge(m, ev) };
}
