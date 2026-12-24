// اختبارات الاتصال ومكافحة الغش والحسابات على خادم حقيقي
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createServer } from '../app.js';
import { client } from './client.mjs';
import { choose } from '../../src/engine/ai.js';

const dbFile = `/tmp/ucb-test-${process.pid}.db`;
const opts = { port: 0, dbFile, turnMs: 60000, graceMs: 600, registerPerHour: 100 };
let server = await createServer(opts), port = server.port;
const ok = (name) => console.log('✓', name);
const sleep = (t) => new Promise((r) => setTimeout(r, t));
const user = async (name) => { const c = client(port); const r = await c.req('register', { name }); assert.ok(r.token, r.error); c.token = r.token; c.id = r.me.id; return c; };
const login = async (token) => { const c = client(port); const r = await c.req('login', { token }); assert.ok(r.me, r.error); c.token = token; c.id = r.me.id; return c; };
const noShotOk = async (c, data, code) => assert.equal((await c.req('shot', data)).error, code);

/* ---- الحسابات ---- */
const a = await user('صادق'), b = await user('Sara');
assert.equal((await client(port).req('register', { name: 'sara' })).error, 'name_taken');
assert.equal((await client(port).req('register', { name: '<b>x</b>' })).error, 'bad_name');
assert.equal((await client(port).req('login', { token: 'forged' })).error, 'bad_token');
assert.equal((await client(port).req('queue', { game: 'carrom' })).error, 'login_first');
assert.ok(!JSON.stringify(server.db.raw.prepare('SELECT * FROM users').all()).includes(a.token));
ok('اسم فريد، ورمز الدخول لا يُخزّن نصاً، ولا شيء قبل تسجيل الدخول');

/* ---- المطابقة ومكافحة الغش ---- */
await a.req('queue', { game: '8ball' }); await b.req('queue', { game: '8ball' });
const [ma, mb] = [await a.next('match'), await b.next('match')];
assert.equal(ma.id, mb.id); assert.equal(ma.rated, true); assert.notEqual(ma.seat, mb.seat);
const P = []; P[ma.seat] = a; P[mb.seat] = b;
const shooter = P[ma.state.turn], idle = P[1 - ma.state.turn];
const good = { angle: 0, power: 0.9 };
await noShotOk(idle, { match: ma.id, n: 0, shot: good }, 'not_your_turn');
for (const bad of [{ angle: 0, power: 5 }, { angle: 0, power: -1 }, { angle: 'x', power: 1 }, { angle: 0, power: 1, spinX: 9 }, { angle: null, power: 1 }, null]) await noShotOk(shooter, { match: ma.id, n: 0, shot: bad }, 'bad_shot');
await noShotOk(shooter, { match: ma.id, n: 0, shot: { ...good, cue: [100, 0] } }, 'no_ball_in_hand');
await noShotOk(shooter, { match: ma.id, n: 7, shot: good }, 'stale');
const stranger = await user('Stranger');
await noShotOk(stranger, { match: ma.id, n: 0, shot: good }, 'not_your_match');
assert.equal((await shooter.req('win', { winner: ma.state.turn })).error, 'unknown');
assert.equal((await shooter.req('chat', { msg: 'http://spam' })).error, 'bad_message');
ok('رفض: خارج الدور، قوة أو دوران خارج الحدود، نقل البيضاء دون حق، ضربة مكررة، متطفل، إعلان فوز، نص حر');

const r = await shooter.req('shot', { match: ma.id, n: 0, shot: { ...good, state: { over: { winner: 0 } } } });
assert.equal(r.n, 1);
const [sa, sb] = [await a.next('shot'), await b.next('shot')];
assert.deepEqual(sa.state, sb.state); assert.equal(sa.state.over, null);
await noShotOk(shooter, { match: ma.id, n: 0, shot: good }, sa.state.turn === sa.by ? 'stale' : 'not_your_turn');
ok('الخادم يحسب الضربة ويرسل الحالة نفسها للطرفين ويتجاهل أي نتيجة من العميل');

/* ---- انقطاع وعودة، ثم إعادة تشغيل الخادم ---- */
await a.close();
assert.equal((await b.next('peer')).away, true);
const a2 = await login(a.token);
let back = await a2.next('match');
assert.equal(back.id, ma.id); assert.equal(back.n, 1); assert.deepEqual(back.state, sa.state);
ok('العودة بعد الانقطاع تستعيد المباراة كما هي');

await server.close();
server = await createServer(opts); port = server.port;
const a3 = await login(a.token), b3 = await login(b.token);
back = await a3.next('match'); await b3.next('match');
assert.equal(back.n, 1); assert.deepEqual(back.state, sa.state);
ok('إعادة تشغيل الخادم لا تضيّع المباراة');

/* ---- مباراة كاملة حتى النهاية ---- */
async function playOut(P, match, max = 250) {
  let { state, n, id } = match;
  for (let i = 0; i < max && !state.over; i++) {
    const c = P[state.turn];
    const shot = choose(structuredClone(state), 'hard', i + 3).ideal;
    let res = await c.req('shot', { match: id, n, shot });
    if (res.error === 'bad_cue_spot') res = await c.req('shot', { match: id, n, shot: { ...shot, cue: undefined } });
    assert.ok(!res.error, res.error);
    const ev = await P[0].next('shot', 20000); await P[1].next('shot', 20000);
    state = ev.state; n = ev.n;
    await sleep(60); // تحت حد الرسائل
  }
  assert.ok(state.over, 'لم تنته المباراة');
  return state;
}
const Q = []; Q[ma.seat] = a3; Q[mb.seat] = b3;
const done = await playOut(Q, back);
const [ea, eb] = [await a3.next('end'), await b3.next('end')];
assert.equal(ea.winner, done.over.winner); assert.equal(ea.delta + eb.delta, 0); assert.notEqual(ea.delta, 0);
const row = () => server.db.raw.prepare('SELECT * FROM matches WHERE id=?').get(ma.id);
assert.equal(row().status, 'done');
assert.equal(server.db.finish({ id: ma.id, rated: true, seats: [a.id, b.id], game: '8ball' }, 0, 'again'), null);
assert.equal(server.db.rating(a.id, 'billiards').games, 1);
assert.equal(server.db.rating(a.id, 'carrom').games, 0);
ok(`مباراة كاملة (${row().n} ضربة): تصنيف البلياردو تغيّر مرة واحدة، والكيرم مستقل`);

/* ---- إعادة المباراة: ودية ---- */
await a3.req('rematch', { match: ma.id }); await b3.next('rematch'); await b3.req('rematch', { match: ma.id });
const re = await a3.next('match'); await b3.next('match');
assert.equal(re.rated, false);
await a3.req('resign'); const er = await a3.next('end'); await b3.next('end');
assert.equal(er.delta, 0);
ok('إعادة المباراة ودية لا تغيّر التصنيف، والانسحاب يعمل');

/* ---- الأصدقاء والدعوة والغرف والكيرم ---- */
assert.ok((await a3.req('friend.add', { name: 'SARA' })).list.length);
assert.equal((await a3.req('invite', { id: b.id, game: 'carrom' })).error, 'not_friends');
await b3.req('friend.accept', { id: a.id });
await a3.req('invite', { id: b.id, game: 'carrom' });
const inv = await b3.next('invite');
const s2 = await login(stranger.token);
assert.equal((await s2.req('room.join', { code: inv.code })).error, 'no_room');
await b3.req('room.join', { code: inv.code });
const cm = await a3.next('match'); await b3.next('match');
assert.equal(cm.game, 'carrom'); assert.equal(cm.rated, false);
const C = []; C[cm.seat] = a3; C[1 - cm.seat] = b3;
await noShotOk(C[cm.state.turn], { match: cm.id, n: 0, shot: { angle: -1.57, power: 0.8, t: 3 } }, 'bad_shot');
await C[0].req('chat', { msg: 1 }); assert.equal((await C[1].next('chat')).msg, 1);
const cdone = await playOut(C, cm);
await a3.next('end'); await b3.next('end');
ok(`صداقة ودعوة وغرفة خاصة وكيرم كامل (الفائز المقعد ${cdone.over.winner})`);

/* ---- مهلة الانقطاع ---- */
const c = await user('Omar'), d = await user('Huda');
const code = (await c.req('room.create', { game: '9ball' })).code;
await d.req('room.join', { code });
const nm = await c.next('match'); await d.next('match');
const N = []; N[nm.seat] = c; N[1 - nm.seat] = d;
await N[0].req('shot', { match: nm.id, n: 0, shot: { angle: 0, power: 0.7 } });
await d.close();
const gone = await c.next('end', 4000);
assert.equal(gone.reason, 'disconnect'); assert.equal(gone.winner, nm.seat);
ok('من ينقطع ولا يعود خلال المهلة يخسر');

/* ---- الحظر والإبلاغ وحذف الحساب ---- */
await a3.req('block', { id: b.id });
assert.equal((await b3.req('friend.add', { name: 'صادق' })).error, 'no_user');
await a3.req('queue', { game: 'carrom' }); await b3.req('queue', { game: 'carrom' });
await assert.rejects(a3.next('match', 1500));
await a3.req('leave'); await b3.req('leave');
await a3.req('report', { id: b.id, reason: 'abuse', match: ma.id });
assert.equal(server.db.raw.prepare('SELECT COUNT(*) c FROM reports').get().c, 1);
const board = (await a3.req('leaderboard', { game: 'billiards' })).list;
assert.equal(board.length, 2);
await b3.req('delete');
assert.equal((await client(port).req('login', { token: b.token })).error, 'bad_token');
assert.equal(server.db.raw.prepare('SELECT COUNT(*) c FROM ratings WHERE user_id=?').get(b.id).c, 0);
ok('المحظور لا يُطابَق ولا يضيفك، والبلاغ يُسجَّل، وحذف الحساب يمحو بياناته');

/* ---- مهلة الدور ---- */
await server.close();
server = await createServer({ ...opts, turnMs: 300 }); port = server.port;
const e = await user('Lina'), f = await user('Ziad');
await e.req('queue', { game: 'carrom' }); await f.req('queue', { game: 'carrom' });
await e.next('match');
assert.equal((await e.next('turn')).n, 1);
const te = await e.next('end', 8000);
assert.equal(te.reason, 'timeout'); assert.equal(te.winner, null); assert.equal(te.delta, 0);
ok('انتهاء الوقت يمرر الدور، وثلاث مرات تنهي المباراة (دون ضربات: ملغاة)');

/* ---- حد الحسابات ---- */
await server.close();
server = await createServer({ ...opts, registerPerHour: 2 }); port = server.port;
await user('One1'); await user('Two2');
assert.equal((await client(port).req('register', { name: 'Three3' })).error, 'too_many_accounts');
ok('حد لإنشاء الحسابات من العنوان نفسه');

await server.close();
for (const x of ['', '-wal', '-shm']) fs.rmSync(dbFile + x, { force: true });
console.log('كل اختبارات الأونلاين نجحت');
process.exit(0);
