// قاعدة البيانات (SQLite): الحسابات والتصنيف والمباريات والأصدقاء والحظر والبلاغات
import Database from 'better-sqlite3';
import { createHash, randomBytes } from 'node:crypto';

export const hash = (s) => createHash('sha256').update(s).digest('hex');
export const START_RATING = 1000;

export function openDb(file) {
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
  CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
    token_hash TEXT NOT NULL UNIQUE, avatar INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS ratings(
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, game TEXT NOT NULL CHECK(game IN ('carrom','billiards')),
    rating INTEGER NOT NULL, games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(user_id, game));
  CREATE TABLE IF NOT EXISTS matches(
    id TEXT PRIMARY KEY, game TEXT NOT NULL, p0 INTEGER, p1 INTEGER, rated INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('live','done','void')), winner INTEGER, reason TEXT,
    n INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL, shots TEXT NOT NULL DEFAULT '[]',
    seed INTEGER NOT NULL, started INTEGER NOT NULL, ended INTEGER, delta0 INTEGER, delta1 INTEGER);
  CREATE INDEX IF NOT EXISTS matches_status ON matches(status);
  CREATE INDEX IF NOT EXISTS matches_pair ON matches(p0, p1, started);
  CREATE TABLE IF NOT EXISTS friends(
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK(status IN ('sent','received','ok')), PRIMARY KEY(user_id, friend_id));
  CREATE TABLE IF NOT EXISTS blocks(
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, blocked_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(user_id, blocked_id));
  CREATE TABLE IF NOT EXISTS reports(
    id INTEGER PRIMARY KEY, reporter INTEGER, target INTEGER, reason TEXT NOT NULL, match_id TEXT, created INTEGER NOT NULL,
    UNIQUE(reporter, target, match_id));
  `);

  const q = (sql) => db.prepare(sql);
  const byId = q('SELECT id, name, avatar FROM users WHERE id=?');
  const rating = (id, game) => q('SELECT rating, games, wins FROM ratings WHERE user_id=? AND game=?').get(id, game) || { rating: START_RATING, games: 0, wins: 0 };
  const profile = (id) => { const u = byId.get(id); return u && { ...u, carrom: rating(id, 'carrom'), billiards: rating(id, 'billiards') }; };

  return {
    raw: db, rating, profile,
    user: (id) => byId.get(id),
    register(name, avatar) {
      const token = randomBytes(24).toString('base64url');
      const r = q('INSERT INTO users(name, name_key, token_hash, avatar, created) VALUES(?,?,?,?,?)').run(name, name.toLocaleLowerCase(), hash(token), avatar, Date.now());
      return { id: Number(r.lastInsertRowid), token };
    },
    login: (token) => q('SELECT id FROM users WHERE token_hash=?').get(hash(token))?.id,
    findName: (name) => q('SELECT id FROM users WHERE name_key=?').get(String(name).trim().toLocaleLowerCase())?.id,
    remove(id) {
      db.transaction(() => {
        q('UPDATE matches SET p0=NULL WHERE p0=?').run(id); q('UPDATE matches SET p1=NULL WHERE p1=?').run(id);
        q('UPDATE reports SET reporter=NULL WHERE reporter=?').run(id);
        q('DELETE FROM users WHERE id=?').run(id);
      })();
    },

    createMatch(m) {
      q('INSERT INTO matches(id, game, p0, p1, rated, status, state, seed, started) VALUES(?,?,?,?,?,?,?,?,?)')
        .run(m.id, m.game, m.seats[0], m.seats[1], m.rated ? 1 : 0, 'live', JSON.stringify(m.state), m.seed, Date.now());
    },
    saveMatch(m) { q("UPDATE matches SET state=?, n=?, shots=? WHERE id=? AND status='live'").run(JSON.stringify(m.state), m.n, JSON.stringify(m.log), m.id); },
    liveMatches: () => q("SELECT * FROM matches WHERE status='live'").all(),
    ratedBetween: (a, b, since) => q("SELECT COUNT(*) c FROM matches WHERE rated=1 AND status!='void' AND started>? AND ((p0=? AND p1=?) OR (p0=? AND p1=?))").get(since, a, b, b, a).c,

    /* ينهي المباراة مرة واحدة فقط: الشرط status='live' يمنع تكرار النتيجة أو التصنيف */
    finish: db.transaction((m, winner, reason) => {
      const voided = winner == null;
      const changed = q("UPDATE matches SET status=?, winner=?, reason=?, ended=? WHERE id=? AND status='live'").run(voided ? 'void' : 'done', winner, reason, Date.now(), m.id).changes;
      if (!changed) return null;
      const delta = [0, 0];
      if (!voided && m.rated) {
        const key = m.game === 'carrom' ? 'carrom' : 'billiards', r = m.seats.map((id) => rating(id, key));
        const expect = 1 / (1 + 10 ** ((r[1].rating - r[0].rating) / 400));
        for (const s of [0, 1]) {
          const k = r[s].games < 10 ? 48 : 32, won = winner === s ? 1 : 0;
          delta[s] = Math.round(k * (won - (s ? 1 - expect : expect)));
          const next = Math.max(100, r[s].rating + delta[s]); delta[s] = next - r[s].rating;
          q(`INSERT INTO ratings(user_id, game, rating, games, wins) VALUES(?,?,?,1,?)
             ON CONFLICT(user_id, game) DO UPDATE SET rating=excluded.rating, games=games+1, wins=wins+excluded.wins`).run(m.seats[s], key, next, won);
        }
        q('UPDATE matches SET delta0=?, delta1=? WHERE id=?').run(delta[0], delta[1], m.id);
      }
      return delta;
    }),

    leaderboard: (game) => q('SELECT u.id, u.name, u.avatar, r.rating, r.games, r.wins FROM ratings r JOIN users u ON u.id=r.user_id WHERE r.game=? ORDER BY r.rating DESC, r.wins DESC LIMIT 50').all(game),

    friends: (id) => q('SELECT u.id, u.name, u.avatar, f.status FROM friends f JOIN users u ON u.id=f.friend_id WHERE f.user_id=? ORDER BY u.name').all(id),
    link: (a, b) => q('SELECT status FROM friends WHERE user_id=? AND friend_id=?').get(a, b)?.status,
    setLink(a, b, sa, sb) {
      const up = q('INSERT INTO friends VALUES(?,?,?) ON CONFLICT(user_id, friend_id) DO UPDATE SET status=excluded.status');
      db.transaction(() => { up.run(a, b, sa); up.run(b, a, sb); })();
    },
    unlink: (a, b) => q('DELETE FROM friends WHERE (user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)').run(a, b, b, a),
    block(a, b) { q('INSERT OR IGNORE INTO blocks VALUES(?,?)').run(a, b); q('DELETE FROM friends WHERE (user_id=? AND friend_id=?) OR (user_id=? AND friend_id=?)').run(a, b, b, a); },
    blocked: (a, b) => !!q('SELECT 1 FROM blocks WHERE (user_id=? AND blocked_id=?) OR (user_id=? AND blocked_id=?)').get(a, b, b, a),
    report: (a, b, reason, match) => q('INSERT OR IGNORE INTO reports(reporter, target, reason, match_id, created) VALUES(?,?,?,?,?)').run(a, b, reason, match, Date.now()),
    close: () => db.close(),
  };
}
