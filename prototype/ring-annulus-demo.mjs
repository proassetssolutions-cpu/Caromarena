// برهان حسابي مستقل: فيزياء الحلقة الحقيقية (Annulus) مقابل القرص المصمت — لا يتصل باللعبة ولا يغيّر محركها.
// الحلقة: نصف قطر خارجي Ro وفتحة داخلية Ri. القرص يصطدم بمادة الشريط فقط:
//  - خارجه: عند d = Ro + r (حافة خارجية)
//  - داخل الفتحة تماماً (d < Ri - r): حر بلا أي تصادم
//  - عند حافة الفتحة من الداخل: تصادم مع الحافة الداخلية
// القيم هنا مثال حسابي مؤقت من نموذج العرض الحالي (Ro=5.72, Ri=4.02, r=2.2 سم عرضياً) — ليست أبعاداً نهائية معتمدة.
// كتلة الحلقة = 3.4 × كتلة القرص (نسبة النموذج الحالي)، معامل استرداد e=0.85، بلا احتكاك لعزل هندسة التصادم.

const Ro = 5.72, Ri = 4.02, rCoin = 2.2, Rm = (Ro + Ri) / 2;
const massRatio = 3.4, eRest = 0.85, DT = 1 / 600;
const invSum = 1 + 1 / massRatio; // 1/mCoin + 1/mRing بنسب الكتل (mCoin=1)

function run(name, ring0, ringV0, coin0, coinV0, seconds) {
  const ring = { x: ring0[0], y: ring0[1], vx: ringV0[0], vy: ringV0[1] };
  const coin = { x: coin0[0], y: coin0[1], vx: coinV0[0], vy: coinV0[1] };
  const events = [];
  let minGapI = Infinity; // أصغر مسافة بين سطح القرص والحافة الداخلية أثناء الحرية داخل الفتحة
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    ring.x += ring.vx * DT; ring.y += ring.vy * DT;
    coin.x += coin.vx * DT; coin.y += coin.vy * DT;
    let dx = coin.x - ring.x, dy = coin.y - ring.y;
    let d = Math.hypot(dx, dy) || 1e-9;
    const nx = dx / d, ny = dy / d;
    if (d < Ri - rCoin) { minGapI = Math.min(minGapI, (Ri - rCoin) - d); continue; } // داخل الفتحة تماماً: لا تصادم
    if (d > Ro + rCoin) continue; // خارج الحلقة تماماً: لا تصادم
    // القرص يلامس مادة الشريط: حدّ خارجي إن كان مركز القرص خارج منتصف الشريط، وحافة داخلية إن كان داخله
    const outer = d >= Rm;
    const target = outer ? Ro + rCoin : Ri - rCoin;
    coin.x = ring.x + nx * target; coin.y = ring.y + ny * target;
    const u = (coin.vx - ring.vx) * nx + (coin.vy - ring.vy) * ny; // سرعة نسبية شعاعية (من مركز الحلقة للقرص)
    const closing = outer ? -u : u; // سرعة اقتراب عبر الحد المعني
    if (closing <= 0) continue;
    // دفعة تبادلية (حفظ الزخم الشعاعي + استرداد): ناظم التماس خارجياً +n وداخلياً -n
    const j = (1 + eRest) * closing / invSum;
    const cx = outer ? nx : -nx, cy = outer ? ny : -ny;
    coin.vx += j * cx; coin.vy += j * cy;
    ring.vx -= (j / massRatio) * cx; ring.vy -= (j / massRatio) * cy;
    events.push({
      t: +((i + 1) * DT).toFixed(3), type: outer ? 'OUTER edge' : 'INNER edge',
      coinSpeed: +Math.hypot(coin.vx, coin.vy).toFixed(1), ringSpeed: +Math.hypot(ring.vx, ring.vy).toFixed(1),
    });
  }
  console.log(`\n=== ${name} ===`);
  console.log(`events(${events.length}): ${JSON.stringify(events.slice(0, 4))}`);
  console.log(`final: ring=(${ring.x.toFixed(1)},${ring.y.toFixed(1)}) v=${Math.hypot(ring.vx, ring.vy).toFixed(1)} | coin=(${coin.x.toFixed(1)},${coin.y.toFixed(1)}) v=${Math.hypot(coin.vx, coin.vy).toFixed(1)}`);
  if (minGapI !== Infinity) console.log(`min clearance inside hole before contact: ${minGapI.toFixed(2)} cm (provisional units)`);
  return events;
}

const A = run('A: OUTER edge - ring slides right into a stationary coin outside',
  [0, 0], [80, 0], [24, 0], [0, 0], 0.6);
const B = run('B: INNER edge - coin centred inside the hole, ring slides right and catches it from behind',
  [0, 0], [60, 0], [0, 0], [0, 0], 0.35);
const C = run('C: FREE INSIDE hole - coin coasting inside with the same velocity as the ring',
  [0, 0], [60, 0], [1, 0], [60, 0], 1.5);

console.log('\nCHECKS:');
console.log(`A first event is OUTER: ${A.length > 0 && A[0].type === 'OUTER edge'}`);
console.log(`B first event is INNER at ~0.030s (gap Ri-r=1.82cm at 60cm/s): ${B.length > 0 && B[0].type === 'INNER edge'} t=${B[0]?.t}`);
console.log(`C zero events while coasting inside hole: ${C.length === 0}`);
console.log('Note: in B the coin then rattles between inner rims (physical for an isolated ring); a hand pushing the ring would differ. Disc-model physics cannot reproduce B/C distinction.');
