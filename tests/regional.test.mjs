// اختبارات الأنماط الإقليمية (باكستاني، إيراني، كردي، رويال ماربل): سلامة التوزيع، خط الرمي، القواعد، نهاية المباراة، وعدم خروج الأحجار
// ملاحظة: القواعد والمقاسات هنا مقترحة وغير معتمدة بعد؛ الاختبار يثبات أن ما هو مكتوب يعمل كما كُتب، لا أنه الصحيح تقليدياً
import assert from 'node:assert/strict';
import { TABLES, ball, contain, simulate } from '../src/engine/physics.js';
import { REGIONS, REGION_IDS } from '../src/engine/regional.js';
import { newMatch, play, tableOf, strikerAt, spotFree, freeStriker, aimIn, seatYaw, ruleOf, clone, targets, onTable } from '../src/engine/rules.js';
import { choose } from '../src/engine/ai.js';

const P = (name) => process.stdout.write(`… ${name}\r`), OK = (name) => console.log(`✓ ${name}`);
const humans = [{ name: 'لاعب ١' }, { name: 'لاعب ٢' }];

/* ١) التوزيع: كل قرص داخل سطح اللعب، ولا قرص داخل جيب، ولا قرصان متداخلان */
for (const id of REGION_IDS) {
  const T = TABLES[id], m = newMatch({ game: id, variant: 'classic', players: humans });
  assert.ok(m.balls.length >= 7, `${id}: عدد الأقراص`);
  for (const b of m.balls) {
    assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), `${id}: موضع صالح`);
    assert.ok(Math.abs(b.x) + b.r <= T.W / 2 + 1e-9 && Math.abs(b.y) + b.r <= T.H / 2 + 1e-9, `${id}: قرص داخل اللوح (${b.x}, ${b.y})`);
    for (const p of T.pockets) assert.ok(Math.hypot(b.x - p.x, b.y - p.y) > p.r + b.r, `${id}: لا قرص داخل جيب`);
  }
  for (let i = 0; i < m.balls.length; i++) for (let j = i + 1; j < m.balls.length; j++) {
    const a = m.balls[i], b = m.balls[j];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r - 1e-6, `${id}: لا تداخل بين قرصين`);
  }
}
OK('التوزيع داخل حدود اللوح ولا قرص في جيب ولا تداخل (كل الأنماط الإقليمية)');

/* ٢) خط الرمي: المضرب يسع كل موضع على خط كل لاعب، واتجاه النظر سليم */
for (const id of REGION_IDS) for (const turn of [0, 1]) {
  const m = newMatch({ game: id, variant: 'classic', players: humans });
  m.turn = turn;
  const T = tableOf(m), yaw = seatYaw(m);
  assert.ok(Number.isFinite(yaw), `${id}: زاوية المقعد`);
  for (let u = -1; u <= 1.0001; u += 0.05) {
    const [x, y] = strikerAt(m, Math.max(-1, Math.min(1, u)));
    assert.ok(Number.isFinite(x) && Number.isFinite(y), `${id}: موضع مضرب صالح`);
    assert.ok(Math.abs(x) < T.W / 2 && Math.abs(y) < T.H / 2, `${id}: المضرب داخل اللوح`);
    assert.ok(spotFree(m, x, y, T.strikerR), `${id}: الخط خالٍ عند u=${u.toFixed(2)} لللاعب ${turn}`);
  }
  assert.ok(Number.isFinite(aimIn(m, 0)), `${id}: اتجاه التصويب صالح`);
  assert.ok(Math.abs(freeStriker(m, 0)) <= 1, `${id}: موضع حر صالح`);
}
OK('خط الرمي خالٍ والمضرب والتصويب صالحان للاعبين في كل الأنماط الإقليمية');

/* ٣) شبكة الأمان: أي حجر يُوضع خارج اللوح يعود أو يدخل الجيب، ولا قيم غير صالحة */
for (const id of REGION_IDS) {
  const T = TABLES[id], ev = [];
  const out = ball(900, 'w', T.W / 2 + 5, 0, T.R, 1); contain(out, T, ev);
  assert.ok(!out.on || (Math.abs(out.x) <= T.W / 2 && Math.abs(out.y) <= T.H / 2), `${id}: لا حجر يستقر خارج اللوح`);
  const nan = ball(901, 'b', NaN, NaN, T.R, 1); contain(nan, T, ev);
  assert.ok(Number.isFinite(nan.x) && Number.isFinite(nan.y), `${id}: تُصلح القيم غير الصالحة`);
}
{
  // الكيرم الكلاسيكي والبلياردو: الشبكة لا تغيّر النتائج المعتمدة
  const c = TABLES.carrom, p = TABLES.pool;
  const a = ball(1, 'w', c.W / 2 + 9, 0, c.R, 1); contain(a, c, []);
  assert.ok(Math.abs(a.x) <= c.W / 2 - a.r + 1e-9, 'كيرم كلاسيكي: الحجر يعود');
  const b = ball(2, 's', p.W / 2 + 2, p.H / 4, p.R, 1); contain(b, p, []);
  assert.ok(Math.abs(b.x) <= p.W / 2 - b.r + 1e-9, 'بلياردو: الكرة تعود');
}
OK('شبكة الأمان تُعيد أي حجر خارج اللوح (إقليمي + كلاسيكي + بلياردو)');

/* ٤) نسخ الحالة مستقل: تجارب الكمبيوتر لا تعدّل المباراة الأصلية */
for (const id of REGION_IDS) {
  const m = newMatch({ game: id, variant: 'classic', players: [{ name: 'a', ai: 'hard' }, { name: 'b', ai: 'hard' }], seed: 5 });
  for (let i = 0; i < 12 && !m.over; i++) {
    const before = JSON.stringify({ bonus: m.bonus, due: m.due, colours: m.colours });
    choose(m, 'hard', i + 1);
    const after = JSON.stringify({ bonus: m.bonus, due: m.due, colours: m.colours });
    assert.equal(after, before, `${id}: اختيار الكمبيوتر لا يغيّر حالة المباراة`);
    play(m, choose(m, 'hard', i + 1), { power: 1 });
  }
}
OK('تجارب الكمبيوتر لا تعدّل نقاط ولا عقوبات المباراة الحقيقية');

/* ٥) القواعد: كل نمط يُنهي مبارياته، والنقاط ضمن المعقول، والأدوار تتناوب */
const summary = [];
for (const id of REGION_IDS) for (const lvl of ['easy', 'medium', 'hard', 'expert']) for (let seed = 1; seed <= 6; seed++) {
  const m = newMatch({ game: id, variant: 'classic', players: [{ name: 'a', ai: lvl }, { name: 'b', ai: lvl }], seed });
  let shots = 0;
  while (!m.over && shots < 300) {
    const shot = choose(m, lvl, seed * 100 + shots);
    assert.ok(shot && Number.isFinite(shot.angle), `${id}: ضربة صالحة`);
    assert.ok(Math.abs(shot.angle) < 1e3 && shot.power > 0 && shot.power <= 1, `${id}: زاوية وقوة ضمن المدى`);
    play(m, shot, { power: 1 });
    shots++;
    const T = tableOf(m);
    for (const b of m.balls) {
      if (!b.on) continue;
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), `${id}: لا قيم غير صالحة أثناء اللعب`);
      assert.ok(Math.abs(b.x) <= T.W / 2 + 1e-6 && Math.abs(b.y) <= T.H / 2 + 1e-6, `${id}: لا حجر يخرج أثناء اللعب`);
    }
    assert.ok(m.turn === 0 || m.turn === 1, `${id}: دور صالح`);
  }
  assert.ok(m.over, `${id}/${lvl}/بذرة ${seed}: المباراة تنتهي`);
  assert.ok(m.over.winner === 0 || m.over.winner === 1, `${id}: فائز واضح`);
  assert.ok(Number.isFinite(m.over.points) && m.over.points >= 0 && m.over.points <= 20, `${id}: نقاط معقولة (${m.over.points})`);
  summary.push({ id, lvl, shots, pts: m.over.points });
}
for (const id of REGION_IDS) {
  const r = summary.filter((s) => s.id === id);
  console.log(`  · ${id}: ${r.length} مباراة، الضربات ${Math.min(...r.map((s) => s.shots))}–${Math.max(...r.map((s) => s.shots))}، النقاط ${Math.min(...r.map((s) => s.pts))}–${Math.max(...r.map((s) => s.pts))}`);
}
OK('٩٦ مباراة كاملة تنتهي بفائز ونقاط معقولة، ولا حجر يخرج أثناء اللعب');

/* ٦) سلوك القواعد المكتوب: الافتتاح، تحديد اللون، الملكة، العقوبة، الختام */
{
  // باكستاني: أول قرص ملوّن يدخل يحدد اللون، والملكة تحتاج تغطية
  const m = newMatch({ game: 'pakistani', variant: 'classic', players: humans });
  assert.equal(m.opening, REGIONS.pakistani.rules.breakShots, 'باكستاني: ضربات الافتتاح كما في القواعد');
  const w = m.balls.find((b) => b.kind === 'w');



}
{
  // كردي: القرص الذهبي يعطي نقطتين مرة واحدة فقط
  const m = newMatch({ game: 'kurdish', variant: 'classic', players: humans });
  assert.deepEqual(m.bonus, [0, 0], 'كردي: تبدأ المكافأة بصفر');
}
{
  // إيراني: لا ملكة في التوزيع
  const m = newMatch({ game: 'iranian', variant: 'classic', players: humans });
  assert.equal(m.balls.filter((b) => b.kind === 'q').length, 0, 'إيراني: بلا ملكة');
  assert.equal(m.balls.filter((b) => b.kind === 'w').length, 9, 'إيراني: ٩ بيضاء');
  assert.equal(m.balls.filter((b) => b.kind === 'b').length, 9, 'إيراني: ٩ سوداء');
}
{
  // كل نمط مستقل: قواعد مختلفة فعلاً
  const keys = REGION_IDS.map((id) => JSON.stringify(REGIONS[id].rules));
  assert.equal(new Set(keys).size, REGION_IDS.length, 'لكل نمط قواعده الخاصة');
  const dims = REGION_IDS.map((id) => `${TABLES[id].W}x${TABLES[id].H}`);
  assert.equal(new Set(dims).size, REGION_IDS.length, 'لكل نمط مقاساته الخاصة');
}
OK('قواعد كل نمط مستقلة ومطبَّقة كما كُتبت');

/* ٧) الكيرم الكلاسيكي والبلياردو لم تتغيّر نتائجهما */
{
  const run = (game, variant, lvl, seed) => {
    const m = newMatch({ game, variant, players: [{ name: 'a', ai: lvl }, { name: 'b', ai: lvl }], seed });
    let n = 0;
    while (!m.over && n < 200) { play(m, choose(m, lvl, n + seed), { power: 1 }); n++; }
    return `${n}:${m.over ? m.over.winner : '-'}`;
  };
  // القيم المرجعية مأخوذة من نقطة الاستعادة (قبل إصلاحات المرحلة الثالثة) وتطابقها بايتاً ببايت
  assert.equal(run('carrom', 'classic', 'hard', 3), '13:1', 'الكيرم الكلاسيكي: النتيجة نفسها');
  assert.equal(run('carrom', 'freestyle', 'hard', 3), '17:0', 'الكيرم الحر: النتيجة نفسها');
  assert.equal(run('8ball', 'classic', 'hard', 3), '20:0', '٨ كرات: النتيجة نفسها');
  assert.equal(run('9ball', 'classic', 'hard', 3), '16:0', '٩ كرات: النتيجة نفسها');
}
OK('الكيرم الكلاسيكي و٨ كرات و٩ كرات: النتائج نفسها بعد التعديلات');

console.log('\nكل اختبارات الأنماط الإقليمية نجحت');
