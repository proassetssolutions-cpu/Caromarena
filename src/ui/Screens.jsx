// الشاشات: الرئيسية، اختيار اللعبة، الرحلة، البطولات
import React, { useState } from 'react';
import { Icon, Trophy } from './icons.jsx';
import { Screen, Avatar, Wallet, XP, Price, Modal } from './Common.jsx';
import { hero, cardCarrom, cardPool } from './art.js';
import { L, tx } from '../i18n.js';
import { today, CUPS, cupState } from '../meta/save.js';
import { REGION_CUPS } from '../meta/world.js';
import { REGIONS } from '../engine/regional.js';
import { ARENAS } from '../meta/catalog.js';
import levels from '../engine/levels.json';

const AI = () => ({ easy: L('سهل', 'Easy'), medium: L('متوسط', 'Medium'), hard: L('صعب', 'Hard'), expert: L('خبير', 'Expert') });

export function Home({ s, go, online }) {
  const gift = s.login.day !== today();
  const nav = [['shop', 'cart', 'المتجر', 'Shop'], ['cups', 'cup', 'البطولات', 'Tournaments'], ['career', 'map', 'المراحل', 'Career'], ['rewards', 'gift', 'المكافآت', 'Rewards'], ['rooms', 'eye', 'القاعات', 'Halls'], online ? ['online', 'globe', 'الأصدقاء', 'Friends'] : ['offline', 'pad', 'دون إنترنت', 'Offline'], ['settings', 'gear', 'الإعدادات', 'Settings']];
  return (
    <main className="home home2" style={{ backgroundImage: `url(${hero})` }}>
      <div className="top" dir="ltr">
        <button className="me" onClick={() => go('profile')} aria-label={L('ملفي', 'My profile')}><Avatar s={s} /><div><b>{s.name || L('اللاعب', 'Player')}</b><XP s={s} /></div></button>
        <Wallet s={s} />
      </div>
      <div className="home-mid">
        <aside className="modepanel">
          <h2>{L('اختر نمط اللعبة', 'Choose your game')}</h2>
          <div className="modecards">
            <button className="modecard classic" style={{ backgroundImage: `url(${cardCarrom})` }} aria-label="الكيرم Carrom" onClick={() => go('setup', { game: 'carrom' })}>
              <b>{L('الكيرم التقليدي', 'Classic Carrom')}</b><small>{L('التجربة الأصلية', 'The original experience')}</small><span className="btn gold sm">{L('العب الآن', 'Play now')}</span>
            </button>
            <button className="modecard regional" aria-label="الكيرم الإقليميRegional Carrom" onClick={() => go('regional')}>
              <b>{L('الكيرم الإقليمي الكبير', 'Regional Giant Carrom')}</b><small>{L('باكستاني · إيراني · كردي · رويال ماربل', 'Pakistani · Iranian · Kurdish · Royal Marble')}</small><span className="btn gold sm">{L('اختر النوع', 'Choose type')}</span>
            </button>
            <button className="modecard pool" style={{ backgroundImage: `url(${cardPool})` }} aria-label={'\u200E8 Ball Pool'} onClick={() => go('setup', { game: '8ball' })}>
              <b>{L('البلياردو', 'Billiards')}</b><small>{'\u200E8-Ball & \u200E9-Ball'}</small><span className="btn gold sm">{L('العب الآن', 'Play now')}</span>
            </button>
          </div>
        </aside>
        <div className="home-center">
          <div className="logo" dir="ltr"><span className="crown">♛</span><h1>ULTIMATE<br />CARROM WORLD</h1><p>Play • Compete • Win</p></div>
          <button className="btn gold big playbig" onClick={() => go('select')}><Icon n="play" /> {L('ابدأ اللعب', 'Play')}</button>
          <small className="credit">{L('إعداد وتطوير: صادق الظاهري', 'Prepared & developed by Sadiq Al-Zahiri')}</small>
        </div>
        <button className="trophycard" onClick={() => go('cups')} aria-label={L('بطولة العالم', 'World championship')}>
          <Trophy s={120} /><b>{L('بطولة العالم', 'World Cup')}</b><small>{L('قريباً', 'Coming soon')}</small>
        </button>
      </div>
      <nav>{nav.map(([id, icon, ar, en]) => <button key={id} onClick={() => go(id)}><Icon n={icon} s={34} /><b>{L(ar, en)}</b><small>{L(en, ar)}</small>{id === 'rewards' && gift && <em>!</em>}</button>)}</nav>
    </main>
  );
}

export function Select({ s, go, offline }) {
  return (
    <Screen title={offline ? L('اللعب دون إنترنت', 'Offline') : L('اختر اللعبة', 'Choose a game')} s={s} onBack={() => go('home')}>
      <div className="games three">
        <button style={{ backgroundImage: `url(${cardCarrom})` }} onClick={() => go('setup', { game: 'carrom' })}><b>{L('الكيرم الكلاسيكي', 'Classic Carrom')}</b><small>{L('اللعبة الأصلية التقليدية', 'The original traditional game')}</small></button>
        <button className="regcard" onClick={() => go('regional')}><b>{L('الكيرم الإقليمي الضخم', 'Regional Giant Carrom')}</b><small>{L('باكستاني · إيراني · كردي', 'Pakistani · Iranian · Kurdish')}</small></button>
        <button style={{ backgroundImage: `url(${cardPool})` }} onClick={() => go('setup', { game: '8ball' })}><b>{L('البلياردو', 'Billiards')}</b><small>{L('Billiards', 'البلياردو')}</small></button>
      </div>
      <h2 className="ribbon sm">{L('أوضاع اللعب', 'Game modes')}</h2>
      <div className="modes">
        <button onClick={() => go('career')}><Icon n="map" s={34} />{L('المراحل', 'Career')}</button>
        <button onClick={() => go('setup', { game: '8ball', opponent: 'friend' })}><Icon n="user" s={34} />{L('لاعبان على هاتف واحد', '2 players, 1 phone')}</button>
        <button onClick={() => go('setup', { game: 'carrom' })}><Icon n="pad" s={34} />{L('ضد الكمبيوتر', 'vs Computer')}</button>
        <button onClick={() => go('regional')}><Icon n="crown" s={34} />{L('الأنماط الإقليمية', 'Regional modes')}</button>
        <button onClick={() => go('rooms')}><Icon n="eye" s={34} />{L('القاعات والبيئات', 'Halls & environments')}</button>
        <button onClick={() => go('cups')}><Icon n="cup" s={34} />{L('البطولات', 'Tournaments')}</button>
      </div>
    </Screen>
  );
}

const Seg = ({ label, value, options, onChange }) => (
  <div className="seg"><span>{label}</span><div role="group" aria-label={label}>{options.map(([v, t]) => <button key={v} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{t}</button>)}</div></div>
);
export function Setup({ s, go, game: initial, opponent, onStart }) {
  const carrom = initial === 'carrom';
  const [o, setO] = useState({ game: initial, variant: 'classic', opp: opponent || 'medium', teams: '1v1' });
  const set = (k) => (v) => setO((x) => ({ ...x, [k]: v }));
  const special = o.variant === 'trick' || o.variant === 'daily' || o.variant === 'practice';
  return (
    <Screen title={carrom ? L('الكيرم', 'Carrom') : L('البلياردو', 'Billiards')} s={s} onBack={() => go('select')}>
      <div className="panel setup">
        {carrom ? <Seg label={L('نوع اللعب', 'Mode')} value={o.variant} onChange={set('variant')} options={[['classic', L('كلاسيكي', 'Classic')], ['freestyle', L('حر (نقاط)', 'Freestyle')], ['discpool', 'Disc Pool'], ['practice', L('تدريب', 'Practice')]]} />
          : <>
            <Seg label={L('اللعبة', 'Game')} value={o.game} onChange={set('game')} options={[['8ball', '\u200E8 Ball'], ['9ball', '\u200E9 Ball']]} />
            <Seg label={L('الطور', 'Mode')} value={o.variant} onChange={set('variant')} options={[['classic', L('مباراة', 'Match')], ['practice', L('تدريب', 'Practice')], ['daily', L('تحدي اليوم', 'Daily challenge')], ['trick', L('ضربات استعراضية', 'Trick shots')]]} />
          </>}
        {!special && <Seg label={L('الخصم', 'Opponent')} value={o.opp} onChange={set('opp')} options={[...Object.entries(AI()), ['friend', L('صديق على نفس الهاتف', 'Friend, same phone')]]} />}
        {!special && carrom && <Seg label={L('الفرق', 'Teams')} value={o.teams} onChange={set('teams')} options={[['1v1', '1 vs 1'], ['2v2', '2 vs 2']]} />}
        {o.variant !== 'trick' && <button className="btn gold big" onClick={() => onStart(o)}><Icon n="play" /> {L('ابدأ المباراة', 'Start match')}</button>}
      </div>
      {o.variant === 'trick' && (
        <div className="trickgrid">{levels.trick.map((l, i) => {
          const open = i === 0 || s.trick[i - 1];
          return <button key={i} disabled={!open} aria-label={L('ضربة ', 'Trick ') + (i + 1)} onClick={() => onStart({ ...o, trick: i })}><b>{open ? i + 1 : <Icon n="lock" s={20} />}</b><small>{'★'.repeat(s.trick[i] || 0)}</small></button>;
        })}</div>
      )}
    </Screen>
  );
}

export const levelReward = (i, boss) => ({ coins: 150 + i * 12 + (boss ? 800 : 0), gems: boss ? 5 : 0, xp: 40 + Math.floor(i / 5) * 4 + (boss ? 60 : 0) });
export function Career({ s, go, onStart, tab: initial }) {
  const [tab, setTab] = useState(initial || 'carrom'), [pick, setPick] = useState(null);
  const done = s.career[tab], list = levels[tab];
  const nextOf = (t) => { const n = levels[t].findIndex((_, i) => !s.career[t][i]); return n < 0 ? 99 : n; };
  const cur = nextOf(tab);
  const [zone, setZone] = useState(Math.floor(cur / 20));
  const change = (t) => { setTab(t); setZone(Math.floor(nextOf(t) / 20)); };
  const arena = ARENAS[zone], unlocked = (i) => i === 0 || done[i - 1] > 0;
  const l = pick != null && list[pick];
  const goal = l && (l.type === 'boss' ? L('اهزم بطل المنطقة في مباراة كاملة', 'Beat the area champion') : { clear: L('أدخل جميع القطع', 'Pot everything'), order: L('اضرب الأصغر رقماً أولاً دائماً', 'Always hit the lowest number first'), bank: L('كل قطعة يجب أن ترتد من الحافة قبل الجيب', 'Every ball must use a cushion'), queen: L('أدخل الملكة وكل الأقراص', 'Queen and all coins') }[l.type]);
  return (
    <Screen title={L('رحلة الأبطال', 'Career')} s={s} onBack={() => go('home')}>
      <div className="tabs">
        {[['carrom', L('الكيرم', 'Carrom')], ['pool', L('البلياردو', 'Billiards')]].map(([id, t]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => change(id)}>{t} <small dir="ltr">★ {Object.values(s.career[id]).reduce((a, b) => a + b, 0)}/300</small></button>)}
      </div>
      <div className="zone" style={{ background: `linear-gradient(150deg, ${arena.a}, ${arena.b})` }}>
        <div className="zone-head">
          <button className="iconbtn" aria-label={L('المنطقة السابقة', 'Previous area')} disabled={!zone} onClick={() => setZone(zone - 1)}><Icon n="right" /></button>
          <h2>{zone + 1}. {tx(arena.name)} {!unlocked(zone * 20) && <Icon n="lock" s={20} />}</h2>
          <button className="iconbtn" aria-label={L('المنطقة التالية', 'Next area')} disabled={zone === 4} onClick={() => setZone(zone + 1)}><Icon n="left" /></button>
        </div>
        <div className="path" dir="ltr">
          {list.slice(zone * 20, zone * 20 + 20).map((lv, k) => {
            const i = zone * 20 + k, open = unlocked(i), row = Math.floor(k / 10);
            return (
              <button key={i} className={'node' + (lv.type === 'boss' ? ' boss' : '') + (i === cur ? ' cur' : '')} disabled={!open} aria-label={L('المرحلة ', 'Level ') + (i + 1)}
                style={{ gridRow: row + 1, gridColumn: (row ? 9 - (k % 10) : k % 10) + 1, transform: `translateY(${Math.sin(k * 1.3) * 14}px)` }} onClick={() => setPick(i)}>
                <b>{open ? (lv.type === 'boss' ? '♛' : i + 1) : <Icon n="lock" s={20} />}</b><small>{'★'.repeat(done[i] || 0)}</small>
              </button>
            );
          })}
        </div>
      </div>
      {pick != null && (
        <Modal onClose={() => setPick(null)}>
          <h2 className="ribbon">{L('المرحلة ', 'Level ')}{pick + 1}</h2>
          <p><b>{goal}</b></p>
          {l.type !== 'boss' && <p>{L('القطع', 'Pieces')}: <b>{l.n}</b> · {L('الحد', 'Limit')}: <b>{l.limit}</b> {L('ضربات', 'shots')}<br /><small>{L(`★★★ عند الإنهاء بعدد ضربات لا يتجاوز: ${l.par}`, `★★★ within ${l.par} shot${l.par > 1 ? 's' : ''}`)}</small></p>}
          {l.type === 'boss' && <p>{L('مستوى الخصم', 'Opponent')}: <b>{AI()[l.ai]}</b></p>}
          <p className="prize">{done[pick] ? L('أُنجزت سابقاً', 'Already completed') : L('المكافأة: ', 'Reward: ')}{!done[pick] && <Price {...levelReward(pick, l.type === 'boss')} />}</p>
          <button className="btn gold big" onClick={() => onStart(tab, pick)}><Icon n="play" /> {L('ابدأ', 'Start')}</button>
          <button className="btn" onClick={() => setPick(null)}>{L('إغلاق', 'Close')}</button>
        </Modal>
      )}
    </Screen>
  );
}

const RIVALS = ['أحمد', 'سارة', 'يوسف', 'مريم', 'خالد', 'هدى', 'عمر', 'ريم'];
export function Cups({ s, go, onEnter, onPlay }) {
  const cups = [...CUPS, ...REGION_CUPS];
  const [open, setOpen] = useState(null), [game, setGame] = useState('8ball'), [msg, setMsg] = useState('');
  const c = CUPS.find((x) => x.id === open), st = c && cupState(s, c);
  return (
    <Screen title={L('البطولات', 'Tournaments')} s={s} onBack={() => go('home')}>
      <div className="cups">
        {cups.map((k) => {
          const v = cupState(s, k);
          return (
            <button key={k.id} style={{ borderColor: k.color }} onClick={() => { setOpen(k.id); setMsg(''); }}>
              <Trophy color={k.color} s={120} /><b>{tx(k.name)}</b>
              <span>{L('الجائزة', 'Prize')} <Price {...k.prize} /></span>
              <small>{v.round != null ? L('جارية — أكملها', 'In progress') : v.runs >= k.runs ? L('انتهت محاولاتك لهذه الفترة', 'Come back later') : k.fee ? <>{L('الدخول', 'Entry')} <Price {...(k.cur === 'gems' ? { gems: k.fee } : { coins: k.fee })} /></> : L('الدخول مجاني', 'Free entry')}</small>
            </button>
          );
        })}
      </div>
      <p className="note">{L('بطولات إقصائية ضد الكمبيوتر من ثلاثة أدوار. بطولات اللاعبين الحقيقيين تأتي مع مرحلة الأونلاين.', 'Three-round knockout vs the computer. Player tournaments come with the online phase.')}</p>
      {c && (
        <Modal onClose={() => setOpen(null)}>
          <h2 className="ribbon">{tx(c.name)}</h2>
          <div className="bracket">{[L('ربع النهائي', 'Quarter-final'), L('نصف النهائي', 'Semi-final'), L('النهائي', 'Final')].map((r, i) => (
            <div key={i} className={st.round === i ? 'on' : st.round > i ? 'done' : ''}><b>{r}</b><span>{RIVALS[(i * 3 + c.id.length) % 8]} · {AI()[c.ai[i]]}</span></div>
          ))}</div>
          {st.round == null ? <>
            <Seg label={L('اللعبة', 'Game')} value={c.region || game} onChange={setGame} options={c.region ? [[c.region, L(REGIONS[c.region].name.ar, REGIONS[c.region].name.en)]] : [['8ball', '\u200E8 Ball'], ['9ball', '\u200E9 Ball'], ['carrom', L('كيرم كلاسيكي', 'Classic carrom')]]} />
            <button className="btn gold" onClick={() => { if (!onEnter(c.id, c.region || game)) setMsg(st.runs >= c.runs ? L('انتهت محاولاتك لهذه الفترة', 'No entries left') : L('رصيدك لا يكفي', 'Not enough balance')); }}>{L('سجّل في البطولة', 'Enter')}</button>
          </> : <button className="btn gold big" onClick={() => onPlay(c, st, RIVALS[(st.round * 3 + c.id.length) % 8], c.region)}><Icon n="play" /> {L('العب هذا الدور', 'Play round')}</button>}
          {msg && <p className="err">{msg}</p>}
          <button className="btn" onClick={() => setOpen(null)}>{L('إغلاق', 'Close')}</button>
        </Modal>
      )}
    </Screen>
  );
}
