import React, { useEffect, useState } from 'react';
import Game from './Game.jsx';
import { Home, Select, Setup, Career, Cups, levelReward } from './Screens.jsx';
import { Shop, Rewards, Profile, SettingsPanel } from './Meta.jsx';
import * as S from '../meta/save.js';
import * as C from '../meta/catalog.js';
import { choose } from '../engine/ai.js';
import { newMatch, play } from '../engine/rules.js';
import levels from '../engine/levels.json';
import { L, setLang, num } from '../i18n.js';
import { unlock, setVolume, sfx } from '../audio.js';
import Online, { GAMES, errorText } from './Online.jsx';
import { net, serverUrl } from '../net.js';
import { REGIONS, REGION_IDS } from '../engine/regional.js';
import { REGION_CUPS, roomById, hallOf } from '../meta/world.js';
import { Regional } from './Regional.jsx';
import { isCarrom } from '../engine/rules.js';

const AI_NAMES = { easy: ['كريم', 2], medium: ['أحمد', 2], hard: ['سارة', 3], expert: ['نور', 3] };
const GAME_AR = { carrom: ['الكيرم', 'Carrom'], '8ball': ['8 كرات', '\u200E8 Ball'], '9ball': ['9 كرات', '\u200E9 Ball'], pakistani: [REGIONS.pakistani.short.ar, REGIONS.pakistani.short.en], iranian: [REGIONS.iranian.short.ar, REGIONS.iranian.short.en], kurdish: [REGIONS.kurdish.short.ar, REGIONS.kurdish.short.en], royalmarble: [REGIONS.royalmarble.short.ar, REGIONS.royalmarble.short.en] };

/* تحدي اليوم: توزيعة من تاريخ اليوم، يُتحقق من حلّها قبل عرضها */
function dailyLevel() {
  const base = +S.today().replaceAll('-', '');
  for (let a = 0; a < 12; a++) {
    const l = { game: 'pool', type: a % 2 ? 'clear' : 'order', n: 4, seed: (base + a * 97) % 100000 };
    const m = newMatch({ game: '8ball', variant: 'challenge', players: [{ name: 's' }], level: { ...l, limit: 10 } });
    for (let i = 0; !m.over && i < 10; i++) play(m, choose(m, 'medium', i + 1).ideal);
    if (m.over?.winner === 0) return { ...l, par: m.shots, limit: m.shots + 2 };
  }
  return { game: 'pool', type: 'clear', n: 2, seed: base % 100000, par: 2, limit: 8 };
}

export default function App() {
  const [s, setS] = useState(() => S.refresh(S.load()));
  const [screen, setScreen] = useState({ name: 'home' });
  const [match, setMatch] = useState(null);
  const [settings, setSettings] = useState(false);
  const [box, setBox] = useState({ w: 1280, h: 720, k: 1 });
  setLang(s.settings.lang);
  const set = (n) => { S.store(n); setS(n); };
  const go = (name, extra) => { sfx('click'); setScreen({ name, ...extra }); };

  useEffect(() => { setVolume(s.settings); }, [s.settings.music, s.settings.sfx]);
  useEffect(() => {
    const fit = () => { const w = window.innerWidth, h = window.innerHeight, k = Math.min(w / 1280, h / 720); setBox({ w: w / k, h: h / k, k }); };
    fit(); addEventListener('resize', fit);
    const tap = () => unlock(); addEventListener('pointerdown', tap);
    return () => { removeEventListener('resize', fit); removeEventListener('pointerdown', tap); };
  }, []);
  /* الأونلاين: يبقى الاتصال مفتوحاً ما دام للاعب حساب على الخادم */
  const server = serverUrl(s.settings.server);
  const [invite, setInvite] = useState(null);
  useEffect(() => { net.connect(server); }, [server]);
  useEffect(() => {
    const off = [
      net.on('match', (e) => {
        setInvite(null); setSettings(false);
        setScreen({ name: 'online' });
        setMatch((old) => (old?.online?.id === e.id && !old.done ? old : {
          key: 'net' + e.id, kind: 'online', game: e.game, variant: 'classic', seed: 1, online: e,
          players: e.players.map((p) => ({ name: p.name, avatar: p.avatar, level: null })),
        }));
      }),
      net.on('invite', (e) => setInvite(e)),
      net.on('grants', (gs) => { const cur = S.load(); const n = S.applyGrants(cur, gs); if (n.grantSeen !== (cur.grantSeen || 0)) set(n); }),
    ];
    return () => off.forEach((f) => f());
  }, []);
  window.__back = () => {
    if (settings) { setSettings(false); return true; }
    if (match) { exit(false); return true; }
    if (screen.name === 'home') return false;
    go(screen.name === 'setup' ? 'select' : screen.name === 'region' ? 'regional' : 'home'); return true;
  };

  const me = () => ({ name: s.name || L('أنت', 'You'), avatar: +s.avatar.slice(2), level: S.levelOf(s.xp).level });
  const bot = (ai, name) => ({ name: name || AI_NAMES[ai][0], avatar: AI_NAMES[ai][1], ai, level: { easy: 8, medium: 21, hard: 38, expert: 62 }[ai] });
  const lookFor = (arena) => ({
    arena: arena || C.byId(C.ARENAS, 'ar0'), table: C.byId(C.POOL_TABLES, s.use.ptable), board: C.byId(C.BOARDS, s.use.board), balls: C.byId(C.BALLS, s.use.balls), coins: C.byId(C.COINS, s.use.coins),
    cue: C.byId(C.CUES, s.use.cue), striker: C.byId(C.STRIKERS, s.use.striker), effect: C.byId(C.EFFECTS, s.use.effect).color,
  });
  /* البيئة المختارة لكل فئة: الكلاسيكي والبلياردو والأنماط الإقليمية كل على حدة */
  const roomFor = (cfg) => {
    const g = cfg.game;
    if (REGIONS[g]) { const pick = s.room.regional && s.room.regional !== 'auto' && s.roomsOwned.includes(s.room.regional) ? roomById(s.room.regional) : null; return pick || hallOf(g); }
    const key = isCarrom(g) ? 'carrom' : 'pool', pick = s.room[key] ? roomById(s.room[key]) : null;
    return pick && s.roomsOwned.includes(pick.id) ? pick : null;
  };
  const open = (cfg) => { sfx("click"); setMatch({ ...cfg, key: Date.now() }); };

  function startSetup(o) {
    if (o.variant === 'trick') { const l = levels.trick[o.trick]; return open({ game: '8ball', variant: 'challenge', level: l, players: [me()], kind: 'trick', index: o.trick, title: L('ضربة ', 'Trick ') + (o.trick + 1), seed: 1 }); }
    if (o.variant === 'daily') return open({ game: '8ball', variant: 'challenge', level: dailyLevel(), players: [me()], kind: 'daily', title: L('تحدي اليوم', 'Daily challenge'), seed: 1 });
    let players;
    if (o.variant === 'practice') players = [me()];
    else if (o.teams === '2v2') players = o.opp === 'friend' ? [me(), { name: L('الثاني', 'Player 2'), avatar: 1 }, { name: L('الثالث', 'Player 3'), avatar: 2 }, { name: L('الرابع', 'Player 4'), avatar: 3 }]
      : [me(), bot(o.opp), bot(o.opp, L('شريكك', 'Partner')), bot(o.opp, L('خصم ٢', 'Rival 2'))];
    else players = o.opp === 'friend' ? [me(), { name: L('صديقك', 'Friend'), avatar: 1 }] : [me(), bot(o.opp)];
    open({ game: o.game, variant: o.variant, players, kind: 'free', ai: o.opp, seed: (Math.random() * 1e9) | 0, local: o.opp === 'friend' && REGIONS[o.game] ? true : undefined });
  }
  function startLevel(tab, i) {
    const l = levels[tab][i], arena = C.ARENAS[Math.floor(i / 20)], title = L('المرحلة ', 'Level ') + (i + 1);
    const game = tab === 'carrom' ? 'carrom' : l.nine ? '9ball' : '8ball';
    open(l.type === 'boss' ? { game, variant: 'classic', players: [me(), bot(l.ai, L('بطل المنطقة', 'Champion'))], kind: 'career', tab, index: i, arena, title, seed: 300 + i }
      : { game, variant: 'challenge', level: l, players: [me()], kind: 'career', tab, index: i, arena, title, seed: 1 });
  }
  const playCup = (c, st, rival) => open({ game: st.game, variant: 'classic', players: [me(), bot(c.ai[st.round], rival)], kind: 'cup', cup: c, round: st.round, seed: (Math.random() * 1e9) | 0 });
  /* بطولات الأنماط الإقليمية: ثلاثة أدوار ضد الكمبيوتر، وقواعد كل نمط كما هي */
  const playRegionCup = (c, round, rival) => open({ game: c.region, variant: 'classic', players: [me(), bot(c.ai[round], rival)], kind: 'regcup', cup: c, round, seed: (Math.random() * 1e9) | 0, title: L(...c.name) });
  const startRegion = (game, o) => {
    let players;
    if (o.variant === 'practice') players = [me()];
    else if (o.opp === 'friend') players = [me(), { name: L('صديقك', 'Friend'), avatar: 1 }];
    else players = [me(), bot(o.opp)];
    open({ game, variant: o.variant, players, kind: 'region', ai: o.opp, local: o.opp === 'friend' ? true : undefined, seed: (Math.random() * 1e9) | 0, title: L(REGIONS[game].name.ar, REGIONS[game].name.en), royalOpts: game === 'royalmarble' ? { annulus: o.annulus !== false, pockets: o.pockets !== false } : undefined });
  };

  /* نهاية المباراة: السجل والمكافآت والتقدم */
  function finish(cfg, res) {
    const lines = [], extra = {};
    let n = S.load();
    if (res.local) return { lines: [L('مباراة ودية: لا تحتسب في السجل', 'Friendly match: not recorded')] };
    if (cfg.variant === 'practice') return {};
    const pay = (r) => { const [next, up] = S.reward(n, r); n = next; if (r.coins || r.gems || r.xp) lines.push(`🪙 +${num(r.coins || 0)}${r.gems ? ` · 💎 +${r.gems}` : ''} · XP +${r.xp || 0}`); if (up) lines.push(L(`⬆ ارتقيت للمستوى ${up.level}! +${num(up.coins)} عملة`, `⬆ Level ${up.level}! +${num(up.coins)} coins`)); };
    n = S.track(n, { play: 1, pot: res.pots, ...(res.won && { win: 1 }) });
    n = { ...n, wins: n.wins + (res.won ? 1 : 0), losses: n.losses + (res.won ? 0 : 1), history: [{ won: res.won, what: cfg.title || `${L(...GAME_AR[cfg.game])} · ${cfg.players[1]?.name || ''}`, date: S.today() }, ...n.history].slice(0, 20) };
    if ((cfg.kind === 'region' || cfg.kind === 'regcup') && !res.local) {
      // لكل نمط سجله المستقل، والمكافأة تُصرف مرة واحدة عند نهاية المباراة
      if (cfg.kind === 'region') {
        n = S.regResult(n, cfg.game, res.won, res.points);
        const per = { easy: [150, 20, 0], medium: [250, 30, 5], hard: [400, 45, 10], expert: [650, 70, 20] }[cfg.ai] || [150, 20, 0];
        pay(res.won ? { coins: per[0], xp: per[1], trophies: per[2] } : { xp: 8 });
        lines.push(L(`سجل ${REGIONS[cfg.game].short.ar}: فوز ${(n.regStats[cfg.game] || {}).w} · خسارة ${(n.regStats[cfg.game] || {}).l}`, `${REGIONS[cfg.game].short.en}: ${(n.regStats[cfg.game] || {}).w} won · ${(n.regStats[cfg.game] || {}).l} lost`));
      } else {
        const st = n.cups[cfg.cup.id] || { round: 0 }, put = (round) => { n = { ...n, cups: { ...n.cups, [cfg.cup.id]: { round } } }; };
        if (!res.won) { put(null); lines.push(L('خرجت من البطولة', 'You are out of the cup')); pay({ xp: 15 }); }
        else if (cfg.round < 2) { put(cfg.round + 1); lines.push(L('تأهلت للدور التالي!', 'Through to the next round!')); pay({ xp: 40 }); }
        else { put(null); lines.push(L('🏆 أنت بطل البطولة الإقليمية!', '🏆 Regional cup champion!')); pay({ ...cfg.cup.prize, xp: 150, trophies: 25 }); n = S.regResult(n, cfg.game, true, res.points); }
      }
    }
    if (cfg.kind === 'free') pay(res.won ? { coins: { easy: 200, medium: 350, hard: 600, expert: 1000 }[cfg.ai] || 0, xp: { easy: 30, medium: 45, hard: 70, expert: 100 }[cfg.ai] || 0, trophies: { easy: 5, medium: 10, hard: 18, expert: 28 }[cfg.ai] || 0 } : { xp: 10, trophies: cfg.ai === 'easy' ? -2 : -5 });
    if (cfg.kind === 'career') {
      if (res.won) {
        const stars = res.stars || (res.shots <= 16 ? 3 : res.shots <= 26 ? 2 : 1), old = n.career[cfg.tab][cfg.index] || 0;
        n = { ...n, career: { ...n.career, [cfg.tab]: { ...n.career[cfg.tab], [cfg.index]: Math.max(old, stars) } } };
        if (stars > old) n = S.track(n, { star: stars - old });
        if (!old) pay({ ...levelReward(cfg.index, levels[cfg.tab][cfg.index].type === 'boss'), trophies: 4 }); else pay({ coins: 40, xp: 10 });
        if (!res.stars) extra.stars = stars;
        if (cfg.index < 99) { extra.next = () => startLevel(cfg.tab, cfg.index + 1); extra.nextLabel = L('المرحلة التالية', 'Next level'); }
      } else lines.push(L('لا بأس، حاول مجدداً', 'No worries, try again'));
    }
    if (cfg.kind === 'trick' && res.won) {
      const old = n.trick[cfg.index] || 0;
      n = { ...n, trick: { ...n.trick, [cfg.index]: Math.max(old, res.stars) } };
      pay(old ? { coins: 40, xp: 10 } : { coins: 300 + cfg.index * 25, xp: 50 });
    }
    if (cfg.kind === 'daily' && res.won) {
      if (n.dailyDone !== S.today()) { n = { ...n, dailyDone: S.today() }; pay({ coins: 1000, gems: 3, xp: 60 }); } else lines.push(L('استلمت جائزة اليوم من قبل', "Today's prize already claimed"));
    }
    if (cfg.kind === 'cup') {
      const st = n.cups[cfg.cup.id], put = (round) => { n = { ...n, cups: { ...n.cups, [cfg.cup.id]: { ...st, round } } }; };
      if (!res.won) { put(null); lines.push(L('خرجت من البطولة', 'You are out of the cup')); pay({ xp: 20 }); }
      else if (cfg.round < 2) { put(cfg.round + 1); lines.push(L('تأهلت للدور التالي!', 'Through to the next round!')); pay({ xp: 50 }); }
      else { put(null); lines.push(L('🏆 أنت بطل البطولة!', '🏆 You are the champion!')); pay({ ...cfg.cup.prize, xp: 200, trophies: 40 }); }
    }
    set(n);
    return { ...extra, lines };
  }
  /* الخروج من دور بطولة قبل نهايته يعني خسارته */
  function exit(restart) {
    const cfg = match;
    if (restart) return setMatch({ ...cfg, key: Date.now() });
    if (cfg.kind === 'online' && !cfg.done) net.request('resign').catch(() => {});
    if (cfg.kind === 'regcup' && !cfg.done) {
      const n = S.load(), st = n.cups[cfg.cup.id];
      if (st?.round === cfg.round) set({ ...n, losses: n.losses + 1, cups: { ...n.cups, [cfg.cup.id]: { round: null } } });
    }
    if (cfg.kind === 'cup' && !cfg.done) {
      const n = S.load(), st = n.cups[cfg.cup.id];
      if (st?.round === cfg.round) set({ ...n, losses: n.losses + 1, cups: { ...n.cups, [cfg.cup.id]: { ...st, round: null } } });
    }
    setMatch(null);
  }

  useEffect(() => net.on('end', (e) => setMatch((m) => { if (m?.online?.id === e.id) m.done = true; return m; })), []);
  const fx = S.effects(S.gear(s, isCarrom(match?.game) ? 'striker' : 'cue'));
  let body;
  const props = { s, go, set };
  if (match) body = <Game key={match.key} cfg={match} look={lookFor(match.arena)} room={roomFor(match)} prefs={s.settings} fx={match.online ? { power: 1, aim: 60, spin: 1, accuracy: 9, control: 8 } : fx} quality={s.settings.quality} lighting={s.settings.lighting || 'warm'} winGlyphs={C.byId(C.WINFX, s.use.winfx).glyph} onExit={exit} onSfxSettings={() => setSettings(true)} onEnd={(res) => { match.done = true; return finish(match, res); }} />;
  else if (screen.name === 'online' && server) body = <Online {...props} />;
  else if (screen.name === 'select' || screen.name === 'offline') body = <Select {...props} offline={screen.name === 'offline'} />;
  else if (screen.name === 'setup') body = <Setup key={screen.game + screen.opponent} {...props} game={screen.game} opponent={screen.opponent} onStart={startSetup} />;
  else if (screen.name === 'regional') body = <Regional {...props} view="list" />;
  else if (screen.name === 'region') body = <Regional key={screen.game} {...props} view="one" game={screen.game} onStart={startRegion} onCup={playRegionCup} onEnter={(c) => { const n = S.enterCup(s, c.id, c.region); if (n) set(n); return !!n; }} />;
  else if (screen.name === 'rooms') body = <Regional {...props} view="rooms" />;
  else if (screen.name === 'career') body = <Career {...props} onStart={startLevel} />;
  else if (screen.name === 'cups') body = <Cups {...props} onEnter={(id, game) => { const n = S.enterCup(s, id, game); if (n) set(n); return !!n; }} onPlay={(c, st, rival, region) => (region ? playRegionCup(c, st.round, rival) : playCup(c, st, rival))} />;
  else if (screen.name === 'shop') body = <Shop {...props} />;
  else if (screen.name === 'rewards') body = <Rewards {...props} />;
  else if (screen.name === 'profile') body = <Profile {...props} />;
  else body = <Home s={s} online={!!server} go={(n, e) => (n === 'settings' ? setSettings(true) : go(n, e))} />;
  return (
    <div className="viewport">
      <div className="app" dir={s.settings.lang === 'ar' ? 'rtl' : 'ltr'} style={{ width: box.w, height: box.h, transform: `scale(${box.k})` }}>
        {body}
        {invite && !match && (
          <div className="invite" role="alertdialog">
            <b>{invite.from.name}</b><span>{L('يدعوك إلى', 'invites you to')} {GAMES().find((g) => g[0] === invite.game)?.[1] || L(...(GAME_AR[invite.game] || ['', '']))}</span>
            <button className="btn gold" onClick={() => { net.request('room.join', { code: invite.code }).catch((e) => setInvite({ ...invite, from: { name: errorText(e.message) } })); }}>{L('قبول', 'Accept')}</button>
            <button className="btn" onClick={() => setInvite(null)}>{L('رفض', 'Decline')}</button>
          </div>
        )}
        {settings && <SettingsPanel s={s} set={set} go={go} onClose={() => setSettings(false)} />}
      </div>
      <div className="rotate"><span>📱↻</span>{L('أدر هاتفك إلى الوضع الأفقي', 'Rotate your phone to landscape')}</div>
    </div>
  );
}
