// عميل لعب مستقل لاختبار التسليم: يلعب مباراة مصنفة حقيقية عبر WebSocket ضد عميل آخر.
// الاستخدام: node delivery-player.mjs <A|B> <suffix>
// - A يجرّب ضربة بقوة غير قانونية (5) فيجب رفضها، ويجرّب رقم ضربة قديماً (stale) فيجب رفضه، ثم يلعب بانتظام وينسحب بعد ضربتين
// - B يجرّب الضرب خارج دوره فيجب رفضه (not_your_turn)، ثم يلعب بانتظام حتى النهاية
import WebSocket from 'ws';
import fs from 'node:fs';

const [side, suffix] = process.argv.slice(2);
const NAME = side === 'A' ? `DeliveryA${suffix}` : `DeliveryB${suffix}`;
const BASE = 'ws://127.0.0.1:18082/ws';
const log = (...a) => console.log(`[${side}]`, ...a);
let rid = 0, ws, me = null, token = '', match = null, state = null, n = 0, seat = -1;
let myShots = 0, peerShots = 0, triedBadPower = false, triedStale = false, triedOutOfTurn = false, actedN = -1, ended = false;

const send = (t, data = {}) => ws.send(JSON.stringify({ ...data, t, rid: ++rid }));
const aim = () => {
  const cue = state.balls[0];
  let pool = state.balls.filter((b) => b.on && b.kind !== 'cue');
  if (state.groups) {
    const g = state.groups[seat];
    const mine = pool.filter((b) => b.kind === g);
    pool = mine.length ? mine : pool.filter((b) => b.kind === 'eight');
  }
  pool.sort((a, b) => Math.hypot(a.x - cue.x, a.y - cue.y) - Math.hypot(b.x - cue.x, b.y - cue.y));
  const t = pool[0] || { x: 0, y: 0 };
  return Math.atan2(t.y - cue.y, t.x - cue.x);
};
const validShot = () => ({ angle: aim(), power: 0.55 + Math.random() * 0.2, spinX: 0, spinY: 0 });

function maybeAct() {
  if (!state || ended || state.over || actedN === n) return;
  if (state.turn === seat) {
    actedN = n;
    setTimeout(() => {
      if (ended) return;
      if (side === 'A' && !triedBadPower) {
        triedBadPower = true;
        log('محاولة غش: ضربة بقوة 5 (خارج النطاق القانوني 0.04..1)');
        send('shot', { match: match.id, n, shot: { angle: 0, power: 5, spinX: 0, spinY: 0 } });
        setTimeout(() => { if (!ended) { log('الآن ضربة قانونية'); send('shot', { match: match.id, n, shot: validShot() }); } }, 600);
        return;
      }
      if (side === 'A' && !triedStale && myShots >= 1) {
        triedStale = true;
        log(`محاولة غش: إعادة إرسال ضربة برقم قديم ${n - 1} بينما الحالي ${n}`);
        send('shot', { match: match.id, n: n - 1, shot: validShot() });
        setTimeout(() => { if (!ended) send('shot', { match: match.id, n, shot: validShot() }); }, 600);
        return;
      }
      if (side === 'A' && myShots >= 2 && peerShots >= 1) {
        log('انسحاب A لإنهاء المباراة والتحقق من النتيجة والتصنيف');
        send('resign');
        return;
      }
      send('shot', { match: match.id, n, shot: validShot() });
    }, 700);
  } else if (side === 'B' && !triedOutOfTurn) {
    triedOutOfTurn = true;
    setTimeout(() => { if (!ended) { log('محاولة غش: الضرب خارج الدور'); send('shot', { match: match.id, n, shot: validShot() }); } }, 500);
  }
}

ws = new WebSocket(BASE);
const die = (why) => { console.error(`[${side}] FAIL: ${why}`); process.exit(1); };
setTimeout(() => die('انتهت المهلة دون نهاية للمباراة'), 180000);

ws.on('open', () => send('register', { name: NAME, avatar: side === 'A' ? 1 : 2 }));
ws.on('message', (buf) => {
  const m = JSON.parse(buf);
  if (m.t === 'res') {
    if (m.error) { log('رفض الخادم:', m.error); return; }
    if (m.token) {
      token = m.token; me = m.me;
      fs.writeFileSync(`/tmp/delivery-token-${side}.txt`, token);
      log('سُجّل:', me.name, 'رقم', me.id);
      send('queue', { game: '8ball' });
      return;
    }
    return;
  }
  if (m.t === 'match') {
    match = m; state = m.state; seat = m.seat; n = m.n;
    log(`بدأت مباراة مصنفة #${m.id} مقعدي=${seat} دور=${state.turn} لاعبان: ${m.players.map((p) => p.name).join(' ضد ')}`);
    maybeAct();
  } else if (m.t === 'shot') {
    state = m.state; n = m.n;
    if (m.by === seat) myShots++; else peerShots++;
    log(`ضربة من ${m.by === seat ? 'أنا' : 'الخصم'} (${m.by === seat ? myShots : peerShots} لضاربها) — كرات على الطاولة: ${state.balls.filter((b) => b.on).length}`);
    maybeAct();
  } else if (m.t === 'turn') {
    state = m.state; n = m.n; maybeAct();
  } else if (m.t === 'end') {
    ended = true;
    log(`انتهت: الفائز مقعد ${m.winner} السبب ${m.reason} تصنيفي ${m.rating} (±${m.delta} مصنفة=${m.rated})`);
    fs.writeFileSync(`/tmp/delivery-${side}-done.json`, JSON.stringify({ name: NAME, id: me?.id, winner: m.winner, reason: m.reason, delta: m.delta, rating: m.rating, myShots, peerShots }, null, 1));
    setTimeout(() => process.exit(m.winner != null ? 0 : 1), 300);
  }
});
ws.on('error', (e) => log('خطأ اتصال:', e.message));
