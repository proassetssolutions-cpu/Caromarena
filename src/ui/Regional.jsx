// شاشات الكيرم الإقليمي الضخم والأنماط الثلاثة والقاعات. كل زر هنا يشغّل شيئاً فعلياً
import React, { useState } from 'react';
import { Icon, Trophy } from './icons.jsx';
import { Screen, Price, Modal } from './Common.jsx';
import { L, tx } from '../i18n.js';
import { REGIONS, REGION_IDS, RULES } from '../engine/regional.js';
import { TABLES } from '../engine/physics.js';
import { REGION_CUPS, ROOMS, hallOf } from '../meta/world.js';
import { REG_RATING, cupState } from '../meta/save.js';
import { sfx } from '../audio.js';

/* رسم اللوح لكل نمط من أبعاده وتشكيلته الحقيقية: الرخام الباكستاني، الخشب الإيراني، السجادة الكردية */
export function BoardArt({ id, w = 300, h = 190 }) {
  const r = REGIONS[id], k = r.look, T = TABLES[id], R = T.R, rules = RULES[id].layout(T), seatV = r.rules.seat === 'v';
  const pad = 10, top = 8, side = (h - top - pad) / (T.H + R * 4), bw = (T.W + R * 4) * side, bh = (T.H + R * 4) * side, x0 = (w - bw) / 2, y0 = top + (h - top - pad - bh) / 2;
  const X = (v) => x0 + bw / 2 + v * side, Y = (v) => y0 + bh / 2 + v * side, ink = k.ink, line = r.table.ink;
  const coin = (cx, cy, c, rad = R * side) => <circle cx={cx} cy={cy} r={rad} fill={c} stroke={k.rim} strokeWidth="1.2" />;
  const inset = R * side * 2;
  const lines = [0, 1].map((s) => (seatV
    ? <line key={s} x1={X(s ? -T.baseY : T.baseY)} x2={X(s ? -T.baseY : T.baseY)} y1={Y(-T.baseX)} y2={Y(T.baseX)} />
    : <line key={s} x1={X(-T.baseX)} x2={X(T.baseX)} y1={Y(s ? -T.baseY : T.baseY)} y2={Y(s ? -T.baseY : T.baseY)} />));
  const spot = seatV ? [X(T.baseY), Y(0)] : [X(0), Y(T.baseY)];
  return (
    <svg className="boardart" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <pattern id={'m' + id} width="46" height="30" patternUnits="userSpaceOnUse"><rect width="46" height="30" fill={k.face} /><path d="M0 20c12-8 22 6 46-2M8 0c6 10 22 2 30 14" stroke={k.vein} strokeOpacity=".55" fill="none" strokeWidth="1.6" /></pattern>
        <pattern id={'w' + id} width="60" height="12" patternUnits="userSpaceOnUse"><rect width="60" height="12" fill={k.face} /><path d="M0 6c15-4 45 4 60 0" stroke={k.vein} strokeOpacity=".6" fill="none" /></pattern>
      </defs>
      <rect x={x0 - 6} y={y0 - 6} width={bw + 12} height={bh + 12} rx="6" fill={k.frame} stroke={k.rim} strokeWidth="2" />
      <rect x={x0} y={y0} width={bw} height={bh} rx="2" fill={r.style === 'marble' ? `url(#m${id})` : r.style === 'wood' ? `url(#w${id})` : k.face} />
      <g stroke={ink} strokeWidth="1.3" fill="none" opacity=".95">
        {line === 'frame' && <rect x={x0 + inset} y={y0 + inset} width={bw - inset * 2} height={bh - inset * 2} />}
        {line === 'diamond' && <polygon points={`${x0 + inset},${y0 + bh / 2} ${x0 + bw / 2},${y0 + inset} ${x0 + bw - inset},${y0 + bh / 2} ${x0 + bw / 2},${y0 + bh - inset}`} />}
        {line === 'carpet' && <><rect x={x0 + inset * 0.5} y={y0 + inset * 0.5} width={bw - inset} height={bh - inset} /><circle cx={x0 + bw / 2} cy={y0 + bh / 2} r={R * side * 5.6} /></>}
        {line === 'royal' && <>
          <line x1={x0 + bw / 3} x2={x0 + bw / 3} y1={y0} y2={y0 + bh} stroke="rgba(3,14,9,.55)" strokeWidth="1.6" />
          <line x1={x0 + bw * 2 / 3} x2={x0 + bw * 2 / 3} y1={y0} y2={y0 + bh} stroke="rgba(3,14,9,.55)" strokeWidth="1.6" />
          <line x1={x0} x2={x0 + bw} y1={y0 + bh / 2} y2={y0 + bh / 2} stroke="rgba(3,14,9,.55)" strokeWidth="1.6" />
          <rect x={x0 + inset * 0.52} y={y0 + inset * 0.52} width={bw - inset * 1.04} height={bh - inset * 1.04} />
          <rect x={x0 + inset * 0.92} y={y0 + inset * 0.92} width={bw - inset * 1.84} height={bh - inset * 1.84} />
          <line x1={x0 + inset * 0.92} y1={y0 + inset * 0.92} x2={x0 + bw / 2 + R * side * 1.5} y2={y0 + bh / 2 + R * side * 1.5} />
          <line x1={x0 + bw - inset * 0.92} y1={y0 + inset * 0.92} x2={x0 + bw / 2 - R * side * 1.5} y2={y0 + bh / 2 + R * side * 1.5} />
          <line x1={x0 + inset * 0.92} y1={y0 + bh - inset * 0.92} x2={x0 + bw / 2 + R * side * 1.5} y2={y0 + bh / 2 - R * side * 1.5} />
          <line x1={x0 + bw - inset * 0.92} y1={y0 + bh - inset * 0.92} x2={x0 + bw / 2 - R * side * 1.5} y2={y0 + bh / 2 - R * side * 1.5} />
          <circle cx={x0 + bw / 2} cy={y0 + bh / 2} r={R * side * 3.1} />
          <circle cx={x0 + bw / 2} cy={y0 + bh / 2} r={R * side * 1.55} />
        </>}
        {lines}
      </g>
      {T.pockets.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={p.r * side} fill="#050403" stroke={k.rim} strokeWidth="1.4" />)}
      {rules.map((c, i) => <React.Fragment key={i}>{coin(X(c.x), Y(c.y), k[c.kind])}</React.Fragment>)}
      {id === 'royalmarble'
        ? <circle cx={spot[0]} cy={spot[1]} r={T.strikerR * side} fill="none" stroke="#a51fb8" strokeWidth={1.7 * side} />
        : <circle cx={spot[0]} cy={spot[1]} r={T.strikerR * side} fill={k.stri} stroke={k.striRing} strokeWidth="2" />}
    </svg>
  );
}

const MODES = () => [['classic', L('مباراة ضد الكمبيوتر', 'Match vs computer')], ['practice', L('تدريب حر', 'Free practice')]];

export function Regional({ s, go, set, view, game: regionId, onStart, onCup, onEnter }) {
  const [info, setInfo] = useState(null);
  const back = () => go(view === 'one' ? 'regional' : 'home');
  if (view === 'list') {
    return (
      <Screen title={L('الكيرم الإقليمي الضخم', 'Regional Giant Carrom')} s={s} onBack={() => go('home')} className="regional">
        <p className="lead">{L('أنماط مستقلة — باكستاني وإيراني وكردي ورويال ماربل — لكلٍّ منها لوح بقياسه وقطعه وقواعده. الكيرم الكلاسيكي يبقى كما هو في قسمه الخاص.', 'Independent modes — Pakistani, Iranian, Kurdish and Royal Marble — each with its own board, pieces and rules. Classic carrom stays untouched in its own section.')}</p>
        <div className="regcards">
          {REGION_IDS.map((id) => {
            const r = REGIONS[id], st = s.regStats[id] || { w: 0, l: 0, games: 0 };
            return (
              <button key={id} className="regcard" aria-label={tx(r.name)} onClick={() => go('region', { game: id })} style={{ '--c': r.emblem }}>
                <BoardArt id={id} />
                <b>{tx(r.name)}</b>
                <span>{tx(r.about)}</span>
                <small>{L('فوز', 'Won')} {st.w} · {L('خسارة', 'Lost')} {st.l} · {L('تصنيف محلي', 'Local rating')} <b dir="ltr">{REG_RATING(st.w, st.l)}</b></small>
                <em>{L('ادخل', 'Enter')} ◀</em>
              </button>
            );
          })}
        </div>
      </Screen>
    );
  }
  if (view === 'rooms') return <Rooms s={s} go={go} set={set} />;
  /* شاشة نمط واحد: الوصف والقواعد واللعب والبطولة */
  const r = REGIONS[regionId], st = s.regStats[regionId] || { w: 0, l: 0, games: 0, best: 0 }, cup = REGION_CUPS.find((c) => c.region === regionId), cs = cupState(s, cup);
  return <One s={s} go={go} region={r} st={st} cup={cup} cs={cs} onStart={onStart} onCup={onCup} onEnter={onEnter} back={back} info={info} setInfo={setInfo} />;
}

function One({ s, go, region: r, st, cup, cs, onStart, onCup, onEnter, back, info, setInfo }) {
  const [o, setO] = useState({ variant: 'classic', opp: 'medium' });
  const setK = (k) => (v) => setO((x) => ({ ...x, [k]: v }));
  const room = hallOf(r.id);
  return (
    <Screen title={tx(r.name)} s={s} onBack={back} className="regionone">
      <div className="regcols">
        <div className="panel reginfo" style={{ '--c': r.emblem }}>
          <BoardArt id={r.id} w={380} h={220} />
          <h3>{L('اللوح والقطع', 'Board & pieces')}</h3>
          <p>{tx(r.dimensions)}</p>
          <p>{tx(r.pieces)}</p>
          <button className="btn" onClick={() => setInfo(true)}><Icon n="book" s={24} /> {L('القواعد كاملة', 'Full rules')}</button>
          <div className="numbers small">{[[L('فوز', 'Won'), st.w], [L('خسارة', 'Lost'), st.l], [L('أفضل نقاط', 'Best points'), st.best || '—'], [L('تصنيف محلي', 'Local rating'), REG_RATING(st.w, st.l)]].map(([a, b]) => <div key={a}><small>{a}</small><b dir="ltr">{b}</b></div>)}</div>
        </div>
        <div className="panel setup regplay">
          <Seg2 label={L('نوع اللعب', 'Mode')} value={o.variant} onChange={setK('variant')} options={MODES()} />
          {o.variant !== 'practice' && <Seg2 label={L('الخصم', 'Opponent')} value={o.opp} onChange={setK('opp')} options={[['easy', L('سهل', 'Easy')], ['medium', L('متوسط', 'Medium')], ['hard', L('صعب', 'Hard')], ['expert', L('خبير', 'Expert')], ['friend', L('صديق على نفس الهاتف', 'Friend, same phone')]]} />}
          {r.id === 'royalmarble' && <Seg2 label={L('الفيزياء الحلقية للمضرب', 'Ring annulus physics')} value={o.annulus === false ? 'off' : 'on'} onChange={(v) => setO((x) => ({ ...x, annulus: v === 'on' }))} options={[['on', L('مفعّلة (حلقة مفتوحة)', 'On (open ring)')], ['off', L('إيقاف', 'Off')]]} />}
          {r.id === 'royalmarble' && o.variant === 'practice' && <Seg2 label={L('الجيوب', 'Pockets')} value={o.pockets === false ? 'off' : 'on'} onChange={(v) => setO((x) => ({ ...x, pockets: v === 'on' }))} options={[['on', L('مع جيوب', 'With pockets')], ['off', L('دون جيوب (تدريب حر)', 'No pockets (practice)')]]} />}
          {r.id === 'royalmarble' && o.variant !== 'practice' && <p className="hint">{L('الجيوب مفعّلة في المباريات (الفوز بإدخال الأقراص)؛ خيار «دون جيوب» متاح في التدريب الحر كساحة رماية.', 'Pockets are enabled in matches (you win by pocketing); the no-pockets option is in free practice as a shooting sandbox.')}</p>}
          <button className="btn gold big" onClick={() => onStart(r.id, o)}><Icon n="play" /> {L('ابدأ المباراة', 'Start match')}</button>
          <div className="hallrow"><span>{L('القاعة', 'Hall')}: <b>{tx(room.name)}</b></span><button className="btn" onClick={() => go('rooms')}>{L('تغيير', 'Change')}</button></div>
          <div className="cupbox" style={{ borderColor: cup.color }}>
            <Trophy color={cup.color} s={64} />
            <div><b>{tx(cup.name)}</b><small>{L('ثلاثة أدوار ضد الكمبيوتر · الجائزة', 'Three rounds vs computer · Prize')} <Price {...cup.prize} /></small></div>
            {cs.round != null
              ? <button className="btn gold" onClick={() => onCup(cup, cs.round, L('خصم البطولة', 'Cup rival'))}>{L('العب الدور', 'Play round')} {cs.round + 1}/3</button>
              : <button className="btn" onClick={() => { if (!onEnter(cup)) sfx('error'); }}>{L('اشترك', 'Enter')} <Price coins={cup.fee} /></button>}
          </div>
        </div>
      </div>
      {info && (
        <Modal onClose={() => setInfo(null)}>
          <h2 className="ribbon">{L('قواعد ', 'Rules: ')}{tx(r.short)}</h2>
          <ol className="rules">{r.rulesText.map((x, i) => <li key={i}>{tx(x)}</li>)}</ol>
          <p className="hint">{r.id === 'royalmarble'
            ? L('قواعد رويال ماربل النهائية المعتمدة من المالك: الأبعاد والتشكيلة والفيزياء الحلقية كما في النموذج المعتمد.', 'Royal Marble final rules approved by the owner: dimensions, layout and annulus physics as in the approved prototype.')
            : L('هذه القواعد مقترحة لأن الوثيقة لم تذكر القواعد الفعلية. أخبرني بالقواعد الصحيحة وسأعدّلها في مكان واحد.', 'These rules are proposals because the document did not state the real ones. Tell me the correct rules and I will change them in one place.')}</p>
          <button className="btn gold" onClick={() => setInfo(null)}>{L('فهمت', 'Got it')}</button>
        </Modal>
      )}
    </Screen>
  );
}
const Seg2 = ({ label, value, onChange, options }) => (
  <div className="seg"><span>{label}</span><div role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div></div>
);

/* القاعات: تُختار مستقلة لكل فئة. أربع قاعات مجانية، والبقية تُفتح بالعملات */
function Rooms({ s, go, set }) {
  const [cat, setCat] = useState('regional'), [msg, setMsg] = useState('');
  const owned = s.roomsOwned, price = (i) => 4000 + i * 2500;
  const choose = (id) => {
    const i = ROOMS.findIndex((r) => r.id === id);
    if (!owned.includes(id)) {
      const p = price(i);
      if (s.coins < p) { sfx('error'); return setMsg(L('رصيدك لا يكفي لفتح هذه القاعة', 'Not enough coins to unlock this hall')); }
      sfx('coin');
      const n = { ...s, coins: s.coins - p, roomsOwned: [...owned, id] };
      set({ ...n, room: { ...n.room, [cat]: id } }); setMsg(L('✓ فُتحت القاعة واختيرت', '✓ Hall unlocked and selected'));
      return;
    }
    sfx('click'); set({ ...s, room: { ...s.room, [cat]: id } }); setMsg('');
  };
  const cur = s.room[cat] || (cat === 'regional' ? 'auto' : '');
  return (
    <Screen title={L('القاعات والبيئات', 'Halls & environments')} s={s} onBack={() => go('home')} className="rooms">
      <div className="tabs">{[['regional', L('الأنماط الإقليمية', 'Regional modes')], ['carrom', L('الكيرم الكلاسيكي', 'Classic carrom')], ['pool', L('البلياردو', 'Billiards')]].map(([id, t]) => <button key={id} className={cat === id ? 'on' : ''} aria-pressed={cat === id} onClick={() => { setCat(id); setMsg(''); }}>{t}</button>)}</div>
      {cat !== 'regional' && <p className="lead">{L('بلا اختيار: الإضاءة الافتراضية الحالية. اختيار قاعة يضيف جدراناً وأرضية وإضاءة حول الطاولة.', 'No selection: the current default lighting. Picking a hall adds walls, a floor and lighting around the table.')}</p>}
      <div className="roomgrid">
        {cat !== 'regional' && <button className={'roomcard plain' + (!cur ? ' on' : '')} aria-pressed={!cur} aria-label={L('الافتراضية', 'Default')} onClick={() => { set({ ...s, room: { ...s.room, [cat]: null } }); }}><div /><b>{L('الافتراضية', 'Default')}</b><small>{L('إضاءة بسيطة', 'Simple lighting')}</small></button>}
        {cat === 'regional' && <button className={'roomcard plain' + (cur === 'auto' ? ' on' : '')} aria-pressed={cur === 'auto'} aria-label={L('قاعة كل نمط', 'Each mode’s own hall')} onClick={() => { set({ ...s, room: { ...s.room, regional: 'auto' } }); }}><div /><b>{L('قاعة كل نمط', 'Each mode’s own hall')}</b><small>{L('تلقائي', 'Automatic')}</small></button>}
        {ROOMS.map((r, i) => {
          const has = owned.includes(r.id), on = cur === r.id;
          return (
            <button key={r.id} className={'roomcard' + (on ? ' on' : '')} aria-pressed={on} aria-label={tx(r.name)} onClick={() => choose(r.id)}>
              <div style={{ background: `radial-gradient(90% 100% at 50% 0%, ${r.a}, ${r.b} 80%)` }}><i style={{ background: r.wall }} /><em style={{ background: r.floor }} /></div>
              <b>{tx(r.name)}</b>
              <small>{on ? L('✓ مختارة', '✓ Selected') : has ? L('اختر', 'Choose') : <Price coins={price(i)} />}</small>
            </button>
          );
        })}
      </div>
      {msg && <p className="err" role="status">{msg}</p>}
    </Screen>
  );
}
