// شاشة المباراة: إدخال اللاعب، تشغيل الفيزياء، دور الكمبيوتر، والنتيجة
import React, { useEffect, useRef, useState } from 'react';
import { View } from '../three/view.js';
import { newMatch, strike, judge, clone, tableOf, team, sideOf, strikerSpot, spotFree, freeStriker, onTable, targets } from '../engine/rules.js';
import { step, DT } from '../engine/physics.js';
import { think } from '../engine/ai.js';
import { sfx } from '../audio.js';
import { L, tx } from '../i18n.js';
import { Icon } from './icons.jsx';
import { AV } from './art.js';
import { net } from '../net.js';
import { PRESET, errorText } from './Online.jsx';

export const GAME_NAMES = { carrom: ['الكيرم', 'Carrom'], '8ball': ['بلياردو ٨ كرات', '8 Ball Pool'], '9ball': ['بلياردو ٩ كرات', '9 Ball Pool'] };
const COLORS = ['', '#f2b611', '#1554b8', '#d42222', '#5b2a86', '#ef6a10', '#10813f', '#8a1c22', '#141214'];
export const Chip = ({ n }) => <i className={'chip' + (n > 8 ? ' stripe' : '')} style={{ '--c': COLORS[n > 8 ? n - 8 : n] }}>{n}</i>;

function PlayerCard({ m, i, info, active, side }) {
  const t = i % 2, on = onTable(m);
  let left = [], text = null;
  if (m.variant === 'challenge') text = null;
  else if (m.game === 'carrom') {
    if (m.variant === 'freestyle') text = m.score[t];
    else if (m.variant !== 'practice') left = on.filter((b) => b.kind === (t ? 'b' : 'w'));
  } else if (m.game === '8ball' && m.groups) left = on.filter((b) => b.kind === m.groups[t] || (b.kind === 'eight' && !on.some((x) => x.kind === m.groups[t])));
  return (
    <div className={'pcard ' + side + (active ? ' active' : '')}>
      <img src={AV[info.avatar ?? 0]} alt="" />
      <div>
        <b>{info.name}</b>
        {info.level && <small>Lv.{info.level}</small>}
        <div className="chips">
          {m.game === 'carrom' && left.length > 0 && <span className={'disc ' + (t ? 'b' : 'w')}>{left.length}</span>}
          {m.game !== 'carrom' && left.map((b) => <Chip key={b.id} n={b.id} />)}
          {text !== null && <span className="disc q">{text}</span>}
          {m.queen === t && <span title="queen">👑</span>}
        </div>
      </div>
    </div>
  );
}

export default function Game({ cfg, look, fx, spinFx, quality, winGlyphs, onExit, onEnd, onSfxSettings }) {
  const canvas = useRef(), wrap = useRef(), api = useRef(), powerRef = useRef();
  const [, setTick] = useState(0), [phase, setPhase] = useState('aim'), [banner, setBanner] = useState(null), [paused, setPaused] = useState(false), [result, setResult] = useState(null);
  const [power, setPower] = useState(0), [spin, setSpin] = useState([0, 0]), [striker, setStriker] = useState(0), [cam, setCam] = useState('angle'), [canReplay, setCanReplay] = useState(false);
  const G = useRef(null);
  const online = cfg.online;
  const [talk, setTalk] = useState(false), [away, setAway] = useState(false), [link, setLink] = useState(true), [, setNow] = useState(0), [again, setAgain] = useState('');
  if (!G.current) {
    const m = newMatch({ game: cfg.game, variant: cfg.variant, players: cfg.players, seed: cfg.seed, level: cfg.level });
    if (online) Object.assign(m, clone(online.state), { players: m.players });
    G.current = { seat: online?.seat, n: online?.n || 0, queue: [], ended: null, deadline: online ? Date.now() + online.left : 0, m, phase: 'aim', angle: m.game === 'carrom' ? -Math.PI / 2 : 0, power: 0, spin: [0, 0], t: 0, cue: null, pots: 0, sim: null, ai: null, acc: 0, wait: 0, paused: false, last: null, drag: null, cam: 'angle', pull: 0 };
  }
  const redraw = () => setTick((v) => v + 1);
  const go = (p) => { G.current.phase = p; setPhase(p); };
  const say = (text, ms = 1800) => { setBanner(text); clearTimeout(G.current.bt); G.current.bt = setTimeout(() => setBanner(null), ms); };
  const current = () => G.current.m.players[G.current.m.turn];
  const humanTurn = () => !current().ai && (!online || G.current.m.turn === G.current.seat);

  /* تجهيز الدور الجديد */
  function begin() {
    const g = G.current, m = g.m;
    g.power = 0; setPower(0); g.spin = [0, 0]; setSpin([0, 0]); g.cue = null;
    if (m.game === 'carrom') {
      g.t = freeStriker(m, 0); setStriker(g.t);
      const [x, y] = strikerSpot(sideOf(m), g.t); g.angle = Math.atan2(-y, -x);
    } else {
      const c = m.balls[0], goal = targets(m).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (goal) g.angle = Math.atan2(goal.y - c.y, goal.x - c.x);
    }
    if (online && m.turn !== g.seat) go('wait');
    else if (current().ai) { go('think'); g.ai = think(m, current().ai, Date.now() % 100000); g.wait = 0.5; }
    else { go('aim'); if (m.hand) say(L('الكرة في يدك: اسحب البيضاء إلى أي مكان', 'Ball in hand: drag the cue ball anywhere'), 3200); }
    redraw();
  }

  function shoot(shot, replay) {
    const g = G.current, m = replay ? replay.m : g.m;
    const human = !online && !m.players[m.turn].ai;
    if (!replay) { g.last = { m: clone(m), shot: { ...shot }, human }; setCanReplay(false); }
    strike(m, shot, human ? fx : undefined);
    g.sim = { m, ev: [], seen: 0, replay: !!replay, time: 0, trace: 0 };
    sfx('strike', shot.power * 500, m.game === 'carrom');
    go('moving'); setPower(0); g.power = 0;
  }

  function settle() {
    const g = G.current, { m, ev, replay } = g.sim;
    for (const b of m.balls) b.vx = b.vy = b.sx = b.sy = b.z = 0;
    g.sim = null;
    if (online) return settleOnline(ev);
    if (replay) { g.cam = cam; go(g.back); return redraw(); }
    const human = !m.players[m.turn].ai, shooter = m.turn;
    const r = judge(m, ev);
    if (human) g.pots += r.potted.length;
    setCanReplay(r.potted.length > 0);
    if (m.over) return finish();
    if (r.msg) { say(tx(r.msg), 2200); if (r.foul) sfx('error'); }
    else if (m.turn !== shooter && m.players.filter((p) => !p.ai).length > 1) say(L(`دور ${m.players[m.turn].name}`, `${m.players[m.turn].name}'s turn`));
    begin();
  }

  /* ---- أونلاين: الخادم هو الحكم؛ هنا نعرض ضربته ثم نعتمد حالته ---- */
  const adopt = (state) => { const g = G.current; g.m = { ...clone(state), players: g.m.players }; };
  function settleOnline(ev) {
    const g = G.current, item = g.current; g.current = null;
    if (item.by === g.seat) g.pots += ev.filter((e) => e.t === 'pot' && e.a !== 0 && e.a !== 's').length;
    adopt(item.state); g.n = item.n;
    if (item.msg) { say(tx(item.msg), 2200); if (item.foul) sfx('error'); }
    next();
  }
  function next() {
    const g = G.current;
    const item = g.queue.shift();
    if (item) {
      g.current = item;
      g.angle = item.shot.angle;
      if (g.m.game === 'carrom') g.t = item.shot.t;
      return shoot(item.shot, null);
    }
    if (g.ended) return finishOnline(g.ended);
    if (g.m.over) return go('sent');
    begin();
  }
  function finishOnline(e) {
    const g = G.current;
    if (g.phase === 'over') return;
    go('over');
    const won = e.winner === g.seat, voided = e.winner == null;
    sfx(won ? 'win' : 'lose');
    const why = { resign: L('انسحاب', 'Resignation'), disconnect: L('انقطاع الاتصال', 'Disconnected'), timeout: L('انتهاء الوقت', 'Timed out'), server_restart: L('خلل في الخادم', 'Server fault') }[e.reason];
    const lines = [why, voided ? L('أُلغيت المباراة دون أي تغيير', 'Match voided, nothing changed') : e.rated ? L(`تصنيفك: ${e.rating} (${e.delta > 0 ? '+' : ''}${e.delta})`, `Rating: ${e.rating} (${e.delta > 0 ? '+' : ''}${e.delta})`) : L('مباراة ودية', 'Unranked match')].filter(Boolean);
    setResult({ won, voided, online: true, winner: e.winner, shots: e.n, pots: g.pots, lines });
  }
  useEffect(() => {
    if (!online) return;
    const g = G.current, idle = () => g.phase !== 'moving' && !g.current;
    const mine = (e) => e.id === online.id;
    const off = [
      net.on('shot', (e) => { if (!mine(e)) return; g.queue.push(e); g.deadline = Date.now() + e.left; if (idle()) next(); }),
      net.on('turn', (e) => { if (!mine(e)) return; g.n = e.n; g.deadline = Date.now() + e.left; g.drag = null; adopt(e.state); say(L('انتهى الوقت، انتقل الدور', 'Time up, turn passed')); if (idle()) begin(); }),
      net.on('end', (e) => { if (!mine(e)) return; g.ended = e; if (idle() && !g.queue.length) finishOnline(e); }),
      // العودة بعد الانقطاع: نعتمد حالة الخادم
      net.on('match', (e) => { if (!mine(e)) return; g.sim = null; g.current = null; g.queue = []; g.n = e.n; g.deadline = Date.now() + e.left; adopt(e.state); setAway(e.away[1 - e.seat]); begin(); }),
      net.on('peer', (e) => setAway(e.away)),
      net.on('chat', (e) => say(`💬 ${PRESET()[e.msg]}`, 2500)),
      net.on('rematch', () => setAgain(L('خصمك يريد إعادة المباراة', 'Opponent wants a rematch'))),
      net.on('status', (v) => setLink(v === 'open')),
    ];
    const clock = setInterval(() => setNow(Date.now()), 500);
    return () => { off.forEach((f) => f()); clearInterval(clock); };
  }, []);

  function finish() {
    const g = G.current, m = g.m;
    const winner = m.over.winner;
    const humanTeams = new Set(m.players.map((p, i) => (p.ai ? null : i % 2)).filter((x) => x !== null));
    const won = m.variant === 'challenge' ? winner === 0 : humanTeams.has(winner);
    const local = m.variant !== 'challenge' && humanTeams.size > 1;
    const stars = m.variant === 'challenge' && won ? (m.shots <= m.level.par ? 3 : m.shots <= m.level.par + 1 ? 2 : 1) : null;
    const res = { won, local, winner, stars, pots: g.pots, shots: m.shots, points: m.over.points };
    go('over');
    sfx(won || local ? 'win' : 'lose');
    const extra = onEnd(res) || {};
    setTimeout(() => setResult({ ...res, ...extra }), 900);
  }

  useEffect(() => {
    const v = new View(canvas.current, { game: cfg.game === 'carrom' ? 'carrom' : 'pool', look, quality });
    api.current = v;
    const size = () => wrap.current && v.resize(wrap.current.clientWidth, wrap.current.clientHeight);
    size(); const ro = new ResizeObserver(size); ro.observe(wrap.current);
    let raf, prev = performance.now();
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const g = G.current, dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      const m = g.sim?.m || g.m, T = tableOf(m);
      if (!g.paused) {
        if (g.phase === 'moving') {
          // خطوة ثابتة: النتيجة واحدة على كل الأجهزة
          g.acc += dt * (g.sim.replay ? 0.55 : 1); g.sim.time += dt;
          let moving = true;
          while (g.acc >= DT && moving) { moving = step(m.balls, T, g.sim.ev); g.acc -= DT; }
          for (; g.sim.seen < g.sim.ev.length; g.sim.seen++) {
            const e = g.sim.ev[g.sim.seen];
            if (e.t === 'hit') sfx('hit', e.v, m.game === 'carrom'); else if (e.t === 'rail') sfx('rail', e.v);
            else { sfx('pot'); v.pot(e.a, e.x, e.y); }
          }
          g.trace += 1;
          const lead = m.balls.find((b) => b.kind === 'cue' || b.kind === 's');
          if (g.trace % 2 === 0) v.trace(lead, look.effect);
          if (!moving || g.sim.time > 16) { g.acc = 0; settle(); }
        } else if (g.phase === 'think') {
          g.wait -= dt;
          if (g.ai) {
            const until = performance.now() + 10;
            while (performance.now() < until) { const r = g.ai.next(); if (r.done) { g.shot = r.value; g.ai = null; g.angle = r.value.angle; g.t = r.value.t ?? g.t; g.aimTime = 0; break; } }
          } else {
            g.aimTime += dt; g.pull = Math.max(0, Math.min(1, (g.aimTime - 0.35) / 0.4)) * g.shot.power;
            if (g.aimTime > 0.9 && g.wait <= 0) { g.pull = 0; if (m.hand && g.shot.cue) [m.balls[0].x, m.balls[0].y] = g.shot.cue; shoot(g.shot); }
          }
        }
      }
      const s = g.sim?.m || g.m;
      v.sync(s.balls, g.paused ? 0 : dt);
      let from = null;
      if (g.phase === 'aim' || (g.phase === 'think' && !g.ai)) {
        const human = g.phase === 'aim';
        if (s.game === 'carrom') {
          from = strikerSpot(sideOf(s), g.t);
          v.sync([...s.balls, { id: 's', kind: 's', x: from[0], y: from[1], r: T.strikerR, on: true }], 0);
        } else from = g.phase === 'think' && g.shot.cue ? g.shot.cue : [s.balls[0].x, s.balls[0].y];
        v.aim(s.balls, from, g.angle, human ? g.power : g.pull, human ? fx : { aim: 60, accuracy: 9, control: 8 }, human ? g.power : g.pull);
      } else {
        v.hide();
        const lead = s.balls.find((b) => (b.kind === 'cue' || b.kind === 's') && b.on);
        if (lead) from = [lead.x, lead.y];
      }
      // في اللعب على الجهاز نفسه يدور لوح الكيرم ليواجه صاحب الدور
      const humans = s.players.filter((p) => !p.ai).length;
      const yaw = s.game !== 'carrom' ? 0 : online ? (g.seat ? Math.PI : 0) : humans > 1 ? [0, Math.PI, -Math.PI / 2, Math.PI / 2][sideOf(s)] : 0;
      v.setCamera(g.sim?.replay ? 'follow' : g.cam, yaw);
      v.moveCamera(dt, from, g.angle);
      v.render();
    };
    begin();
    raf = requestAnimationFrame(loop);
    if (import.meta.env.VITE_E2E) window.__game = { get g() { return G.current; }, view: v, shoot: (s) => shoot(s), end: (winner) => { G.current.m.over = { winner }; finish(); } };
    const hidden = () => { if (!online && document.hidden && G.current.phase !== 'over') { G.current.paused = true; setPaused(true); } };
    document.addEventListener('visibilitychange', hidden);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', hidden); v.dispose(); };
  }, []);
  useEffect(() => { G.current.paused = paused && !online; }, [paused]); // مباراة الأونلاين لا تتوقف

  /* اللمس على الطاولة */
  const down = (e) => {
    const g = G.current, v = api.current, m = g.m;
    if (g.phase !== 'aim' || paused) return;
    const p = v.point(e.clientX, e.clientY);
    if (!p) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (m.game === 'carrom') g.drag = { kind: 'sling', start: p };
    else if (m.hand && Math.hypot(p[0] - m.balls[0].x, p[1] - m.balls[0].y) < 9) g.drag = { kind: 'ball' };
    else { g.drag = { kind: 'aim' }; aimAt(p); }
  };
  const aimAt = (p) => { const g = G.current, c = g.m.balls[0]; if (Math.hypot(p[0] - c.x, p[1] - c.y) > 2) g.angle = Math.atan2(p[1] - c.y, p[0] - c.x); };
  const move = (e) => {
    const g = G.current, v = api.current, m = g.m;
    if (!g.drag || g.phase !== 'aim') return;
    const p = v.point(e.clientX, e.clientY);
    if (!p) return;
    if (g.drag.kind === 'aim') aimAt(p);
    else if (g.drag.kind === 'ball') {
      const T = tableOf(m), x = Math.max(-T.W / 2 + T.R, Math.min(T.W / 2 - T.R, p[0])), y = Math.max(-T.H / 2 + T.R, Math.min(T.H / 2 - T.R, p[1]));
      if (spotFree(m, x, y, T.R) && T.pockets.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + 1)) { m.balls[0].x = x; m.balls[0].y = y; g.cue = true; }
    } else {
      // سحب للخلف ثم إفلات (كالمقلاع)
      const s = strikerSpot(sideOf(m), g.t);
      const moved = Math.hypot(p[0] - g.drag.start[0], p[1] - g.drag.start[1]);
      if (moved < 1.5 && !g.drag.live) return;
      g.drag.live = true;
      const d = Math.hypot(s[0] - p[0], s[1] - p[1]);
      if (d > 1) g.angle = Math.atan2(s[1] - p[1], s[0] - p[0]);
      g.power = Math.max(0, Math.min(1, (d - 3) / 24)); setPower(g.power);
    }
  };
  const up = () => {
    const g = G.current, d = g.drag; g.drag = null;
    if (d?.kind === 'sling' && d.live && g.phase === 'aim') release();
  };
  function release() {
    const g = G.current;
    if (g.phase !== 'aim' || g.power < 0.05) { g.power = 0; return setPower(0); }
    if (g.m.game === 'carrom') { const [x, y] = strikerSpot(sideOf(g.m), g.t); if (!spotFree(g.m, x, y, tableOf(g.m).strikerR)) { g.power = 0; setPower(0); sfx('error'); return say(L('المضرب فوق قرص، حرّكه', 'Striker overlaps a coin, move it')); } }
    const shot = { angle: g.angle, power: g.power, spinX: g.spin[0], spinY: g.spin[1], t: g.t };
    if (!online) return shoot(shot);
    if (g.m.hand && g.cue) shot.cue = [g.m.balls[0].x, g.m.balls[0].y];
    go('sent'); setPower(0); g.power = 0;
    net.request('shot', { match: online.id, n: g.n, shot }).catch((e) => { say(errorText(e.message)); if (!g.ended) begin(); });
  }
  const powerDrag = (e) => {
    const g = G.current;
    if (g.phase !== 'aim' || !powerRef.current) return;
    const r = powerRef.current.getBoundingClientRect();
    g.power = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); setPower(g.power);
  };
  const nudge = (d) => { G.current.angle += d; };
  const slide = (v) => { const g = G.current; g.t = v; setStriker(v); if (g.m.game === 'carrom') { const [x, y] = strikerSpot(sideOf(g.m), v); if (!g.drag) g.angle = Math.atan2(-y, -x); } };
  const spinDrag = (e) => {
    if (e.buttons === 0 && e.type === 'pointermove') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const r = e.currentTarget.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const d = Math.hypot(x, y); if (d > 0.85) { x *= 0.85 / d; y *= 0.85 / d; }
    const s = [x / 0.85, -y / 0.85]; G.current.spin = s; setSpin(s);
  };
  const nextCam = () => { const order = ['angle', 'top', 'follow'], c = order[(order.indexOf(cam) + 1) % 3]; setCam(c); G.current.cam = c; say({ angle: L('كاميرا مائلة', 'Angled view'), top: L('من الأعلى', 'Top view'), follow: L('خلف الضاربة', 'Follow view') }[c], 900); };
  const replay = () => {
    const g = G.current;
    if (!g.last || g.phase === 'moving' || g.phase === 'over' || g.ai) return;
    g.back = g.phase; say(L('⏪ إعادة الضربة', '⏪ Replay'));
    shoot(g.last.shot, { m: clone(g.last.m) });
  };
  const restart = () => { onExit(true); };

  const m = G.current.m, me = current();
  const hud = m.variant === 'challenge';
  const goal = hud && { clear: L('أدخل كل القطع', 'Pot everything'), order: L('اضرب الأصغر أولاً', 'Lowest number first'), bank: L('ارتداد من الحافة ثم الجيب', 'Off a cushion, then pocket'), queen: L('أدخل الملكة وكل القطع', 'Queen and all coins') }[m.level.type];
  const canAct = phase === 'aim' && !paused && humanTurn();
  const left = online ? Math.max(0, Math.ceil((G.current.deadline - Date.now()) / 1000)) : 0;
  return (
    <div className="game" style={{ background: `radial-gradient(120% 100% at 50% 40%, ${look.arena.a}, ${look.arena.b} 75%)` }}>
      <div className="stage3d" ref={wrap} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { G.current.drag = null; }}><canvas ref={canvas} /></div>
      <div className="hud-top" dir="ltr">
        {hud ? <div className="goalbox"><b>{cfg.title}</b><small>{goal}</small></div>
          : <PlayerCard m={m} i={0} info={m.players[0]} side="left" active={team(m) === 0} />}
        <div className="center-info">
          {hud ? <><b>{Math.max(0, m.level.limit - m.shots)}</b><small>{L('ضربات باقية', 'shots left')}</small></>
            : <><small>{L(...GAME_NAMES[cfg.game])}</small><b className="turn">{phase === 'think' ? L('يفكر…', 'Thinking…') : online && G.current.seat === m.turn ? L('دورك', 'Your turn') : me.name}{online && phase !== 'over' && <span className="clock"> · {left}</span>}</b></>}
        </div>
        {hud ? <div className="goalbox right"><b>{onTable(m).length}</b><small>{L('قطع باقية', 'left')}</small></div>
          : m.players.length > 1 && m.variant !== 'practice' ? <PlayerCard m={m} i={1} info={m.players[1]} side="right" active={team(m) === 1} /> : <div className="pcard ghost" />}
      </div>
      <button className="iconbtn pause" aria-label={L('إيقاف مؤقت', 'Pause')} onClick={() => setPaused(true)}><Icon n="pause" /></button>
      <div className="tools">
        <button className="iconbtn" aria-label={L('الكاميرا', 'Camera')} onClick={nextCam}><Icon n="camera" /></button>
        {canReplay && !online && <button className="iconbtn" aria-label={L('إعادة العرض', 'Replay')} onClick={replay}><Icon n="replay" /></button>}
      </div>
      {banner && <div className="banner" role="status">{banner}</div>}
      {online && !result && (away || !link) && <div className="netnote">{link ? L('انقطع خصمك… ننتظر عودته', 'Opponent disconnected… waiting') : L('انقطع اتصالك… نعيد المحاولة', 'Connection lost… reconnecting')}</div>}
      {online && !result && <button className="iconbtn" style={{ position: 'absolute', top: 92, right: 16, zIndex: 4 }} aria-label={L('رسائل', 'Messages')} onClick={() => setTalk(!talk)}>💬</button>}
      {talk && <div className="presets">{PRESET().map((t, i) => <button key={i} className="btn" onClick={() => { setTalk(false); net.request('chat', { msg: i }).catch(() => {}); say(`💬 ${t}`, 1500); }}>{t}</button>)}</div>}
      {canAct && (
        <>
          <div className="power" dir="ltr">
            <div className="track" ref={powerRef} aria-label={L('قوة الضربة', 'Shot power')} role="slider" aria-valuenow={Math.round(power * 100)}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); G.current.pd = true; powerDrag(e); }} onPointerMove={(e) => G.current.pd && powerDrag(e)}
              onPointerUp={() => { G.current.pd = false; release(); }} onPointerCancel={() => { G.current.pd = false; G.current.power = 0; setPower(0); }}>
              <i style={{ height: power * 100 + '%' }} /><em style={{ top: power * 100 + '%' }} />
            </div>
            <small>{power > 0 ? Math.round(power * 100) + '%' : L('القوة ↓', 'Power ↓')}</small>
          </div>
          {m.game === 'carrom' ? (
            <div className="striker" dir="ltr"><span>◀</span><input type="range" min="-1" max="1" step="0.01" value={striker} aria-label={L('موضع المضرب', 'Striker position')} onChange={(e) => slide(+e.target.value)} /><span>▶</span></div>
          ) : (
            <div className="spin">
              <div className="spinball" onPointerDown={spinDrag} onPointerMove={spinDrag} onDoubleClick={() => { G.current.spin = [0, 0]; setSpin([0, 0]); }} aria-label={L('الدوران', 'Spin')}>
                <i style={{ left: 50 + spin[0] * 36 + '%', top: 50 - spin[1] * 36 + '%' }} />
              </div>
              <small>{L('الدوران', 'Spin')}</small>
            </div>
          )}
          <div className="fine" dir="ltr">
            <button className="iconbtn" aria-label={L('تصويب يساراً', 'Aim left')} onClick={() => nudge(-0.006)}><Icon n="left" /></button>
            <small>{L('ضبط دقيق', 'Fine aim')}</small>
            <button className="iconbtn" aria-label={L('تصويب يميناً', 'Aim right')} onClick={() => nudge(0.006)}><Icon n="right" /></button>
          </div>
        </>
      )}
      {paused && !result && (
        <div className="overlay"><div className="panel small">
          <h2 className="ribbon">{L('إيقاف مؤقت', 'Paused')}</h2>
          <button className="btn gold" onClick={() => setPaused(false)}>{L('متابعة', 'Resume')}</button>
          {!cfg.cup && !online && <button className="btn" onClick={restart}>{L('إعادة المباراة', 'Restart')}</button>}
          <button className="btn" onClick={onSfxSettings}>{L('الصوت والإعدادات', 'Sound & settings')}</button>
          <p className="hint">{m.game === 'carrom' ? L('اختر موضع المضرب من الشريط، ثم اسحب للخلف وأفلت.', 'Pick the striker spot, then pull back and release.') : L('المس الطاولة للتصويب، ثم اسحب شريط القوة للأسفل وأفلت. انقر دائرة الدوران مرتين لتصفيرها.', 'Touch the table to aim, drag the power bar down and release. Double-tap the spin ball to reset.')}</p>
          <button className="btn red" onClick={() => onExit(false)}>{cfg.cup || (online && !result) ? L('انسحاب (خسارة)', 'Forfeit') : L('خروج', 'Exit')}</button>
        </div></div>
      )}
      {result && (
        <div className="overlay">
          {(result.won || result.local) && !result.voided && <div className="confetti">{Array.from({ length: 46 }, (_, i) => <span key={i} style={{ left: (i * 37) % 100 + '%', animationDelay: (i % 12) * 0.17 + 's', color: ['#ffd05a', '#ff6a8a', '#6fd8ff', '#7dff9a', '#c99bff'][i % 5] }}>{winGlyphs[i % winGlyphs.length]}</span>)}</div>}
          <div className="panel small result">
            <h2 className="ribbon">{result.local ? L(`فاز ${m.players[result.winner].name}`, `${m.players[result.winner].name} wins`) : result.voided ? L('أُلغيت المباراة', 'Match voided') : result.won ? L('🏆 فوز رائع!', '🏆 You win!') : L('حظاً أوفر', 'Try again')}</h2>
            {result.stars && <div className="stars">{[1, 2, 3].map((s) => <span key={s} className={s <= result.stars ? 'on' : ''}>★</span>)}</div>}
            <p>{L('الضربات', 'Shots')}: <b>{result.shots}</b> · {L('أدخلت', 'Potted')}: <b>{result.pots}</b></p>
            {result.lines?.map((x, i) => <p key={i} className="prize">{x}</p>)}
            {result.next && <button className="btn gold" onClick={result.next}>{result.nextLabel}</button>}
            {!cfg.cup && !online && <button className="btn" onClick={restart}>{L('العب مجدداً', 'Play again')}</button>}
            {online && <>
              <button className="btn gold" onClick={() => net.request('rematch', { match: online.id }).then(() => setAgain(L('بانتظار موافقة خصمك…', 'Waiting for opponent…'))).catch((e) => setAgain(errorText(e.message)))}>{L('إعادة (ودية)', 'Rematch (unranked)')}</button>
              {again && <p className="hint">{again}</p>}
              <button className="btn" onClick={() => { net.request('report', { id: online.players[1 - online.seat].id, reason: 'abuse', match: online.id }).then(() => setAgain(L('وصل البلاغ', 'Report sent'))).catch((e) => setAgain(errorText(e.message))); }}>{L('إبلاغ عن الخصم', 'Report opponent')}</button>
            </>}
            <button className="btn" onClick={() => onExit(false)}>{L('متابعة', 'Continue')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
