// محتويات المتجر: كل العناصر تُرسم برمجياً من ألوانها
const T = (ar, en) => ({ ar, en });
export const STATS = [['power', T('القوة', 'Power')], ['aim', T('التصويب', 'Aim')], ['spin', T('الدوران', 'Spin')], ['accuracy', T('الدقة', 'Accuracy')], ['control', T('التحكم', 'Control')]];
const hsl = (h, s, l) => `hsl(${Math.round(h % 360)} ${s}% ${l}%)`;
const RARITY = [T('عادية', 'Common'), T('مميزة', 'Rare'), T('نادرة', 'Epic'), T('أسطورية', 'Legendary')];
export { RARITY };

const CUE_NAMES = [['الأرز', 'Cedar'], ['الصقر', 'Falcon'], ['الليل', 'Midnight'], ['الذهب', 'Gold'], ['الياقوت', 'Ruby'], ['الزمرد', 'Emerald'], ['البرق', 'Bolt'], ['اللؤلؤ', 'Pearl'], ['العنبر', 'Amber'], ['التنين', 'Dragon']];
const CUE_TIER = [['الأصيل', 'Classic'], ['الملكي', 'Royal'], ['الفاخر', 'Deluxe'], ['الأسطوري', 'Mythic'], ['البطل', 'Champion'], ['الخالد', 'Eternal']];
export const CUES = Array.from({ length: 56 }, (_, i) => {
  const tier = Math.floor(i / 10), n = CUE_NAMES[i % 10], r = Math.min(3, Math.floor(i / 13));
  const hue = (i % 10) * 37 + tier * 13;
  return {
    id: 'cue' + i, rarity: r, name: T(`${n[0]} ${CUE_TIER[tier][0]}`, `${CUE_TIER[tier][1]} ${n[1]}`),
    wrap: hsl(hue, 30 + tier * 14, 22 + (i % 3) * 6), ring: i % 4 === 3 || r === 3 ? '#ffd56a' : hsl(hue + 180, 60, 60), shaft: tier > 2 ? '#f4e2c0' : '#e2b877',
    base: { power: r, aim: (i + 1) % 3 === 0 ? r : Math.max(0, r - 1), spin: (i % 5) % (r + 1), accuracy: Math.max(0, r - (i % 2)), control: Math.floor(r / 1.5) },
    price: i === 0 ? 0 : r === 3 ? null : 2000 + i * 900, gems: r === 3 ? 60 + (i - 39) * 8 : null, level: 1 + Math.floor(i / 3),
  };
});
export const STRIKERS = Array.from({ length: 32 }, (_, i) => {
  const r = Math.min(3, Math.floor(i / 8)), hue = i * 47 + 200;
  return {
    id: 'str' + i, rarity: r, name: T(`${CUE_NAMES[i % 10][0]} ${['', 'II', 'III', 'IV'][Math.floor(i / 10)]}`.trim(), `${CUE_NAMES[i % 10][1]} ${['', 'II', 'III', 'IV'][Math.floor(i / 10)]}`.trim()),
    main: hsl(hue, 55 + r * 10, 30 + (i % 3) * 8), ring: r === 3 ? '#ffd56a' : hsl(hue + 40, 70, 72), points: 4 + (i % 5),
    base: { power: r, aim: Math.max(0, r - (i % 2)), spin: 0, accuracy: (i % 4) % (r + 1), control: Math.max(0, r - 1) },
    price: i === 0 ? 0 : r === 3 ? null : 1500 + i * 800, gems: r === 3 ? 50 + (i - 24) * 10 : null, level: 1 + Math.floor(i / 2),
  };
});
const set = (kind, rows) => rows.map(([ar, en, price, gems, look], i) => ({ id: kind + i, name: T(ar, en), price: gems ? null : price, gems: gems || null, level: 1 + i * 2, rarity: Math.min(3, Math.floor(i / 2)), ...look }));
export const POOL_TABLES = set('pt', [
  ['الأخضر الكلاسيكي', 'Classic Green', 0, 0, { felt: '#0f7a43', wood: '#5a2a12' }], ['الأزرق المحترف', 'Pro Blue', 8000, 0, { felt: '#12649a', wood: '#3b2412' }], ['العنابي', 'Burgundy', 15000, 0, { felt: '#7c1830', wood: '#2a1a10' }],
  ['البنفسجي', 'Violet', 30000, 0, { felt: '#4a2384', wood: '#20151f' }], ['الأسود الملكي', 'Royal Black', 60000, 0, { felt: '#1c2430', wood: '#8a6420', gold: true }], ['الذهبي', 'Golden', 0, 150, { felt: '#0d5c4a', wood: '#d6a532', gold: true }],
]);
export const BOARDS = set('bd', [
  ['خشب البتولا', 'Birch', 0, 0, { face: '#e8bd82', frame: '#6b3514' }], ['الماهوجني', 'Mahogany', 8000, 0, { face: '#dca066', frame: '#4a1712' }], ['الجوز', 'Walnut', 15000, 0, { face: '#c99a66', frame: '#2e1b0e' }],
  ['العاجي', 'Ivory', 30000, 0, { face: '#f2dfb8', frame: '#14283c' }], ['الأبنوس', 'Ebony', 60000, 0, { face: '#e0b074', frame: '#141012', gold: true }], ['الذهبي', 'Golden', 0, 150, { face: '#f0cf8a', frame: '#c99a2e', gold: true }],
]);
export const BALLS = set('bl', [
  ['الكلاسيكية', 'Classic', 0, 0, { tint: null }], ['الباستيل', 'Pastel', 10000, 0, { tint: 'pastel' }], ['النيون', 'Neon', 25000, 0, { tint: 'neon' }], ['المعدنية', 'Metallic', 0, 80, { tint: 'metal' }],
]);
export const COINS = set('cn', [
  ['أبيض وأسود', 'Black & White', 0, 0, { w: '#f4ead2', b: '#1d1a19', q: '#c4202c' }], ['عاج وأزرق', 'Ivory & Navy', 10000, 0, { w: '#fff3d8', b: '#14306e', q: '#d42a50' }], ['ذهب وأبنوس', 'Gold & Ebony', 25000, 0, { w: '#f4c95a', b: '#241a14', q: '#b0123c' }], ['جليد ونار', 'Ice & Fire', 0, 80, { w: '#cdf3ff', b: '#a8331c', q: '#7d2ae8' }],
]);
export const EFFECTS = set('fx', [
  ['بلا أثر', 'None', 0, 0, { color: null }], ['شرر ذهبي', 'Gold Sparks', 5000, 0, { color: '#ffd05a' }], ['لهب', 'Flame', 12000, 0, { color: '#ff6a2a' }], ['جليد', 'Frost', 20000, 0, { color: '#7fe4ff' }], ['بنفسج', 'Arcane', 0, 60, { color: '#c77dff' }],
]);
export const ARENAS = set('ar', [
  ['قاعة البطولات', 'Grand Hall', 0, 0, { a: '#2a1650', b: '#0b0620', light: '#ffe2b0' }], ['مقهى التراث', 'Heritage Café', 0, 0, { a: '#4a2412', b: '#170a04', light: '#ffd095' }], ['ليل الميناء', 'Harbor Night', 0, 0, { a: '#0d3352', b: '#04101c', light: '#cfe6ff' }], ['حديقة القصر', 'Palace Garden', 0, 0, { a: '#12422e', b: '#04150e', light: '#fff0c8' }], ['عرش الأبطال', "Champions' Throne", 0, 0, { a: '#4d0f22', b: '#160309', light: '#ffd9a0' }],
]);
export const FRAMES = set('fr', [
  ['ذهبي', 'Gold', 0, 0, { color: '#e8b54a' }], ['فضي', 'Silver', 5000, 0, { color: '#cfd6e2' }], ['ياقوتي', 'Ruby', 15000, 0, { color: '#e0405a' }], ['زمردي', 'Emerald', 25000, 0, { color: '#2ecf8a' }], ['ماسي', 'Diamond', 0, 100, { color: '#6fd8ff' }],
]);
export const WINFX = set('wf', [
  ['قصاصات ملونة', 'Confetti', 0, 0, { glyph: ['▮', '●', '▲'] }], ['نجوم', 'Stars', 8000, 0, { glyph: ['★', '✦', '✧'] }], ['تيجان', 'Crowns', 20000, 0, { glyph: ['👑', '✨'] }], ['جواهر', 'Gems', 0, 70, { glyph: ['💎', '✨'] }],
]);
export const AVATARS = set('av', [['سامي', 'Sami', 0, 0, { img: 0 }], ['ليلى', 'Layla', 0, 0, { img: 1 }], ['كريم', 'Karim', 6000, 0, { img: 2 }], ['نور', 'Nour', 6000, 0, { img: 3 }]]);
export const SHOP = { cue: CUES, striker: STRIKERS, ptable: POOL_TABLES, board: BOARDS, balls: BALLS, coins: COINS, effect: EFFECTS, winfx: WINFX, avatar: AVATARS, frame: FRAMES };
export const byId = (list, id) => list.find((x) => x.id === id) || list[0];
