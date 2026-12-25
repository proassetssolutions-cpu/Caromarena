// فحص أمني على الخادم الحقيقي الجارٍ (منفذ 18082، رمز مالك تجريبي، قاعدة /tmp/ucb-delivery.db)
// يشمل: حماية لوحة المالك، رموز اللاعبين وتخزينها مشفرة، منع الوصول لمنح الغير، رفض الحقن، الحظر، الصيانة
import WebSocket from 'ws';
import fs from 'node:fs';
import Database from 'better-sqlite3';

const BASE = 'http://127.0.0.1:18082', OWNER = 'delivery-owner-secret-2026';
const fails = [];
const ok = (cond, label) => { console.log((cond ? '✓ ' : '✗ ') + label); if (!cond) fails.push(label); };
const call = async (path, { method = 'GET', body, token, player } = {}) => {
  const r = await fetch(BASE + path, { method, headers: { 'content-type': 'application/json', ...(token ? { 'x-admin-token': token } : {}), ...(player ? { 'x-player-token': player } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, j: await r.json().catch(() => ({})) };
};
const wsOnce = (msg) => new Promise((resolve) => {
  const ws = new WebSocket('ws://127.0.0.1:18082/ws');
  const to = setTimeout(() => { ws.close(); resolve({ timeout: true }); }, 6000);
  ws.on('open', () => ws.send(JSON.stringify({ ...msg, rid: 1 })));
  ws.on('message', (b) => { const m = JSON.parse(b); if (m.t === 'res') { clearTimeout(to); ws.close(); resolve(m); } });
  ws.on('error', () => { clearTimeout(to); resolve({ error: 'ws_error' }); });
});

const tokA = fs.readFileSync('/tmp/delivery-token-A.txt', 'utf8').trim();
const tokB = fs.readFileSync('/tmp/delivery-token-B.txt', 'utf8').trim();
const doneA = JSON.parse(fs.readFileSync('/tmp/delivery-A-done.json', 'utf8'));
const doneB = JSON.parse(fs.readFileSync('/tmp/delivery-B-done.json', 'utf8'));

// ١) لوحة المالك محمية
ok((await call('/admin/api/status')).status === 401, 'حالة اللوحة بلا رمز: 401');
ok((await call('/admin/api/status', { token: 'wrong-guess' })).status === 401, 'حالة اللوحة برمز خاطئ: 401');
ok((await call('/admin/api/status', { token: OWNER })).status === 200, 'حالة اللوحة برمز المالك: 200');
ok((await call(`/admin/api/users/${doneA.id}/rating`, { method: 'POST', player: tokA, body: { game: 'carrom', set: 3000 } })).status === 401, 'اللاعب لا يستطيع تغيير تصنيفه بنفسه: 401');
ok((await call(`/admin/api/users/${doneA.id}/grant`, { method: 'POST', player: tokA, body: { type: 'wallet', coins: 999999 } })).status === 401, 'اللاعب لا يستطيع منح نفسه عملات: 401');
ok((await call(`/admin/api/users/${doneB.id}/ban`, { method: 'POST', player: tokA, body: { banned: true } })).status === 401, 'اللاعب لا يستطيع حظر غيره: 401');
const pub = await (await fetch(BASE + '/settings')).json();
ok(typeof pub.announcement === 'string', 'الإعدادات العامة (إعلان/صيانة) مقروءة للاعبين دون رمز');

// ٢) منح اللاعب: يرى منحته فقط
const own = await call(`/admin/api/grants?user=${doneA.id}&after=0`, { player: tokA });
ok(own.status === 200 && Array.isArray(own.j.grants), 'اللاعب يجلب منحته برمزه وحده');
ok((await call(`/admin/api/grants?user=${doneB.id}&after=0`, { player: tokA })).status === 401, 'اللاعب لا يجلب منح خصمه: 401');
ok((await call(`/admin/api/grants?user=${doneA.id}&after=0`)).status === 401, 'منح بلا أي رمز: 401');

// ٣) الرموز مخزنة مشفرة (hash) في القاعدة، ولا كلمة مرور نصية في أي مكان
const db = new Database('/tmp/ucb-delivery.db', { readonly: true });
const rowA = db.prepare('SELECT token_hash FROM users WHERE id=?').get(doneA.id);
ok(rowA.token_hash !== tokA && /^[0-9a-f]{64}$/.test(rowA.token_hash), 'رمز اللاعب مخزن كبصمة SHA-256 لا كنص صريح');
const ratingB = db.prepare("SELECT rating, games, wins FROM ratings WHERE user_id=? AND game='billiards'").get(doneB.id);
ok(ratingB && ratingB.games === 1 && ratingB.wins === 1, `تصنيف الفائز حُدّث على الخادم (لعبة ${ratingB?.games}، فوز ${ratingB?.wins}، نقاط ${ratingB?.rating})`);
const ratingA = db.prepare("SELECT rating, games, wins FROM ratings WHERE user_id=? AND game='billiards'").get(doneA.id);
ok(ratingA && ratingA.games === 1 && ratingA.wins === 0, 'تصنيف الخاسر حُدّث على الخادم');
db.close();

// ٤) محاولات دخول خاطئة وحقن
ok((await wsOnce({ t: 'login', token: 'totally-wrong-token' })).error === 'bad_token', 'دخول برمز خاطئ مرفوض');
ok((await wsOnce({ t: 'register', name: "x' OR '1'='1", avatar: 0 })).error === 'bad_name', 'اسم حقن SQL مرفوض بقواعد الاسم');
ok((await wsOnce({ t: 'register', name: 'A', avatar: 0 })).error === 'bad_name', 'اسم قصير جداً مرفوض');
const dup = await wsOnce({ t: 'register', name: doneA.name, avatar: 0 });
ok(dup.error === 'name_taken', 'الاسم المكرر مرفوض (لا انتحال حساب)');

// ٥) الحظر يمنع الدخول فعلاً، ورفعه يعيده
await call(`/admin/api/users/${doneB.id}/ban`, { method: 'POST', token: OWNER, body: { banned: true } });
ok((await wsOnce({ t: 'login', token: tokB })).error === 'bad_token', 'المحظور لا يستطيع الدخول برمزه الصحيح');
await call(`/admin/api/users/${doneB.id}/ban`, { method: 'POST', token: OWNER, body: { banned: false } });
const relogin = await wsOnce({ t: 'login', token: tokB });
ok(relogin.me && relogin.me.id === doneB.id, 'بعد رفع الحظر يعود الدخول برمزه (يرد الخادم بالملف لا بالرمز)');

// ٦) الصيانة تمنع بدء مباراة جديدة
await call('/admin/api/settings', { method: 'POST', token: OWNER, body: { maintenance: true } });
const wsM = new WebSocket('ws://127.0.0.1:18082/ws');
const maint = await new Promise((resolve) => {
  const to = setTimeout(() => resolve('timeout'), 6000);
  wsM.on('open', () => wsM.send(JSON.stringify({ t: 'login', token: tokA, rid: 1 })));
  wsM.on('message', (b) => {
    const m = JSON.parse(b);
    if (m.t === 'res' && m.rid === 1) wsM.send(JSON.stringify({ t: 'queue', game: 'carrom', rid: 2 }));
    if (m.t === 'res' && m.rid === 2) { clearTimeout(to); resolve(m.error || 'not_blocked'); }
  });
});
wsM.close();
ok(maint === 'maintenance', `أثناء الصيانة يُرفض بدء المباراة (${maint})`);
await call('/admin/api/settings', { method: 'POST', token: OWNER, body: { maintenance: false } });

console.log(fails.length ? `\nفشل ${fails.length}: ${fails.join(' | ')}` : '\nكل الفحوص الأمنية نجحت على الخادم الحقيقي');
process.exit(fails.length ? 1 : 0);
