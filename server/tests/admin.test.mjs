// اختبار لوحة تحكم المالك: الحماية، التصنيف، الحظر، المنح، الإعدادات
import { createServer } from '../app.js';
import { applyGrants, fresh } from '../../src/meta/save.js';
import fs from 'node:fs';

const dbFile = '/tmp/ucb-admin-test.db';
for (const f of [dbFile, dbFile + '-wal', dbFile + '-shm']) try { fs.unlinkSync(f); } catch {}
const errors = [];
const ok = (cond, label) => { console.log((cond ? '✓ ' : '✗ ') + label); if (!cond) errors.push(label); };
const H = (token) => ({ 'content-type': 'application/json', ...(token ? { 'x-admin-token': token } : {}) });
const call = async (base, path, { method = 'GET', body, token } = {}) => {
  const r = await fetch(base + path, { method, headers: H(token), body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, j: await r.json().catch(() => ({})) };
};

const s = await createServer({ port: 0, dbFile, adminToken: 'test-admin-secret' });
const base = `http://127.0.0.1:${s.port}`;
try {
  const { id, token } = s.db.register('Owner Test', 1);
  // بلا رمز: مرفوض
  ok((await call(base, '/admin/api/status')).status === 401, 'بلا رمز مالك: 401');
  ok((await call(base, '/admin/api/status', { token: 'wrong' })).status === 401, 'رمز خاطئ: 401');
  // برمز صحيح: الحالة واللاعبون
  const st = await call(base, '/admin/api/status', { token: 'test-admin-secret' });
  ok(st.status === 200 && st.j.users === 1, 'برمز المالك: حالة الخادم');
  const users = await call(base, '/admin/api/users?q=Owner', { token: 'test-admin-secret' });
  ok(users.j.users?.[0]?.name === 'Owner Test', 'البحث عن لاعب بالاسم');
  // التصنيف: تعيين ثم إضافة
  const r1 = await call(base, `/admin/api/users/${id}/rating`, { method: 'POST', token: 'test-admin-secret', body: { game: 'pakistani', set: 1500 } });
  ok(r1.j.rating === 1500, 'تعيين تصنيف الباكستاني 1500');
  const r2 = await call(base, `/admin/api/users/${id}/rating`, { method: 'POST', token: 'test-admin-secret', body: { game: 'pakistani', delta: 200 } });
  ok(r2.j.rating === 1700, 'إضافة 200 نقطة تصنيف');
  ok((await call(base, `/admin/api/users/${id}/rating`, { method: 'POST', token: 'test-admin-secret', body: { game: 'nope', delta: 1 } })).status === 400, 'لعبة غير معروفة: 400');
  // المنح: محفظة + فتح مستويات + قطعة + إعادة بطولة
  ok((await call(base, `/admin/api/users/${id}/grant`, { method: 'POST', token: 'test-admin-secret', body: { type: 'wallet', coins: 5000, gems: 40, xp: 300 } })).j.grant > 0, 'منحة محفظة');
  ok((await call(base, `/admin/api/users/${id}/grant`, { method: 'POST', token: 'test-admin-secret', body: { type: 'unlock', tab: 'both', n: 12 } })).j.grant > 0, 'منحة فتح مستويات');
  ok((await call(base, `/admin/api/users/${id}/grant`, { method: 'POST', token: 'test-admin-secret', body: { type: 'item', kind: 'striker', item: 'str7' } })).j.grant > 0, 'منحة قطعة مضرب');
  ok((await call(base, `/admin/api/users/${id}/grant`, { method: 'POST', token: 'test-admin-secret', body: { type: 'item', kind: 'striker', item: 'cue9' } })).status === 400, 'قطعة بمعرّف خاطئ: 400');
  ok((await call(base, `/admin/api/users/${id}/grant`, { method: 'POST', token: 'test-admin-secret', body: { type: 'cupReset', cup: 'weekly' } })).j.grant > 0, 'منحة إعادة بطولة');
  // اللاعب يجلب منحته برمزه وحده، ولا يجلب منح غيره
  const mine = await (async () => { const r = await fetch(`${base}/admin/api/grants?user=${id}&after=0`, { headers: { 'x-player-token': token } }); return { status: r.status, j: await r.json() }; })();
  ok(mine.status === 200 && mine.j.grants.length === 4, 'اللاعب يجلب منحته الأربع برمزه');
  const other = await (async () => { const r = await fetch(`${base}/admin/api/grants?user=${id + 99}&after=0`, { headers: { 'x-player-token': token } }); return r.status; })();
  ok(other === 401, 'لا يجلب منح غيره: 401');
  // تطبيق المنح على حفظ محلي: مرة واحدة فقط
  let save = { ...fresh(), coins: 1000, gems: 0, xp: 0, cups: { weekly: { runs: 3, round: 1 } } };
  save = applyGrants(save, mine.j.grants);
  ok(save.coins >= 6000 && save.gems >= 40 && save.xp >= 300, `المحفظة وصلت مع مكافأة الارتقاء (عملات ${save.coins})`);
  ok(save.career.carrom[11] === 1 && save.career.pool[0] === 1, 'فتح المستويات حتى 12');
  ok(save.owned.striker.includes('str7'), 'القطعة أُضيفت للملكية');
  ok(!save.cups.weekly, 'البطولة أُعيد تعيينها');
  const again = applyGrants(save, mine.j.grants);
  ok(again.coins === save.coins, 'لا تتكرر المنحة عند إعادة التطبيق');
  // الإعدادات العامة والصيانة
  await call(base, '/admin/api/settings', { method: 'POST', token: 'test-admin-secret', body: { announcement: 'بطولة الجمعة!', maintenance: true } });
  const pub = await (await fetch(base + '/settings')).json();
  ok(pub.announcement === 'بطولة الجمعة!' && pub.maintenance === true, 'إعدادات عامة تصل اللاعبين');
  await call(base, '/admin/api/settings', { method: 'POST', token: 'test-admin-secret', body: { maintenance: false } });
  // الحظر: لا يدخل، ويُفصل
  await call(base, `/admin/api/users/${id}/ban`, { method: 'POST', token: 'test-admin-secret', body: { banned: true } });
  ok(s.db.banned(id) && !s.db.login(token), 'المحظور لا يستطيع تسجيل الدخول');
  await call(base, `/admin/api/users/${id}/ban`, { method: 'POST', token: 'test-admin-secret', body: { banned: false } });
  ok(s.db.login(token) === id, 'رفع الحظر يعيد الدخول');
  // صفحة اللوحة تُقدَّم
  const page = await fetch(base + '/admin');
  ok(page.status === 200 && (await page.text()).includes('لوحة تحكم المالك'), 'صفحة /admin تُقدَّم من الخادم');
} finally {
  await s.close();
}
// بلا رمز مضبوط: اللوحة معطلة
const s2 = await createServer({ port: 0, dbFile: '/tmp/ucb-admin-test2.db' });
try {
  const r = await fetch(`http://127.0.0.1:${s2.port}/admin/api/status`);
  ok(r.status === 503, 'بلا UCB_ADMIN_TOKEN: اللوحة معطلة 503');
} finally { await s2.close(); }

console.log(errors.length ? `\nفشل ${errors.length}: ${errors.join('، ')}` : '\nكل اختبارات لوحة المالك نجحت');
process.exit(errors.length ? 1 : 0);
