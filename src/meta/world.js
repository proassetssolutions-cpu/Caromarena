// القاعات والبطولات الإقليمية. كلها محفوظة على الجهاز (لا خادم لها بعد)
const T = (ar, en) => ({ ar, en });
const weekStart = (d = new Date()) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay()); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

/* عشر بيئات: لكل منها خلفية ثلاثية الأبعاد وطاولة أو لوح تُرسم داخل اللعبة بلا صور خارجية */
export const ROOMS = [
  { id: 'royal', name: T('القاعة الملكية الذهبية', 'Royal Golden Hall'), a: '#2a1650', b: '#0b0620', light: '#ffe2b0', kind: 'hall', wall: '#3a2468', floor: '#1b1038' },
  { id: 'classic', name: T('غرفة اللعب الكلاسيكية', 'Classic Gaming Room'), a: '#4a2412', b: '#170a04', light: '#ffd095', kind: 'wood', wall: '#5a3418', floor: '#2a1508' },
  { id: 'emerald', name: T('صالة الزمرد الفاخرة', 'Emerald Luxury Lounge'), a: '#0f4030', b: '#03140e', light: '#fff0c8', kind: 'hall', wall: '#14503a', floor: '#08241a' },
  { id: 'marble', name: T('قاعة الرخام الحديثة', 'Modern Marble Hall'), a: '#4a5560', b: '#12171c', light: '#ffffff', kind: 'marble', wall: '#c9ced4', floor: '#2a3138' },
  { id: 'arena', name: T('ساحة البطولات الدولية', 'International Championship Arena'), a: '#4d0f22', b: '#160309', light: '#ffd9a0', kind: 'arena', wall: '#5a1228', floor: '#1c060c' },
  { id: 'neon', name: T('قاعة النيون المظلمة', 'Dark Neon Hall'), a: '#1a0b3a', b: '#04020c', light: '#b9a0ff', kind: 'neon', wall: '#1c0a40', floor: '#070312' },
  { id: 'vip', name: T('غرفة كبار الشخصيات', 'Private VIP Room'), a: '#12305a', b: '#040b18', light: '#cfe6ff', kind: 'hall', wall: '#183a6a', floor: '#081426' },
  { id: 'pakistani', name: T('الصالة الباكستانية التقليدية', 'Pakistani Traditional Hall'), a: '#3d1f0e', b: '#120703', light: '#ffcf90', kind: 'carpet', wall: '#4a2612', floor: '#5a1420', rug: ['#7a1620', '#e0b25a'], hang: 70 },
  { id: 'iranian', name: T('الصالة الإيرانية التراثية', 'Iranian Heritage Hall'), a: '#123a34', b: '#04120f', light: '#ffe6b8', kind: 'tile', wall: '#1f6f5a', floor: '#0e2a26' },
  { id: 'kurdish', name: T('الصالة الكردية التقليدية', 'Kurdish Traditional Hall'), a: '#3a1420', b: '#100509', light: '#ffd9a0', kind: 'carpet', wall: '#5a1a26', floor: '#6a1520', rug: ['#8a1422', '#e2a52e'], hang: 40 },
  { id: 'royalmarble', name: T('قاعة رويال ماربل', 'Royal Marble Hall'), a: '#14352a', b: '#0a1f18', light: '#ffe2b0', kind: 'hall', wall: '#1d4a38', floor: '#12291f' },
];
/* أنظمة الإضاءة الخمسة: لون الضوء الرئيسي وشدة الإضاءة المحيطة واللمسات الملونة والتعريض */
export const LIGHTINGS = [
  { id: 'warm', name: T('دافئة كلاسيكية', 'Classic Warm'), exposure: 1.02, dir: '#ffe9c8', dirI: 1.7, hemiSky: '#fff3df', hemiI: 0.55, accA: '#ffd9a0', accB: '#b9a0ff', accI: 1, env: 1 },
  { id: 'day', name: T('نهارية ساطعة', 'Bright Daylight'), exposure: 1.16, dir: '#ffffff', dirI: 2.2, hemiSky: '#eaf4ff', hemiI: 0.85, accA: '#ffffff', accB: '#cfe4ff', accI: 0.7, env: 1.25 },
  { id: 'night', name: T('ليلية هادئة', 'Calm Night'), exposure: 0.82, dir: '#bcd0ff', dirI: 0.95, hemiSky: '#8fa3cc', hemiI: 0.32, accA: '#ffd9a0', accB: '#88a0d8', accI: 0.55, env: 0.5 },
  { id: 'neon', name: T('نيون كهربائية', 'Electric Neon'), exposure: 1.05, dir: '#d9b8ff', dirI: 1.25, hemiSky: '#b9a0ff', hemiI: 0.4, accA: '#ff5ae0', accB: '#3ae0ff', accI: 1.5, env: 0.9 },
  { id: 'spot', name: T('أضواء البطولات', 'Tournament Spotlights'), exposure: 1.12, dir: '#ffe2ae', dirI: 2.4, hemiSky: '#fff3df', hemiI: 0.35, accA: '#ffd9a0', accB: '#ffb37a', accI: 1.2, env: 0.7 },
];
export const lightingById = (id) => LIGHTINGS.find((l) => l.id === id) || LIGHTINGS[0];
export const roomById = (id) => ROOMS.find((r) => r.id === id) || ROOMS[0];
export const hallOf = (region) => ROOMS.find((r) => r.id === region) || ROOMS[1];

/* بطولات الأنماط الإقليمية: لكل نمط بطولة خاصة به، منفصلة عن بطولات الكلاسيكي */
export const REGION_CUPS = [
  { id: 'cup_pakistani', region: 'pakistani', name: T('كأس الباكستان الملكي', 'Pakistani Royal Cup'), color: '#1f8a4c', fee: 2000, prize: { coins: 15000, gems: 5 }, ai: ['easy', 'medium', 'hard'], period: () => weekStart(), runs: 3 },
  { id: 'cup_iranian', region: 'iranian', name: T('كأس التراث الإيراني', 'Iranian Heritage Cup'), color: '#2ecf8a', fee: 2000, prize: { coins: 15000, gems: 5 }, ai: ['easy', 'medium', 'hard'], period: () => weekStart(), runs: 3 },
  { id: 'cup_kurdish', region: 'kurdish', name: T('كأس التراث الكردي', 'Kurdish Heritage Cup'), color: '#e0405a', fee: 2000, prize: { coins: 15000, gems: 5 }, ai: ['easy', 'medium', 'hard'], period: () => weekStart(), runs: 3 },
  { id: 'cup_royalmarble', region: 'royalmarble', name: T('كأس رويال ماربل الملكي', 'Royal Marble Crown Cup'), color: '#c026d3', fee: 2000, prize: { coins: 15000, gems: 5 }, ai: ['easy', 'medium', 'hard'], period: () => weekStart(), runs: 3 },
];
