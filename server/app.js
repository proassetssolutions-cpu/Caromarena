// خادم اللعب: هو صاحب القرار في الضربات والنتائج والتصنيف
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto';
let ADMIN_HTML = '';
try { ADMIN_HTML = fs.readFileSync(new URL('./admin.html', import.meta.url), 'utf8'); } catch { ADMIN_HTML = '<h1>admin.html missing</h1>'; }
import { WebSocketServer } from 'ws';
import { openDb, START_RATING } from './db.js';
import { checkShot } from './validate.js';
import { newMatch, play, clone, freeStriker, isCarrom } from '../src/engine/rules.js';
import { REGION_IDS } from '../src/engine/regional.js';

const GAMES = ['carrom', '8ball', '9ball', ...REGION_IDS];
// تصنيف مستقل لكل لعبة: الكلاسيكي، كل نمط إقليمي، والبلياردو
const ratingKey = (game) => (game === '8ball' || game === '9ball' ? 'billiards' : game);
export const RATING_KEYS = ['carrom', 'billiards', ...REGION_IDS];
const NAME = /^[\p{L}\p{N}_][\p{L}\p{N}_ ]{1,14}[\p{L}\p{N}_]$/u;
export const PRESETS = 6;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff' };
class Fail extends Error {}
const fail = (code) => { throw new Fail(code); };

export function createServer({ port = 8080, host = '0.0.0.0', dbFile = 'ucb.db', staticDir = null, turnMs = 45000, graceMs = 60000, registerPerHour = 20, adminToken = process.env.UCB_ADMIN_TOKEN || null } = {}) {
  const db = openDb(dbFile);
  const online = new Map(); // uid -> socket
  const matches = new Map(); // id -> match
  const playing = new Map(); // uid -> match id
  const queue = new Map(); // uid -> {game, since}
  const rooms = new Map(); // code -> {host, game, only}
  const rematch = new Map(); // match id -> {seats, game, votes, at}
  const registrations = new Map(); // ip -> [times]

  const send = (uid, t, data) => { const ws = online.get(uid); if (ws?.readyState === 1) ws.send(JSON.stringify({ t, ...data })); };
  const card = (id, game) => { const u = db.user(id); return u ? { id, name: u.name, avatar: u.avatar, rating: db.rating(id, ratingKey(game)).rating } : { id: null, name: '—', avatar: 0, rating: START_RATING }; };

  const view = (match, uid) => ({
    id: match.id, game: match.game, rated: match.rated, n: match.n, state: match.state, seat: match.seats.indexOf(uid),
    players: match.seats.map((id) => card(id, match.game)), left: Math.max(0, match.deadline - Date.now()), turnMs,
    away: match.seats.map((id) => !online.has(id)),
  });
  const both = (match, t, data) => match.seats.forEach((id) => send(id, t, data));

  function arm(match) {
    clearTimeout(match.timer);
    match.deadline = Date.now() + turnMs;
    match.timer = setTimeout(() => timeout(match), turnMs);
  }
  function startMatch(a, b, game, rated) {
    // الخادم وحده يختار البذرة ومن يبدأ
    const seats = randomInt(2) ? [a, b] : [b, a];
    if (rated && db.ratedBetween(a, b, Date.now() - 864e5) >= 3) rated = false; // حد للتلاعب بالتصنيف بين نفس اللاعبين
    const seed = randomInt(1, 2 ** 31 - 1), id = randomBytes(9).toString('base64url');
    const state = newMatch({ game, variant: 'classic', players: seats.map((u) => ({ name: db.user(u).name })), seed });
    const match = { id, game, seats, rated, seed, state, n: 0, log: [], timeouts: [0, 0], away: {} };
    db.createMatch(match);
    matches.set(id, match);
    for (const u of seats) { playing.set(u, id); queue.delete(u); dropRooms(u); }
    arm(match);
    for (const u of seats) send(u, 'match', view(match, u));
    return match;
  }
  function end(match, winner, reason) {
    const delta = db.finish(match, winner, reason);
    if (!delta) return;
    clearTimeout(match.timer); Object.values(match.away).forEach(clearTimeout);
    matches.delete(match.id);
    for (const u of match.seats) playing.delete(u);
    rematch.set(match.id, { seats: match.seats, game: match.game, votes: new Set(), at: Date.now() });
    match.seats.forEach((u, s) => send(u, 'end', { id: match.id, winner, reason, rated: match.rated && winner != null, delta: delta[s], rating: db.rating(u, ratingKey(match.game)).rating, n: match.n }));
  }
  const played = (match) => match.log.some((x) => !x.timeout);
  function timeout(match) {
    const m = match.state, seat = m.turn;
    if (++match.timeouts[seat] >= 3) return end(match, played(match) ? 1 - seat : null, 'timeout');
    m.turn = 1 - seat;
    if (!isCarrom(m.game)) m.hand = true;
    match.n++; match.log.push({ by: seat, timeout: true });
    db.saveMatch(match);
    arm(match);
    both(match, 'turn', { id: match.id, n: match.n, state: m, left: turnMs, skipped: seat });
  }
  function doShot(uid, { match: id, n, shot: raw }) {
    const match = matches.get(id);
    if (!match) fail('no_match');
    const seat = match.seats.indexOf(uid);
    if (seat < 0) fail('not_your_match');
    if (match.state.turn !== seat) fail('not_your_turn');
    if (n !== match.n) fail('stale'); // يمنع إعادة إرسال ضربة قديمة
    const { shot, error } = checkShot(match.state, raw);
    if (error) fail(error);
    const before = clone(match.state);
    const r = play(match.state, shot); // لا ترقيات مشتراة في الأونلاين: الجميع بالقيم نفسها
    if (isCarrom(match.state.game) && !match.state.over) freeStriker(match.state, 0);
    match.n++; match.timeouts[seat] = 0;
    match.log.push({ by: seat, ...shot });
    db.saveMatch(match);
    if (!match.state.over) arm(match);
    both(match, 'shot', { id, n: match.n, by: seat, shot, hand: before.hand, state: match.state, msg: r.msg, foul: !!r.foul, left: turnMs });
    if (match.state.over) end(match, match.state.over.winner, 'played');
    return { n: match.n };
  }

  /* المطابقة: نافذة التصنيف تتسع مع الانتظار، والمبتدئون يلعبون مع المبتدئين أولاً */
  function matchmake() {
    const now = Date.now(), list = [...queue.entries()].map(([id, q]) => ({ id, ...q, ...db.rating(id, ratingKey(q.game)) })).sort((a, b) => a.since - b.since);
    for (const a of list) {
      if (!queue.has(a.id)) continue;
      let best = null;
      for (const b of list) {
        if (a.id === b.id || !queue.has(b.id) || b.game !== a.game || db.blocked(a.id, b.id)) continue;
        const wait = (now - Math.max(a.since, b.since)) / 1000, diff = Math.abs(a.rating - b.rating);
        if (diff > 150 + wait * 40) continue;
        const rookieGap = (a.games < 10 && b.games >= 20) || (b.games < 10 && a.games >= 20);
        if (rookieGap && wait < 30) continue;
        if (!best || diff < best.diff) best = { b, diff };
      }
      if (best) startMatch(a.id, best.b.id, a.game, true);
    }
  }
  const ticker = setInterval(() => {
    matchmake();
    for (const [k, v] of rematch) if (Date.now() - v.at > 120000) rematch.delete(k);
  }, 1000);

  function dropRooms(uid) { for (const [code, r] of rooms) if (r.host === uid) rooms.delete(code); }
  const free = (uid) => { if (playing.has(uid)) fail('already_playing'); };
  const validGame = (g) => (GAMES.includes(g) ? g : fail('bad_game'));
  function newRoom(uid, game, only = null) {
    if (db.setting('maintenance') === '1') fail('maintenance');
    free(uid); dropRooms(uid); queue.delete(uid);
    let code; do code = String(randomInt(100000, 1000000)); while (rooms.has(code));
    rooms.set(code, { host: uid, game: validGame(game), only });
    return code;
  }
  const friendList = (uid) => db.friends(uid).map((f) => ({ ...f, online: f.status === 'ok' && online.has(f.id), busy: f.status === 'ok' && playing.has(f.id) }));
  const tellFriends = (uid) => { for (const f of db.friends(uid)) if (f.status === 'ok') send(f.id, 'friends', { list: friendList(f.id) }); };
  const other = (uid, id) => (Number.isInteger(id) && id !== uid && db.user(id) ? id : fail('no_user'));

  const handlers = {
    queue(uid, { game }) { if (db.setting('maintenance') === '1') fail('maintenance'); free(uid); validGame(game); dropRooms(uid); queue.set(uid, { game, since: Date.now() }); setImmediate(matchmake); return {}; },
    leave(uid) { queue.delete(uid); dropRooms(uid); return {}; },
    'room.create': (uid, { game }) => ({ code: newRoom(uid, game) }),
    'room.join'(uid, { code }) {
      free(uid);
      const r = rooms.get(String(code));
      if (!r || !online.has(r.host)) fail('no_room');
      if (r.host === uid) fail('own_room');
      if ((r.only && r.only !== uid) || db.blocked(uid, r.host)) fail('no_room');
      rooms.delete(String(code));
      startMatch(r.host, uid, r.game, false); // الغرف الخاصة لا تغيّر التصنيف
      return {};
    },
    shot: doShot,
    resign(uid) { const match = matches.get(playing.get(uid)); if (!match) fail('no_match'); end(match, 1 - match.seats.indexOf(uid), 'resign'); return {}; },
    chat(uid, { msg }) {
      const match = matches.get(playing.get(uid));
      if (!match) fail('no_match');
      if (!Number.isInteger(msg) || msg < 0 || msg >= PRESETS) fail('bad_message'); // رسائل جاهزة فقط، لا نص حر
      for (const u of match.seats) if (u !== uid && !db.blocked(u, uid)) send(u, 'chat', { msg });
      return {};
    },
    rematch(uid, { match: id }) {
      const r = rematch.get(id);
      if (!r || !r.seats.includes(uid)) fail('expired');
      free(uid);
      const peer = r.seats.find((u) => u !== uid);
      if (!online.has(peer) || playing.has(peer) || db.blocked(uid, peer)) fail('peer_gone');
      r.votes.add(uid);
      if (r.votes.size === 2) { rematch.delete(id); startMatch(r.seats[0], r.seats[1], r.game, false); }
      else send(peer, 'rematch', { id });
      return {};
    },
    friends: (uid) => ({ list: friendList(uid) }),
    'friend.add'(uid, { name }) {
      const id = db.findName(name);
      if (!id || id === uid || db.blocked(uid, id)) fail('no_user');
      const now = db.link(uid, id);
      if (now === 'ok') fail('already_friends');
      if (now === 'received') db.setLink(uid, id, 'ok', 'ok'); else db.setLink(uid, id, 'sent', 'received');
      send(id, 'friends', { list: friendList(id) });
      return { list: friendList(uid) };
    },
    'friend.accept'(uid, { id }) { if (db.link(uid, other(uid, id)) !== 'received') fail('no_request'); db.setLink(uid, id, 'ok', 'ok'); send(id, 'friends', { list: friendList(id) }); return { list: friendList(uid) }; },
    'friend.remove'(uid, { id }) { db.unlink(uid, other(uid, id)); send(id, 'friends', { list: friendList(id) }); return { list: friendList(uid) }; },
    invite(uid, { id, game }) {
      if (db.link(uid, other(uid, id)) !== 'ok') fail('not_friends');
      if (!online.has(id) || playing.has(id)) fail('peer_gone');
      const code = newRoom(uid, game, id);
      send(id, 'invite', { code, game, from: card(uid, game) });
      return { code };
    },
    leaderboard: (uid, { game }) => ({ game: RATING_KEYS.includes(game) ? game : 'billiards', list: db.leaderboard(RATING_KEYS.includes(game) ? game : 'billiards') }),
    me: (uid) => ({ me: db.profile(uid) }),
    block(uid, { id }) { db.block(uid, other(uid, id)); return { list: friendList(uid) }; },
    report(uid, { id, reason, match }) {
      if (!['cheating', 'abuse', 'name', 'stalling'].includes(reason)) fail('bad_reason');
      db.report(uid, other(uid, id), reason, typeof match === 'string' ? match.slice(0, 20) : '');
      return {};
    },
    delete(uid) {
      const match = matches.get(playing.get(uid));
      if (match) end(match, 1 - match.seats.indexOf(uid), 'resign');
      queue.delete(uid); dropRooms(uid); tellFriends(uid);
      db.remove(uid); online.delete(uid);
      return {};
    },
  };

  function attach(uid, ws) {
    if (db.banned(uid)) { ws.close(4003, 'banned'); return; }
    const old = online.get(uid);
    ws.uid = uid; online.set(uid, ws);
    if (old && old !== ws) { old.uid = null; old.close(4001, 'replaced'); }
    const match = matches.get(playing.get(uid));
    if (match) {
      clearTimeout(match.away[uid]); delete match.away[uid];
      send(uid, 'match', view(match, uid));
      for (const u of match.seats) if (u !== uid) send(u, 'peer', { away: false });
    }
    tellFriends(uid);
  }
  function detach(ws) {
    const uid = ws.uid;
    if (uid == null || online.get(uid) !== ws) return;
    online.delete(uid); queue.delete(uid); dropRooms(uid); tellFriends(uid);
    const match = matches.get(playing.get(uid));
    if (!match) return;
    for (const u of match.seats) if (u !== uid) send(u, 'peer', { away: true, graceMs });
    match.away[uid] = setTimeout(() => {
      // لو انقطع الاثنان تُلغى المباراة دون خسارة لأحد
      const peer = match.seats.find((u) => u !== uid);
      end(match, online.has(peer) && played(match) ? match.seats.indexOf(peer) : null, 'disconnect');
    }, graceMs);
  }

  /* استعادة المباريات الجارية بعد إعادة تشغيل الخادم */
  for (const row of db.liveMatches()) {
    const match = { id: row.id, game: row.game, seats: [row.p0, row.p1], rated: !!row.rated, seed: row.seed, state: JSON.parse(row.state), n: row.n, log: JSON.parse(row.shots), timeouts: [0, 0], away: {} };
    matches.set(match.id, match);
    match.seats.forEach((u) => playing.set(u, match.id));
    arm(match);
    // من لا يعود خلال المهلة: تُلغى المباراة (الانقطاع كان من الخادم)
    for (const u of match.seats) match.away[u] = setTimeout(() => end(match, null, 'server_restart'), graceMs);
  }

  const isAdmin = (req) => {
    if (!adminToken) return false;
    const a = createHash('sha256').update(String(req.headers['x-admin-token'] || '')).digest(), b = createHash('sha256').update(adminToken).digest();
    return timingSafeEqual(a, b);
  };
  const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
  const readJson = (req) => new Promise((resolve) => {
    let data = ''; req.on('data', (c) => { data += c; if (data.length > 65536) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { resolve(null); } });
    req.on('error', () => resolve(null));
  });
  const ITEM_PREFIX = { cue: 'cue', striker: 'str', ptable: 'pt', board: 'bd', balls: 'bl', coins: 'cn', effect: 'fx', winfx: 'wf', avatar: 'av', frame: 'fr' };
  async function adminApi(req, res, url) {
    if (!adminToken) return json(res, 503, { error: 'admin_not_configured' });
    const seg = url.pathname.split('/').filter(Boolean); // admin api ...
    // منح اللاعب: رمز المالك أو رمز اللاعب نفسه
    if (seg[2] === 'grants' && req.method === 'GET') {
      const user = Number(url.searchParams.get('user')), after = Number(url.searchParams.get('after') || 0);
      const pid = req.headers['x-player-token'] ? db.login(String(req.headers['x-player-token'])) : null;
      if (!isAdmin(req) && pid !== user) return json(res, 401, { error: 'unauthorized' });
      if (!db.user(user)) return json(res, 404, { error: 'no_user' });
      return json(res, 200, { grants: db.grantsAfter(user, after) });
    }
    if (!isAdmin(req)) return json(res, 401, { error: 'unauthorized' });
    try {
      if (req.method === 'GET' && seg[2] === 'status') return json(res, 200, { ...db.adminStats(), online: online.size, liveMatches: matches.size, queue: queue.size });
      if (req.method === 'GET' && seg[2] === 'settings') return json(res, 200, { announcement: db.setting('announcement') || '', maintenance: db.setting('maintenance') === '1' });
      if (req.method === 'POST' && seg[2] === 'settings') {
        const b = await readJson(req); if (!b) return json(res, 400, { error: 'bad_json' });
        if (typeof b.announcement === 'string') db.setting('announcement', b.announcement.slice(0, 200));
        if (typeof b.maintenance === 'boolean') db.setting('maintenance', b.maintenance ? '1' : '0');
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && seg[2] === 'users' && !seg[3]) return json(res, 200, { users: db.adminUsers(url.searchParams.get('q') || '', Math.min(200, Number(url.searchParams.get('limit') || 100))) });
      if (req.method === 'GET' && seg[2] === 'reports') return json(res, 200, { reports: db.reportsList(80) });
      if (req.method === 'GET' && seg[2] === 'matches') return json(res, 200, { matches: db.recentMatches(80) });
      const uid = Number(seg[3]);
      if (seg[2] === 'users' && uid) {
        if (!db.user(uid)) return json(res, 404, { error: 'no_user' });
        if (req.method === 'GET' && !seg[4]) return json(res, 200, { user: db.adminUser(uid) });
        const b = await readJson(req); if (!b) return json(res, 400, { error: 'bad_json' });
        if (seg[4] === 'ban' && req.method === 'POST') {
          const banned = !!b.banned; db.setBanned(uid, banned);
          if (banned) { queue.delete(uid); dropRooms(uid); const ws = online.get(uid); if (ws) { ws.uid = null; ws.close(4003, 'banned'); online.delete(uid); } }
          return json(res, 200, { ok: true, banned });
        }
        if (seg[4] === 'rating' && req.method === 'POST') {
          if (!RATING_KEYS.includes(b.game)) return json(res, 400, { error: 'bad_game' });
          const delta = b.delta != null ? Math.max(-1000, Math.min(1000, Math.trunc(b.delta) || 0)) : undefined;
          const set = b.set != null ? Math.max(100, Math.min(6000, Math.trunc(b.set) || 100)) : undefined;
          if (delta === undefined && set === undefined) return json(res, 400, { error: 'bad_rating' });
          return json(res, 200, { rating: db.setRating(uid, b.game, delta || 0, set) });
        }
        if (seg[4] === 'grant' && req.method === 'POST') {
          let payload = null;
          if (b.type === 'wallet') {
            const coins = Math.max(-10000000, Math.min(10000000, Math.trunc(b.coins) || 0)), gems = Math.max(-1000000, Math.min(1000000, Math.trunc(b.gems) || 0)), xp = Math.max(-1000000, Math.min(1000000, Math.trunc(b.xp) || 0));
            if (!coins && !gems && !xp) return json(res, 400, { error: 'bad_wallet' });
            payload = { type: 'wallet', coins, gems, xp };
          } else if (b.type === 'unlock') {
            if (!['carrom', 'pool', 'both'].includes(b.tab)) return json(res, 400, { error: 'bad_tab' });
            payload = { type: 'unlock', tab: b.tab, n: Math.max(1, Math.min(200, Math.trunc(b.n) || 1)) };
          } else if (b.type === 'item') {
            const prefix = ITEM_PREFIX[b.kind];
            if (!prefix || !new RegExp(`^${prefix}\\d{1,3}$`).test(String(b.item || ''))) return json(res, 400, { error: 'bad_item' });
            payload = { type: 'item', kind: b.kind, id: b.item };
          } else if (b.type === 'cupReset') {
            if (!/^[a-z0-9_]{1,24}$/.test(String(b.cup || ''))) return json(res, 400, { error: 'bad_cup' });
            payload = { type: 'cupReset', cup: b.cup };
          } else return json(res, 400, { error: 'bad_type' });
          return json(res, 200, { grant: db.addGrant(uid, b.type, payload) });
        }
      }
      return json(res, 404, { error: 'not_found' });
    } catch (e) { console.error('admin', e); return json(res, 500, { error: 'server_error' }); }
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, online: online.size, matches: matches.size, queue: queue.size, uptime: Math.round(process.uptime()) })); }
    if (url.pathname === '/admin' && req.method === 'GET') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(ADMIN_HTML); }
    if (url.pathname === '/settings' && req.method === 'GET') return json(res, 200, { announcement: db.setting('announcement') || '', maintenance: db.setting('maintenance') === '1' });
    if (url.pathname.startsWith('/admin/api/')) return adminApi(req, res, url);
    if (!staticDir) { res.writeHead(404); return res.end(); }
    const file = path.join(staticDir, path.normalize(url.pathname === '/' ? '/index.html' : url.pathname));
    fs.readFile(file, (err, data) => {
      if (err || !file.startsWith(path.resolve(staticDir))) { res.writeHead(404); return res.end(); }
      // النسخة المقدمة من الخادم نفسه تعرف عنوانه تلقائياً
      if (file.endsWith('index.html')) data = data.toString().replace('<head>', '<head><script>window.UCB_SERVER=1</script>');
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  wss.on('connection', (ws, req) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress).split(',')[0];
    let count = 0, windowStart = Date.now();
    ws.alive = true;
    ws.on('pong', () => (ws.alive = true));
    ws.on('close', () => detach(ws));
    ws.on('error', () => {});
    ws.on('message', (buf) => {
      if (Date.now() - windowStart > 1000) { windowStart = Date.now(); count = 0; }
      if (++count > 20) return ws.close(4008, 'rate');
      let msg;
      try { msg = JSON.parse(buf); } catch { return ws.close(4000, 'bad'); }
      if (!msg || typeof msg.t !== 'string') return;
      const reply = (data) => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'res', rid: msg.rid, ...data }));
      try {
        if (msg.t === 'ping') return reply({});
        if (msg.t === 'register') {
          const name = String(msg.name || '').trim().replace(/\s+/g, ' ');
          if (!NAME.test(name)) fail('bad_name');
          if (db.findName(name)) fail('name_taken');
          const times = (registrations.get(ip) || []).filter((t) => Date.now() - t < 36e5);
          if (times.length >= registerPerHour) fail('too_many_accounts');
          registrations.set(ip, [...times, Date.now()]);
          const { id, token } = db.register(name, [0, 1, 2, 3].includes(msg.avatar) ? msg.avatar : 0);
          reply({ token, me: db.profile(id) });
          return attach(id, ws);
        }
        if (msg.t === 'login') {
          const id = typeof msg.token === 'string' && db.login(msg.token);
          if (!id) fail('bad_token');
          reply({ me: db.profile(id) });
          return attach(id, ws);
        }
        if (ws.uid == null) fail('login_first');
        if (!Object.hasOwn(handlers, msg.t)) fail('unknown');
        reply(handlers[msg.t](ws.uid, msg));
      } catch (e) {
        if (!(e instanceof Fail)) console.error(msg.t, e);
        reply({ error: e instanceof Fail ? e.message : 'server_error' });
      }
    });
  });
  const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) ws.terminate(); else { ws.alive = false; ws.ping(); } } }, 10000);

  return new Promise((resolve) => server.listen(port, host, () => resolve({
    port: server.address().port, db, matches,
    close: () => new Promise((done) => {
      clearInterval(ticker); clearInterval(heartbeat);
      for (const m of matches.values()) { clearTimeout(m.timer); Object.values(m.away).forEach(clearTimeout); }
      for (const ws of wss.clients) { ws.uid = null; ws.terminate(); }
      wss.close(); server.close(() => { db.close(); done(); });
    }),
  })));
}
