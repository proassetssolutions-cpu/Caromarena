// التقدم والاقتصاد. كل شيء محلي على الجهاز
import { CUES, STRIKERS, SHOP, byId } from './catalog.js';
import { rng } from '../engine/rules.js';
import { REGION_CUPS } from './world.js';

const KEY = 'ucb.save.v1';
const mem = { v: null };
export const fresh = () => ({
  name: '', avatar: 'av0', frame: 'fr0', coins: 5000, gems: 25, xp: 0, trophies: 0,
  wins: 0, losses: 0, pots: 0, history: [], career: { carrom: {}, pool: {} }, trick: {},
  owned: { cue: ['cue0'], striker: ['str0'], ptable: ['pt0'], board: ['bd0'], balls: ['bl0'], coins: ['cn0'], effect: ['fx0'], winfx: ['wf0'], avatar: ['av0', 'av1'], frame: ['fr0'] },
  use: { cue: 'cue0', striker: 'str0', ptable: 'pt0', board: 'bd0', balls: 'bl0', coins: 'cn0', effect: 'fx0', winfx: 'wf0' },
  upgrades: {}, login: { day: null, streak: 0 }, missions: { day: null, week: null, d: {}, w: {}, claimed: {} }, ach: {}, chest: { day: null }, cups: {},
  roomsOwned: ['royal', 'classic', 'pakistani', 'iranian', 'kurdish'], room: { carrom: null, pool: null, regional: null },
  regStats: {}, regWins: {}, cups: {},
  settings: { lang: 'ar', music: 0.35, sfx: 0.8, quality: 'high', lighting: 'warm', cam: 'auto', camSens: 1, assist: true, haptics: true, opponent: true }, grantSeen: 0,
});
export function load() {
  let s = mem.v;
  try { s = JSON.parse(localStorage.getItem(KEY)) || s; } catch { /* محظور */ }
  const f = fresh();
  return s ? { ...f, ...s, owned: { ...f.owned, ...s.owned }, use: { ...f.use, ...s.use }, settings: { ...f.settings, ...s.settings }, career: { ...f.career, ...s.career }, room: { ...f.room, ...s.room }, regStats: { ...s.regStats }, regWins: { ...s.regWins }, roomsOwned: s.roomsOwned || f.roomsOwned } : f;
}
export function store(s) { mem.v = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* الذاكرة فقط */ } }

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const week = (d = new Date()) => today(new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()));
export const levelOf = (xp) => { let l = 1, need = 200; while (xp >= need) { xp -= need; l++; need = 200 + (l - 1) * 60; } return { level: l, into: xp, need }; };
export const TIERS = [['Bronze', 'برونزي', 0, '#c57b45'], ['Silver', 'فضي', 100, '#c9d2e0'], ['Gold', 'ذهبي', 300, '#ffc73a'], ['Platinum', 'بلاتيني', 600, '#5fd0e8'], ['Diamond', 'ماسي', 1000, '#5a8cff'], ['Legend', 'أسطوري', 1600, '#ff9a2a']].map(([en, ar, min, color]) => ({ name: { ar, en }, min, color }));
export const tierOf = (t) => [...TIERS].reverse().find((x) => t >= x.min);

/* خصائص الأداة المستخدمة مع ترقياتها (0..8 لكل خاصية) */
export function gear(s, kind) {
  const item = byId(kind === 'striker' ? STRIKERS : CUES, s.use[kind]), up = s.upgrades[item.id] || {};
  const out = {};
  for (const k of ['power', 'aim', 'spin', 'accuracy', 'control']) out[k] = (item.base[k] || 0) + (up[k] || 0);
  return out;
}
/* الأثر الفعلي محدود عمداً: القوة +8% كحد أقصى، والباقي خطوط إرشاد أطول */
export const effects = (g) => ({ power: 1 + Math.min(8, g.power) * 0.01, spin: 0.85 + Math.min(8, g.spin) * 0.04, aim: 55 + g.aim * 14, accuracy: 9 + g.accuracy * 3.5, control: 8 + g.control * 3 });
export const MAX_UP = 5;
export const upCost = (n) => 1200 * (n + 1) * (n + 1);
export function upgrade(s, id, stat) {
  const n = s.upgrades[id]?.[stat] || 0;
  if (n >= MAX_UP || s.coins < upCost(n)) return null;
  return { ...s, coins: s.coins - upCost(n), upgrades: { ...s.upgrades, [id]: { ...s.upgrades[id], [stat]: n + 1 } } };
}
export function buy(s, kind, id) {
  const it = byId(SHOP[kind], id), cur = it.gems ? 'gems' : 'coins', price = it.gems || it.price;
  if (s.owned[kind].includes(id)) return use(s, kind, id);
  if (levelOf(s.xp).level < it.level || s[cur] < price) return null;
  return use({ ...s, [cur]: s[cur] - price, owned: { ...s.owned, [kind]: [...s.owned[kind], id] } }, kind, id);
}
export const use = (s, kind, id) => (kind === 'avatar' || kind === 'frame' ? { ...s, [kind]: id } : { ...s, use: { ...s.use, [kind]: id } });

/* يضيف مكافأة، ومعها مكافأة الارتقاء بالمستوى */
export function reward(s, { coins = 0, gems = 0, xp = 0, trophies = 0 }) {
  const a = levelOf(s.xp).level, b = levelOf(s.xp + xp).level;
  let lc = 0, lg = 0;
  for (let l = a + 1; l <= b; l++) { lc += 500 + l * 100; lg += l % 5 === 0 ? 15 : 3; }
  return [{ ...s, coins: s.coins + coins + lc, gems: s.gems + gems + lg, xp: s.xp + xp, trophies: Math.max(0, s.trophies + trophies) }, b > a ? { level: b, coins: lc, gems: lg } : null];
}

export const MISSIONS = {
  d: [['play', 3, { coins: 500 }, 'العب ٣ مباريات', 'Play 3 matches'], ['win', 1, { coins: 600 }, 'افز بمباراة', 'Win a match'], ['pot', 15, { coins: 400, gems: 2 }, 'أدخل ١٥ كرة أو قرصاً', 'Pot 15 balls or coins']],
  w: [['play', 20, { coins: 3000, gems: 10 }, 'العب ٢٠ مباراة', 'Play 20 matches'], ['win', 10, { coins: 4000, gems: 15 }, 'افز بعشر مباريات', 'Win 10 matches'], ['star', 15, { coins: 3000, gems: 10 }, 'اجمع ١٥ نجمة في المراحل', 'Earn 15 career stars']],
};
export function refresh(s, now = new Date()) {
  const m = { ...s.missions, claimed: { ...s.missions.claimed } };
  if (m.day !== today(now)) { m.day = today(now); m.d = {}; for (const k in m.claimed) if (k.startsWith('d')) delete m.claimed[k]; }
  if (m.week !== week(now)) { m.week = week(now); m.w = {}; for (const k in m.claimed) if (k.startsWith('w')) delete m.claimed[k]; }
  return { ...s, missions: m };
}
export function track(s, what) {
  const n = refresh(s), m = n.missions, add = (o) => { const r = { ...o }; for (const k in what) r[k] = (r[k] || 0) + what[k]; return r; };
  return { ...n, missions: { ...m, d: add(m.d), w: add(m.w) }, pots: n.pots + (what.pot || 0) };
}
export const DAILY = [{ coins: 500 }, { coins: 800 }, { gems: 5 }, { coins: 1200 }, { coins: 1500 }, { gems: 10 }, { coins: 4000, gems: 15 }];
export function claimDaily(s, now = new Date()) {
  if (s.login.day === today(now)) return null;
  const y = today(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const streak = s.login.day === y ? s.login.streak + 1 : 1, prize = DAILY[(streak - 1) % 7];
  return { prize, s: { ...reward(s, prize)[0], login: { day: today(now), streak } } };
}
/* سجل كل نمط إقليمي مستقل: فوز وخسارة وأفضل نتيجة، وتصنيف محلي بسيط من النتائج */
export const REG_RATING = (w, l) => 1000 + 32 * w - 18 * l;
export function regResult(s, region, won, points) {
  const r = s.regStats[region] || { w: 0, l: 0, best: 0, games: 0 };
  return { ...s, regStats: { ...s.regStats, [region]: { w: r.w + (won ? 1 : 0), l: r.l + (won ? 0 : 1), games: r.games + 1, best: Math.max(r.best, won ? points || 0 : 0) } } };
}
/* منح لوحة المالك: تُطبَّق مرة واحدة لكل منحة (grantSeen) حتى لا تتكرر الهدية */
export function applyGrants(s, grants) {
  let n = { ...s, owned: Object.fromEntries(Object.entries(s.owned || {}).map(([k, v]) => [k, [...v]])), career: { carrom: { ...s.career?.carrom }, pool: { ...s.career?.pool } }, cups: { ...s.cups } };
  let seen = s.grantSeen || 0;
  for (const g of [...grants].sort((a, b) => a.id - b.id)) {
    if (!g.id || g.id <= seen) continue;
    seen = g.id;
    const p = g.payload || {};
    if (p.type === 'wallet') { n = reward(n, { coins: p.coins || 0, gems: p.gems || 0, xp: p.xp || 0 })[0]; n.coins = Math.max(0, n.coins); n.gems = Math.max(0, n.gems); }
    else if (p.type === 'unlock') { for (const tab of p.tab === 'both' ? ['carrom', 'pool'] : [p.tab]) for (let i = 0; i < Math.min(200, p.n || 0); i++) n.career[tab][i] = Math.max(1, n.career[tab][i] || 0); }
    else if (p.type === 'item' && Array.isArray(n.owned[p.kind]) && !n.owned[p.kind].includes(p.id)) n.owned[p.kind] = [...n.owned[p.kind], p.id];
    else if (p.type === 'cupReset') delete n.cups[p.cup];
  }
  n.grantSeen = seen;
  return n;
}
export const ACHIEVEMENTS = [
  ['first', '🥇', 'أول فوز', 'First Win', (s) => s.wins, 1, { coins: 1000 }], ['w25', '🏅', '٢٥ فوزاً', '25 Wins', (s) => s.wins, 25, { gems: 20 }], ['w100', '🏆', '١٠٠ فوز', '100 Wins', (s) => s.wins, 100, { gems: 80 }],
  ['p100', '🎯', 'مئة كرة', '100 Pots', (s) => s.pots, 100, { coins: 3000 }], ['p1000', '💥', 'ألف كرة', '1000 Pots', (s) => s.pots, 1000, { gems: 60 }],
  ['st30', '⭐', '٣٠ نجمة', '30 Stars', (s) => stars(s), 30, { coins: 5000 }], ['st300', '🌟', '٣٠٠ نجمة', '300 Stars', (s) => stars(s), 300, { gems: 100 }],
  ['cue10', '🎱', '١٠ عصي', '10 Cues', (s) => s.owned.cue.length, 10, { gems: 30 }],
];
export const stars = (s) => [...Object.values(s.career.carrom), ...Object.values(s.career.pool)].reduce((a, b) => a + b, 0);
export const CHESTS = [
  { id: 'free', name: { ar: 'الصندوق المجاني', en: 'Free Chest' }, coins: [200, 700], gems: [0, 3], price: 0 },
  { id: 'gold', name: { ar: 'الصندوق الذهبي', en: 'Gold Chest' }, coins: [1500, 4000], gems: [2, 10], price: 3000, item: 0.25 },
  { id: 'royal', name: { ar: 'الصندوق الملكي', en: 'Royal Chest' }, coins: [6000, 15000], gems: [10, 30], price: 40, cur: 'gems', item: 1 },
];
export function openChest(s, id, seed = Date.now()) {
  const c = CHESTS.find((x) => x.id === id), cur = c.cur || 'coins';
  if (c.id === 'free' && s.chest.day === today()) return null;
  if (s[cur] < c.price) return null;
  const rand = rng(seed | 0), pick = ([a, b]) => Math.round(a + rand() * (b - a));
  let n = { ...s, [cur]: s[cur] - c.price, ...(c.id === 'free' && { chest: { day: today() } }) };
  const prize = { coins: pick(c.coins), gems: pick(c.gems) };
  if (rand() < (c.item || 0)) {
    const kind = rand() < 0.5 ? 'cue' : 'striker', left = SHOP[kind].filter((x) => !n.owned[kind].includes(x.id) && x.rarity <= (c.id === 'royal' ? 3 : 1));
    if (left.length) { const it = left[Math.floor(rand() * left.length)]; prize.item = { kind, id: it.id }; n = { ...n, owned: { ...n.owned, [kind]: [...n.owned[kind], it.id] } }; }
  }
  return { prize, s: reward(n, prize)[0] };
}
/* بطولات إقصائية ضد الكمبيوتر: ثلاثة أدوار */
export const CUPS = [
  { id: 'daily', name: { ar: 'البطولة اليومية', en: 'Daily Cup' }, color: '#c57b45', fee: 0, prize: { coins: 10000 }, ai: ['easy', 'easy', 'medium'], period: () => today(), runs: 1 },
  { id: 'weekly', name: { ar: 'البطولة الأسبوعية', en: 'Weekly Cup' }, color: '#c9d2e0', fee: 5000, prize: { coins: 40000, gems: 20 }, ai: ['easy', 'medium', 'hard'], period: () => week(), runs: 3 },
  { id: 'world', name: { ar: 'كأس العالم', en: 'World Cup' }, color: '#ffc73a', fee: 20000, prize: { coins: 120000, gems: 60 }, ai: ['medium', 'hard', 'expert'], period: () => week(), runs: 3 },
  { id: 'champs', name: { ar: 'بطولة الأبطال', en: 'Champions' }, color: '#6fd8ff', fee: 50, cur: 'gems', prize: { coins: 300000, gems: 150 }, ai: ['hard', 'expert', 'expert'], period: () => week(), runs: 1 },
];
export const cupState = (s, c) => (s.cups[c.id]?.period === c.period() ? s.cups[c.id] : { period: c.period(), runs: 0, round: null });
export function enterCup(s, id, game) {
  const c = CUPS.find((x) => x.id === id) || REGION_CUPS.find((x) => x.id === id), st = cupState(s, c), cur = c.cur || 'coins';
  if (st.round != null) return s;
  if (st.runs >= c.runs || s[cur] < c.fee) return null;
  return { ...s, [cur]: s[cur] - c.fee, cups: { ...s.cups, [id]: { period: c.period(), runs: st.runs + 1, round: 0, game } } };
}
