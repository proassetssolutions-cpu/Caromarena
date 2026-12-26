// شاشة المباراة: إدخال اللاعب، تشغيل الفيزياء، دور الكمبيوتر، والنتيجة
import React, { useEffect, useRef, useState } from 'react';
import { View } from '../three/view.js';
import { newMatch, strike, judge, clone, tableOf, team, strikerAt, spotFree, freeStriker, onTable, targets, isCarrom, isGiant, regionOf, seatYaw, aimIn } from '../engine/rules.js';
import { REGIONS } from '../engine/regional.js';
import { VIEW_LABEL, pinchState, pinchMove, pinchEnd } from '../three/camera.js';
import { hallOf } from '../meta/world.js';
import { step, DT } from '../engine/physics.js';
import { think } from '../engine/ai.js';
import { sfx, slideSound } from '../audio.js';
import { L, tx } from '../i18n.js';
import { Icon } from './icons.jsx';
import { AV } from './art.js';
import { net } from '../net.js';
import { PRESET, errorText } from './Online.jsx';

const pair = (t) => [t.ar, t.en];
export const GAME_NAMES = { pakistani: pair(REGIONS.pakistani.short), iranian: pair(REGIONS.iranian.short), kurdish: pair(REGIONS.kurdish.short), royalmarble: pair(REGIONS.royalmarble.short), carrom: ['الكيرم', 'Carrom'], '8ball': ['بلياردو ٨ كرات', '8 Ball Pool'], '9ball': ['بلياردو ٩ كرات', '9 Ball Pool'] };
const COLORS = ['', '#f2b611', '#1554b8', '#d42222', '#5b2a86', '#ef6a10', '#10813f', '#8a1c22', '#141214'];
export const Chip = ({ n }) => <i className={'chip' + (n > 8 ? ' stripe' : '')} style={{ '--c': COLORS[n > 8 ? n - 8 : n] }}>{n}</i>;

function PlayerCard({ m, i, info, active, side }) {
  const t = i % 2, on = onTable(m);
  let left = [], text = null;
  if (m.variant === 'challenge') text = null;
  else if (isGiant(m.game)) {
    if (m.variant === 'practice') text = on.length;
    else if (!m.colours) text = m.opening > 0 ? L('افتتاح', 'Opening') : '—';
    else left = on.filter((b) => b.kind === m.colours[t]);
  } else if (m.game === 'carrom') {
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
          {isGiant(m.game) && m.variant !== 'practice' && (m.colours ? <span className={'disc ' + (m.colours[t] === 'w' ? 'w' : 'b')} title={L('قطع باقية من لونك', 'Your coins left')}>{left.length}</span> : <span className="disc q-unknown" title={L("لونك يُحدد بأول قرص يدخل الجيب", "Your colour is set by the first coin pocketed")}>؟</span>)}
          {m.game !== 'carrom' && left.map((b) => <Chip key={b.id} n={b.id} />)}
          {text !== null && <span className="disc q">{text}</span>}
          {m.queen === t && <span title="queen">👑</span>}
          {m.queen === 'w' + t && <span title="queen">👑…</span>}
          {isGiant(m.game) && m.bonus?.[t] > 0 && <span className="disc q" title="gold">✦{m.bonus[t]}</span>}
          {isGiant(m.game) && m.due?.[t] > 0 && <span className="disc due" title="foul">{L('عقوبة ', 'Foul −')}{m.due[t]}</span>}
          {isGiant(m.game) && m.over?.winner === t && <span className="disc q" title="points">{L('نقاط ', 'Points ')}{(m.over.points || 0) + (m.score?.[t] || 0)}</span>}
        </div>
      </div>
    </div>
  );
}

export default function Game({ cfg, look, fx, spinFx, quality, lighting, winGlyphs, onExit, onEnd, onSfxSettings, room = null, prefs = {} }) {
  const canvas = useRef(), wrap = useRef(), api = useRef(), powerRef = useRef();
  const [, setTick] = useState(0), [phase, setPhase] = useState('aim'), [banner, setBanner] = useState(null), [paused, setPaused] = useState(false), [result, setResult] = useState(null);
  const [power, setPower] = useState(0), [spin, setSpin] = useState([0, 0]), [striker, setStriker] = useState(0), [cam, setCam] = useState('angle'), [canReplay, setCanReplay] = useState(false), [orbit, setOrbit] = useState(false);
  const G = useRef(null);
  const online = cfg.online;
  const giant = regionOf(cfg), carrom = isCarrom(cfg.game);
  const startView = prefs.cam === 'seated' ? 'seated' : prefs.cam === 'angle' ? 'angle' : giant || room ? 'seated' : 'angle';
  const [view, setView] = useState(startView), [camOpen, setCamOpen] = useState(false);
  const rig = useRef({ mode: 'aim', pinch: pinchState(), pts: new Map() });
  const buzz = (ms) => { if (prefs.haptics !== false) { try { navigator.vibrate?.(ms); } catch { /* غير مدعوم */ } } };
  const [talk, setTalk] = useState(false), [away, setAway] = useState(false), [link, setLink] = useState(true), [, setNow] = useState(0), [again, setAgain] = useState('');
  if (!G.current) {
    const m = newMatch({ game: cfg.game, variant: cfg.variant, players: cfg.players, seed: cfg.seed, level: cfg.level, royalOpts: cfg.royalOpts });
    if (online) Object.assign(m, clone(online.state), { players: m.players });
    if (m.variant === 'practice' && isGiant(m.game)) { m.opening = 0; m.colours = ['w', 'b']; m.breaking = false; } // تدريب حر: الألوان معروفة من البداية
    G.current = { seat: online?.seat, n: online?.n || 0, queue: [], ended: null, deadline: online ? Date.now() + online.left : 0, m, phase: 'aim', angle: isCarrom(m.game) ? aimIn(m, 0) : 0, power: 0, spin: [0, 0], t: 0, cue: null, pots: 0, sim: null, ai: null, acc: 0, wait: 0, paused: false, last: null, drag: null, cam: 'angle', pull: 0 };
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
    if (isCarrom(m.game)) {
      g.t = freeStriker(m, 0); setStriker(g.t);
      g.angle = aimIn(m, g.t);
    } else {
      const c = m.balls[0], goal = targets(m).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0];
      if (goal) g.angle = Math.atan2(goal.y - c.y, goal.x - c.x);
    }
    if (online && m.turn !== g.seat) go('wait');
    else if (current().ai) { go('think'); g.ai = think(m, current().ai, Date.now() % 100000); g.wait = 0.5; }
    else {
      go('aim');
      if (giant && m.variant !== 'practice' && m.opening > 0) say(L(`ضربة افتتاحية (${m.opening}): اضرب أي قرص`, `Opening shot (${m.opening}): strike any coin`), 1700);
      else if (giant && m.due?.[m.turn] > 0) say(L('عليك عقوبة: أعد قرصاً من أقراصك', 'You owe a foul: return one of your coins'), 2200);
      else if (giant && m.queen === 'w' + m.turn) say(L('غطِّ الملكة بقرص من لونك', 'Cover the queen with one of your coins'), 2000);
      else if (m.hand) say(L('الكرة في يدك: اسحب البيضاء إلى أي مكان', 'Ball in hand: drag the cue ball anywhere'), 3200); }
    if (giant && m.variant !== 'practice' && m.turn !== (online ? g.seat : m.players.findIndex((p) => !p.ai))) {
      // دور الخصم أو دور اللاعب الآخر على الجهاز نفسه
      if (m.opening > 0) say(L(`ضربة افتتاحية (${m.opening})`, `Opening shot (${m.opening})`), 1500);
      else if (m.due?.[m.turn] > 0) say(L(`${m.players[m.turn].name} عليه عقوبة`, `${m.players[m.turn].name} owes a foul`), 1800);
    }
    redraw();
  }

  function shoot(shot, replay) {
    const g = G.current, m = replay ? replay.m : g.m;
    const human = !online && !m.players[m.turn].ai;
    if (!replay) { g.last = { m: clone(m), shot: { ...shot }, human }; setCanReplay(false); }
    strike(m, shot, human ? fx : undefined);
    g.sim = { m, ev: [], seen: 0, replay: !!replay, time: 0, trace: 0 };
    sfx('strike', shot.power * 500, isCarrom(m.game)); buzz(12);
    go('moving'); setPower(0); g.power = 0;
  }

  function settle() {
    const g = G.current, { m, ev, replay } = g.sim;
    for (const b of m.balls) b.vx = b.vy = b.sx = b.sy = b.z = 0;
    g.sim = null; slideSound(0);
    if (online) return settleOnline(ev);
    if (replay) { g.cam = 'angle'; go(g.back); return redraw(); }
    const human = !m.players[m.turn].ai, shooter = m.turn, free = m.variant === 'practice' && isGiant(m.game);
    if (free) { if (!m.balls.some((b) => b.kind === 'w' && b.on)) m.over = { winner: 0 }; } // التدريب ينتهي حين يخلو اللوح
    const r = judge(m, ev);
    if (human) g.pots += r.potted.length;
    setCanReplay(r.potted.length > 0);
    if (m.over) return finish();
    if (free) { if (!m.balls.some((b) => b.kind === 'w' && b.on)) m.over = { winner: 0 }; }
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
    const reg = isGiant(m.game) && m.variant !== 'practice';
    const res = { won, local, winner, stars, pots: g.pots, shots: m.shots, points: m.over.points, regPoints: reg ? (m.over.points || 0) + (m.score?.[winner] || 0) : null };
    go('over');
    sfx((cfg.kind === 'cup' || cfg.kind === 'regcup') && won ? 'cup' : won || local ? 'win' : 'lose');
    const extra = onEnd(res) || {};
    setTimeout(() => setResult({ ...res, ...extra }), 900);
  }

  useEffect(() => {
    const hall = room || (giant ? { ...hallOf(cfg.game), a: look.arena.a, b: look.arena.b, light: look.arena.light, kind: giant.style === 'marble' || giant.style === 'ceramic' ? 'hall' : giant.style === 'wood' ? 'tile' : 'carpet' } : null);
    const m0 = G.current.m, opp = prefs.opponent === false || cfg.variant === 'practice' ? null
      : giant && m0.players.length === 2 ? ({ [Math.PI]: 'face', [Math.PI / 2]: 'right', [-Math.PI / 2]: 'left' }[seatYaw(m0, 1)] || 'face') // الخصم في الجهة التي يجلس فيها: +x يمين اللوح، −x يساره
        : cfg.players[1]?.ai ? 'face' : null;
    const v = new View(canvas.current, { game: cfg.game === 'carrom' ? 'carrom' : 'pool', look, quality, lighting, giant, room: hall, opponent: opp, pocketsOn: cfg.game === 'royalmarble' ? cfg.royalOpts?.pockets !== false : true });
    api.current = v;
    v.rig.sens = prefs.camSens || 1; v.rig.preset(startView);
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
          while (g.acc >= DT && moving) { moving = step(m.balls, T, g.sim.ev, m.royalOpts); g.acc -= DT; }
          for (; g.sim.seen < g.sim.ev.length; g.sim.seen++) {
            const e = g.sim.ev[g.sim.seen];
            if (e.t === 'hit') sfx('hit', e.v, isCarrom(m.game)); else if (e.t === 'rail') sfx('rail', e.v);
            else { sfx('pot'); v.pot(e.a, e.x, e.y); buzz(8); }
          }
          // صوت احتكاك/انزلاق الأحجار: شدته من سرعة أسرع قطعة متحركة
          let spd = 0; for (const b of m.balls) if (b.on) spd = Math.max(spd, Math.hypot(b.vx || 0, b.vy || 0));
          slideSound(Math.min(1, spd / 520));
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
        if (isCarrom(s.game)) {
          from = strikerAt(s, g.t);
          v.sync([...s.balls, { id: 's', kind: 's', x: from[0], y: from[1], r: T.strikerR, on: true }], 0);
        } else from = g.phase === 'think' && g.shot.cue ? g.shot.cue : [s.balls[0].x, s.balls[0].y];
        v.aim(s.balls, from, g.angle, human ? g.power : g.pull, !human ? { aim: 60, accuracy: 9, control: 8 } : prefs.assist === false ? { ...fx, aim: 0 } : fx, human ? g.power : g.pull);
      } else {
        v.hide();
        // المضرب ظاهر طوال دور الخصم (أثناء تفكيره أيضاً) على خطه عند موضعه الحالي، فلا يقفز فجأة عند بدء سحبة الضرب
        if (g.phase === 'think' && isCarrom(s.game)) { const sp = strikerAt(s, g.t); v.sync([...s.balls, { id: 's', kind: 's', x: sp[0], y: sp[1], r: T.strikerR, on: true }], 0); }
        const lead = s.balls.find((b) => (b.kind === 'cue' || b.kind === 's') && b.on);
        if (lead) from = [lead.x, lead.y];
      }
      // في اللعب على الجهاز نفسه يدور لوح الكيرم ليواجه صاحب الدور
      const humans = s.players.filter((p) => !p.ai).length;
      const yaw = !isCarrom(s.game) ? 0
        : giant ? (online ? seatYaw(s, g.seat || 0) : seatYaw(s)) // اللوح ثابت، والكاميرا تجلس خلف صاحب الدور
          : online ? (g.seat ? Math.PI : 0) : humans > 1 ? seatYaw(s) : 0;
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
  useEffect(() => { api.current?.setView(view); }, [view]);

  /* الكاميرا الحرة: زر «تدوير» يجعل السحب على الطاولة يحرك الكاميرا فقط، بإصبع أو إصبعين، ولا يمس التصويب */
  const cameraDrag = (e) => {
    const r = rig.current, v = api.current, prev = r.pts.get(e.pointerId);
    const pinch = pinchMove(r.pinch, e.pointerId, e.clientX, e.clientY);
    if (pinch) { v.zoomBy(pinch.scale); v.panBy(pinch.mx, pinch.my); }
    else if (prev) v.orbit(e.clientX - prev[0], e.clientY - prev[1]);
  };
  /* اللمس على الطاولة: سحب للتصويب، أو للكاميرا إن كان وضع التدوير مفعّلاً */
  const down = (e) => {
    const g = G.current, v = api.current, m = g.m, r = rig.current;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* التقاط اختياري */ }
    r.pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (e.pointerType === 'touch' && r.pts.size >= 2) { g.drag = null; r.mode = 'pinch'; cameraDrag(e); return; } // إصبعان: تقريب وتحريك
    if (r.mode === 'orbit') { cameraDrag(e); return; }
    if (g.phase !== 'aim' || paused) return;
    const p = v.point(e.clientX, e.clientY);
    if (!p) return;
    if (isCarrom(m.game)) g.drag = { kind: 'sling', start: p };
    else if (m.hand && Math.hypot(p[0] - m.balls[0].x, p[1] - m.balls[0].y) < 9) g.drag = { kind: 'ball' };
    else { g.drag = { kind: 'aim' }; aimAt(p); }
  };
  const aimAt = (p) => { const g = G.current, c = g.m.balls[0]; if (Math.hypot(p[0] - c.x, p[1] - c.y) > 2) g.angle = Math.atan2(p[1] - c.y, p[0] - c.x); };
  const move = (e) => {
    const g = G.current, v = api.current, m = g.m, r = rig.current;
    if (r.mode === 'orbit' || r.mode === 'pinch') return cameraDrag(e);
    if (!g.drag || g.phase !== 'aim') return;
    const p = v.point(e.clientX, e.clientY);
    if (!p) return;
    if (g.drag.kind === 'aim') aimAt(p);
    else if (g.drag.kind === 'ball') {
      const T = tableOf(m), x = Math.max(-T.W / 2 + T.R, Math.min(T.W / 2 - T.R, p[0])), y = Math.max(-T.H / 2 + T.R, Math.min(T.H / 2 - T.R, p[1]));
      if (spotFree(m, x, y, T.R) && T.pockets.every((q) => Math.hypot(q.x - x, q.y - y) > q.r + 1)) { m.balls[0].x = x; m.balls[0].y = y; g.cue = true; }
    } else {
      // سحب للخلف ثم إفلات (كالمقلاع)
      const s = strikerAt(m, g.t);
      const moved = Math.hypot(p[0] - g.drag.start[0], p[1] - g.drag.start[1]);
      if (moved < 1.5 && !g.drag.live) return;
      g.drag.live = true;
      const d = Math.hypot(s[0] - p[0], s[1] - p[1]);
      if (d > 1) g.angle = Math.atan2(s[1] - p[1], s[0] - p[0]);
      g.power = Math.max(0, Math.min(1, (d - 3) / 24)); setPower(g.power);
    }
  };
  const up = (e) => {
    const g = G.current, d = g.drag, r = rig.current; g.drag = null;
    if (e) { r.pts.delete(e.pointerId); pinchEnd(r.pinch, e.pointerId); }
    if (r.mode === 'pinch') { if (!r.pts.size) r.mode = 'aim'; return; }
    if (r.mode === 'orbit') return;
    if (d?.kind === 'sling' && d.live && g.phase === 'aim') release();
  };
  function release() {
    const g = G.current;
    if (g.phase !== 'aim' || g.power < 0.05) { g.power = 0; return setPower(0); }
    if (isCarrom(g.m.game)) { const [x, y] = strikerAt(g.m, g.t); if (!spotFree(g.m, x, y, tableOf(g.m).strikerR)) { g.power = 0; setPower(0); sfx('error'); return say(L('المضرب فوق قرص، حرّكه', 'Striker overlaps a coin, move it')); } }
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
  const slide = (v) => { const g = G.current; g.t = v; setStriker(v); if (isCarrom(g.m.game)) { if (!g.drag) g.angle = aimIn(g.m, v); } };
  const spinDrag = (e) => {
    if (e.buttons === 0 && e.type === 'pointermove') return;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* التقاط اختياري */ }
    const r = e.currentTarget.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const d = Math.hypot(x, y); if (d > 0.85) { x *= 0.85 / d; y *= 0.85 / d; }
    const s = [x / 0.85, -y / 0.85]; G.current.spin = s; setSpin(s);
  };
  const order = giant || room ? ['seated', 'angle', 'top', 'follow'] : ['seated', 'angle', 'top', 'follow'];
  const nextCam = () => {
    if (view === 'free' && cam !== 'follow') { setView(startView); say(L(...VIEW_LABEL[startView]), 900); return; } // إعادة الضبط
    if (cam === 'follow') { setCam('angle'); G.current.cam = 'angle'; say(L(...VIEW_LABEL[view === 'free' ? 'angle' : view] || ['', '']), 900); return; }
    const c = order[(order.indexOf(view === 'free' ? 'angle' : view) + 1) % order.length];
    if (c === 'follow') { setCam('follow'); setView('seated'); G.current.cam = 'follow'; say(L('خلف الضربة', 'Follow the shot'), 900); return; }
    setView(c); say(L(...VIEW_LABEL[c]), 900);
  };
  const orbitOn = () => { const r = rig.current; r.mode = r.mode === 'orbit' ? 'aim' : 'orbit'; setOrbit(r.mode === 'orbit'); setCamOpen(false); if (r.mode === 'orbit') { setView('free'); say(L('اسحب لتدوير الكاميرا، وبإصبعين للتقريب', 'Drag to orbit, two fingers to zoom'), 2200); } else say(L('عدت إلى التصويب', 'Back to aiming'), 900); redraw(); };
  const resetCam = () => { rig.current.mode = 'aim'; setOrbit(false); api.current?.resetView(); setView(startView); setCam('angle'); G.current.cam = 'angle'; say(L('أُعيدت الكاميرا', 'Camera reset'), 900); };
  const zoom = (k) => api.current?.zoomBy(k);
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
  const regLeft = isGiant(m.game) && m.variant === 'practice' ? onTable(m).length : null;
  const canAct = phase === 'aim' && !paused && humanTurn();
  const left = online ? Math.max(0, Math.ceil((G.current.deadline - Date.now()) / 1000)) : 0;
  return (
    <div className={'game' + (isGiant(m.game) ? ' g-' + m.game : '')} style={{ background: `radial-gradient(120% 100% at 50% 40%, ${look.arena.a}, ${look.arena.b} 75%)` }}>
      <div className={'stage3d' + (orbit ? ' orbiting' : '')} ref={wrap} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { G.current.drag = null; }}><canvas ref={canvas} /></div>
      <div className="hud-top" dir="ltr">
        {hud ? <div className="goalbox"><b>{cfg.title}</b><small>{goal}</small></div>
          : <PlayerCard m={m} i={0} info={m.players[0]} side="left" active={team(m) === 0} />}
        <div className="center-info">
          {hud ? <><b>{Math.max(0, m.level.limit - m.shots)}</b><small>{L('ضربات باقية', 'shots left')}</small></>
            : <><small>{L(...GAME_NAMES[cfg.game])}</small><b className="turn">{phase === 'think' ? L('يفكر…', 'Thinking…') : online && G.current.seat === m.turn ? L('دورك', 'Your turn') : me.name}{online && phase !== 'over' && <span className="clock"> · {left}</span>}</b>{m.game === 'royalmarble' && <small>{m.royalOpts?.annulus === false ? L('حلقي: إيقاف', 'Annulus off') : L('حلقي: يعمل', 'Annulus on')} · {m.royalOpts?.pockets === false ? L('دون جيوب', 'No pockets') : L('مع جيوب', 'Pockets')}</small>}</>}
        </div>
        {hud || regLeft != null ? <div className={'goalbox' + (hud ? ' right' : '')}><b>{onTable(m).length}</b><small>{L('قطع باقية', 'left')}</small></div>
          : m.players.length > 1 && m.variant !== 'practice' ? <PlayerCard m={m} i={1} info={m.players[1]} side="right" active={team(m) === 1} /> : <div className="pcard ghost" />}
      </div>
      <button className="iconbtn pause" aria-label={L('إيقاف مؤقت', 'Pause')} onClick={() => setPaused(true)}><Icon n="pause" /></button>
      <div className="tools">
        <button className="iconbtn" aria-label={L('تغيير الكاميرا', 'Change camera')} onClick={nextCam}><Icon n="camera" /></button>
        <button className={'iconbtn' + (orbit ? ' on' : '')} aria-pressed={orbit} aria-label={L('تدوير الكاميرا', 'Orbit camera')} onClick={orbitOn}><Icon n="hand" /></button>
        <button className="iconbtn" aria-label={L('ضبط الكاميرا', 'Camera options')} aria-expanded={camOpen} onClick={() => setCamOpen(!camOpen)}><Icon n="target" /></button>
        {canReplay && !online && <button className="iconbtn" aria-label={L('إعادة العرض', 'Replay')} onClick={replay}><Icon n="replay" /></button>}
      </div>
      {camOpen && (
        <div className="campanel panel" role="group" aria-label={L('الكاميرا', 'Camera')}>
          {order.map((c) => <button key={c} className={'btn' + ((c === 'follow' ? cam === 'follow' : cam !== 'follow' && view === c) ? ' gold' : '')} onClick={() => { setCam(c === 'follow' ? 'follow' : 'angle'); G.current.cam = c === 'follow' ? 'follow' : 'angle'; if (c !== 'follow') setView(c); say(c === 'follow' ? L('خلف الضاربة', 'Follow view') : L(...VIEW_LABEL[c]), 900); }}>{c === 'follow' ? L('خلف الضاربة', 'Follow') : L(...VIEW_LABEL[c])}</button>)}
          <button className="btn" onClick={() => zoom(0.85)} aria-label={L('تقريب', 'Zoom in')}>＋ {L('تقريب', 'In')}</button>
          <button className="btn" onClick={() => zoom(1 / 0.85)} aria-label={L('إبعاد', 'Zoom out')}>－ {L('إبعاد', 'Out')}</button>
          <button className="btn" onClick={resetCam}><Icon n="reset" s={22} /> {L('إعادة الضبط', 'Reset')}</button>
        </div>
      )}
      {orbit && <div className="camnote">{L('وضع تدوير الكاميرا: التصويب متوقف حتى تضغط الزر مرة أخرى', 'Camera orbit mode: aiming is paused until you tap the button again')}</div>}
      {banner && <div className="banner" role="status">{banner}</div>}
      {online && !result && (away || !link) && <div className="netnote">{link ? L('انقطع خصمك… ننتظر عودته', 'Opponent disconnected… waiting') : L('انقطع اتصالك… نعيد المحاولة', 'Connection lost… reconnecting')}</div>}
      {online && !result && <button className="iconbtn" style={{ position: 'absolute', top: 92, right: 16, zIndex: 4 }} aria-label={L('رسائل', 'Messages')} onClick={() => setTalk(!talk)}>💬</button>}
      {talk && <div className="presets">{PRESET().map((t, i) => <button key={i} className="btn" onClick={() => { setTalk(false); net.request('chat', { msg: i }).catch(() => {}); say(`💬 ${t}`, 1500); }}>{t}</button>)}</div>}
      {canAct && (
        <>
          <div className="power" dir="ltr">
            <div className="track" ref={powerRef} aria-label={L('قوة الضربة', 'Shot power')} role="slider" aria-valuenow={Math.round(power * 100)}
              onPointerDown={(e) => { try { try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* التقاط اختياري */ } } catch { /* التقاط اختياري */ } G.current.pd = true; powerDrag(e); }} onPointerMove={(e) => G.current.pd && powerDrag(e)}
              onPointerUp={() => { G.current.pd = false; release(); }} onPointerCancel={() => { G.current.pd = false; G.current.power = 0; setPower(0); }}>
              <i style={{ height: power * 100 + '%' }} /><em style={{ top: power * 100 + '%' }} />
            </div>
            <small>{power > 0 ? Math.round(power * 100) + '%' : L('القوة ↓', 'Power ↓')}</small>
          </div>
          {carrom ? (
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
          <p className="hint">{isGiant(m.game) ? L('حرّك المضرب على خطه من الشريط، ثم اسحب للخلف وأفلت. زر اليد يدوّر الكاميرا.', 'Slide the striker along its line, then pull back and release. The hand button orbits the camera.') : isCarrom(m.game) ? L('اختر موضع المضرب من الشريط، ثم اسحب للخلف وأفلت.', 'Pick the striker spot, then pull back and release.') : L('المس الطاولة للتصويب، ثم اسحب شريط القوة للأسفل وأفلت. انقر دائرة الدوران مرتين لتصفيرها.', 'Touch the table to aim, drag the power bar down and release. Double-tap the spin ball to reset.')}<br />{L('لتدوير الكاميرا اضغط زر اليد ثم اسحب. بإصبعين تقرّب وتحرّك. التدوير لا يغيّر اتجاه الضربة.', 'To orbit the camera tap the hand button, then drag. Two fingers zoom and pan. Camera moves never change the shot.')}</p>
          <button className="btn red" onClick={() => onExit(false)}>{cfg.cup || (online && !result) ? L('انسحاب (خسارة)', 'Forfeit') : L('خروج', 'Exit')}</button>
        </div></div>
      )}
      {result && (
        <div className="overlay">
          {(result.won || result.local) && !result.voided && <div className="confetti">{Array.from({ length: 46 }, (_, i) => <span key={i} style={{ left: (i * 37) % 100 + '%', animationDelay: (i % 12) * 0.17 + 's', color: ['#ffd05a', '#ff6a8a', '#6fd8ff', '#7dff9a', '#c99bff'][i % 5] }}>{winGlyphs[i % winGlyphs.length]}</span>)}</div>}
          <div className="panel small result">
            <h2 className="ribbon">{result.local ? L(`فاز ${m.players[result.winner].name}`, `${m.players[result.winner].name} wins`) : result.voided ? L('أُلغيت المباراة', 'Match voided') : result.won ? L('🏆 فوز رائع!', '🏆 You win!') : L('حظاً أوفر', 'Try again')}</h2>
            {result.stars && <div className="stars">{[1, 2, 3].map((s) => <span key={s} className={s <= result.stars ? 'on' : ''}>★</span>)}</div>}
            <p>{L('الضربات', 'Shots')}: <b>{result.shots}</b> · {L('أدخلت', 'Potted')}: <b>{result.pots}</b>{result.regPoints != null && <> · {L(result.won ? 'النقاط' : 'نقاط الفائز', result.won ? 'Points' : "Winner's points")}: <b>{result.regPoints}</b></>}</p>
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
