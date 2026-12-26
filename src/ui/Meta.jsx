// المتجر، المكافآت، الملف الشخصي، الإعدادات
import React, { useState } from 'react';
import { Coin, Gem, Badge } from './icons.jsx';
import { Screen, Avatar, XP, Price, Modal } from './Common.jsx';
import { AV } from './art.js';
import { L, tx, num } from '../i18n.js';
import * as S from '../meta/save.js';
import { SHOP, STATS, RARITY, byId, CUES, STRIKERS } from '../meta/catalog.js';
import { ballTexture } from '../three/view.js';
import { sfx } from '../audio.js';
import { LIGHTINGS } from '../meta/world.js';

const balls = {};
const ballImg = (n, mode) => (balls[n + mode] ||= ballTexture(n, mode).image.toDataURL());
export function Preview({ kind, it, big }) {
  const w = big ? 300 : 112, h = big ? 120 : 76;
  if (kind === 'cue') return <svg className="pv" width={w} height={h} viewBox="0 0 120 60"><g transform="rotate(-24 60 30)"><path d="M2 29.3 80 27.5v5L2 30.7z" fill={it.shaft} /><rect x="2" y="29.2" width="3" height="1.6" fill="#3a7bd5" /><rect x="80" y="27.5" width="34" height="5" fill={it.wrap} /><rect x="79" y="27.4" width="3" height="5.2" fill={it.ring} /><rect x="96" y="27.3" width="2" height="5.4" fill={it.ring} /><rect x="112" y="27" width="6" height="6" rx="2" fill="#1a1210" /></g></svg>;
  if (kind === 'striker') return <svg className="pv" width={h} height={h} viewBox="0 0 60 60"><circle cx="30" cy="30" r="27" fill={it.main} stroke={it.ring} strokeWidth="3" /><circle cx="30" cy="30" r="18" fill="none" stroke={it.ring} strokeWidth="2" /><polygon points={Array.from({ length: it.points * 2 }, (_, i) => { const a = (i / it.points) * Math.PI, r = i % 2 ? 5 : 14; return `${30 + Math.cos(a) * r},${30 + Math.sin(a) * r}`; }).join(' ')} fill={it.ring} /></svg>;
  if (kind === 'ptable') return <svg className="pv" width={w} height={h} viewBox="0 0 120 70"><rect x="4" y="6" width="112" height="58" rx="8" fill={it.wood} /><rect x="13" y="15" width="94" height="40" rx="2" fill={it.felt} />{[13, 60, 107].flatMap((x) => [15, 55].map((y) => <circle key={x + '-' + y} cx={x} cy={y} r="4" fill="#000" />))}</svg>;
  if (kind === 'board') return <svg className="pv" width={h} height={h} viewBox="0 0 70 70"><rect x="2" y="2" width="66" height="66" rx="6" fill={it.frame} /><rect x="9" y="9" width="52" height="52" fill={it.face} /><circle cx="35" cy="35" r="10" fill="none" stroke="#5a2a10" strokeWidth="1.5" />{[14, 56].flatMap((x) => [14, 56].map((y) => <circle key={x + '-' + y} cx={x} cy={y} r="3.5" fill="#000" />))}</svg>;
  if (kind === 'balls') return <span className="pv row2">{[1, 3, 6, 12].map((n) => <i key={n} className="ballpv" style={{ backgroundImage: `url(${ballImg(n, it.tint)})`, width: big ? 56 : 22, height: big ? 56 : 22 }} />)}</span>;
  if (kind === 'coins') return <svg className="pv" width={w} height={h} viewBox="0 0 90 40">{[['w', 18], ['q', 45], ['b', 72]].map(([k, x]) => <g key={k}><circle cx={x} cy="20" r="13" fill={it[k]} stroke="#e2b060" /><circle cx={x} cy="20" r="7" fill="none" stroke="#c99a50" /></g>)}</svg>;
  if (kind === 'effect') return <svg className="pv" width={w} height={h} viewBox="0 0 100 40">{it.color ? Array.from({ length: 7 }, (_, i) => <circle key={i} cx={14 + i * 10} cy="20" r={2 + i} fill={it.color} opacity={0.2 + i * 0.11} />) : null}<circle cx="80" cy="20" r="11" fill="#f6f1e4" /></svg>;
  if (kind === 'winfx') return <span className="pv" style={{ fontSize: big ? 46 : 28, lineHeight: 1.6 }}>{it.glyph.join(' ')}</span>;
  if (kind === 'avatar') return <img className="pv round" src={AV[it.img]} alt="" style={{ width: h, height: h }} />;
  return <span className="pv frame" style={{ borderColor: it.color, width: h - 8, height: h - 8 }} />;
}

const TABS = [['cue', 'العصي', 'Cues'], ['striker', 'المضارب', 'Strikers'], ['ptable', 'طاولات البلياردو', 'Pool tables'], ['board', 'ألواح الكيرم', 'Boards'], ['balls', 'الكرات', 'Balls'], ['coins', 'الأقراص', 'Coins'], ['effect', 'مؤثرات الضربة', 'Shot effects'], ['winfx', 'احتفال الفوز', 'Win effects'], ['avatar', 'الصور', 'Avatars'], ['frame', 'الإطارات', 'Frames']];
export function Shop({ s, go, set }) {
  const [tab, setTab] = useState('cue'), [sel, setSel] = useState(null), [msg, setMsg] = useState('');
  const list = SHOP[tab], equipped = tab === 'avatar' || tab === 'frame' ? s[tab] : s.use[tab];
  const it = byId(list, sel || equipped), owned = s.owned[tab].includes(it.id), level = S.levelOf(s.xp).level;
  const upg = tab === 'cue' || tab === 'striker';
  const stat = (k) => (it.base?.[k] || 0) + (s.upgrades[it.id]?.[k] || 0);
  const act = () => {
    const n = S.buy(s, tab, it.id);
    if (!n) { sfx('error'); return setMsg(level < it.level ? L(`يُفتح في المستوى ${it.level}`, `Unlocks at level ${it.level}`) : L('رصيدك لا يكفي', 'Not enough balance')); }
    sfx(owned ? 'click' : 'coin'); set(n); setMsg(owned ? '' : L('✓ أصبح لك وتم تجهيزه', '✓ Purchased and equipped'));
  };
  return (
    <Screen title={L('المتجر', 'Shop')} s={s} onBack={() => go('home')}>
      <div className="tabs scroll">{TABS.map(([id, ar, en]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setSel(null); setMsg(''); }}>{L(ar, en)}</button>)}</div>
      <div className="shop">
        <div className="items">{list.map((x) => (
          <button key={x.id} className={'item r' + x.rarity + (x.id === it.id ? ' on' : '')} aria-label={tx(x.name)} onClick={() => { setSel(x.id); setMsg(''); }}>
            <Preview kind={tab} it={x} /><small>{tx(x.name)}</small>
            {equipped === x.id ? <em>✓ {L('مستخدم', 'Equipped')}</em> : s.owned[tab].includes(x.id) ? <em>{L('تملكه', 'Owned')}</em> : <Price coins={x.price} gems={x.gems} />}
          </button>
        ))}</div>
        <aside className="panel">
          <h3>{tx(it.name)}</h3><small className={'rar r' + it.rarity}>{tx(RARITY[it.rarity])}</small>
          <Preview kind={tab} it={it} big />
          {upg && <div className="stats">{STATS.map(([k, name]) => {
            const n = s.upgrades[it.id]?.[k] || 0, full = n >= S.MAX_UP || stat(k) >= 8;
            return (
              <div key={k}><span>{tx(name)}</span><i><b style={{ width: (stat(k) / 8) * 100 + '%' }} /></i>
                {owned && <button disabled={full} aria-label={L('طوّر ', 'Upgrade ') + tx(name)} onClick={() => { const u = S.upgrade(s, it.id, k); if (u) { set(u); sfx('coin'); setMsg(''); } else { sfx('error'); setMsg(L('العملات لا تكفي للتطوير', 'Not enough coins')); } }}>{full ? '✓' : <>+ <Coin s={14} />{num(S.upCost(n))}</>}</button>}
              </div>
            );
          })}</div>}
          <button className={'btn ' + (owned ? 'gold' : 'green')} disabled={equipped === it.id} onClick={act}>{equipped === it.id ? L('مستخدم حالياً', 'In use') : owned ? L('استخدم', 'Equip') : <>{L('شراء', 'Buy')} <Price coins={it.price} gems={it.gems} /></>}</button>
          {!owned && level < it.level && <p className="note">{L(`يتطلب المستوى ${it.level}`, `Requires level ${it.level}`)}</p>}
          {msg && <p className="note" role="status">{msg}</p>}
          {upg && <p className="hint">{L('التطوير محدود عمداً: القوة +٨٪ كحد أقصى، والباقي خطوط إرشاد أطول ودوران أقوى. لا شراء بمال حقيقي.', 'Upgrades are capped (power +8% max). No real-money purchases.')}</p>}
        </aside>
      </div>
    </Screen>
  );
}

export function Rewards({ s, go, set }) {
  const [tab, setTab] = useState('daily'), [prize, setPrize] = useState(null);
  const day = S.today(), claimed = s.login.day === day;
  const streak = claimed ? s.login.streak : s.login.day === S.today(new Date(Date.now() - 864e5)) ? s.login.streak : 0;
  const at = claimed ? (streak - 1) % 7 : streak % 7;
  const m = S.refresh(s);
  const give = (state, p, sound = 'coin') => { sfx(sound); set(state); setPrize(p); };
  const items = (p) => <>{p.coins ? <span><Coin />{num(p.coins)}</span> : null}{p.gems ? <span><Gem />{num(p.gems)}</span> : null}</>;
  const gear = prize?.item && byId(prize.item.kind === 'cue' ? CUES : STRIKERS, prize.item.id);
  return (
    <Screen title={L('المكافآت', 'Rewards')} s={s} onBack={() => go('home')}>
      <div className="tabs">{[['daily', 'اليومية', 'Daily'], ['missions', 'المهام', 'Missions'], ['chests', 'الصناديق', 'Chests'], ['ach', 'الإنجازات', 'Achievements']].map(([id, ar, en]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{L(ar, en)}</button>)}</div>
      {tab === 'daily' && <>
        <div className="week">{S.DAILY.map((p, i) => <div key={i} className={(i < at || (claimed && i === at) ? 'got' : '') + (i === at && !claimed ? ' now' : '')}><b>{L('اليوم ', 'Day ')}{i + 1}</b><span className="ico">{i === 6 ? '🎁' : p.gems ? <Gem s={46} /> : <Coin s={46} />}</span><div className="price col">{items(p)}</div></div>)}</div>
        <button className="btn gold big center" disabled={claimed} onClick={() => { const r = S.claimDaily(s); if (r) give(r.s, r.prize); }}>{claimed ? L('عد غداً', 'Come back tomorrow') : L('استلام', 'Claim')}</button>
      </>}
      {tab === 'missions' && <div className="list">{['d', 'w'].map((p) => (
        <section key={p}><h3>{p === 'd' ? L('مهام اليوم', 'Daily missions') : L('مهام الأسبوع', 'Weekly missions')}</h3>{S.MISSIONS[p].map(([key, goal, rw, ar, en]) => {
          const have = Math.min(goal, m.missions[p][key] || 0), id = p + key, done = m.missions.claimed[id];
          return <div className="row" key={id}><b>{L(ar, en)}</b><i><u style={{ width: (have / goal) * 100 + '%' }} /></i><small dir="ltr">{have}/{goal}</small><span className="price">{items(rw)}</span>
            <button className="btn gold" disabled={done || have < goal} onClick={() => give({ ...S.reward(m, rw)[0], missions: { ...m.missions, claimed: { ...m.missions.claimed, [id]: true } } }, rw)}>{done ? '✓' : L('استلم', 'Claim')}</button></div>;
        })}</section>
      ))}</div>}
      {tab === 'chests' && <div className="chests">{S.CHESTS.map((c, i) => {
        const used = c.id === 'free' && s.chest.day === day;
        return <div key={c.id} className={'c' + i}><span className="box">🎁</span><b>{tx(c.name)}</b><small>{num(c.coins[0])}–{num(c.coins[1])} <Coin s={14} />{c.item ? <><br />{c.item === 1 ? L('+ أداة إن بقي ما لا تملكه', '+ item if any left') : L('فرصة أداة ٢٥٪', '25% item chance')}</> : null}</small>
          <button className="btn gold" disabled={used} onClick={() => { const r = S.openChest(s, c.id); if (r) give(r.s, r.prize, 'chest'); else { sfx('error'); setPrize({ fail: true }); } }}>{used ? L('غداً', 'Tomorrow') : c.price ? <>{L('افتح', 'Open')} <Price {...(c.cur === 'gems' ? { gems: c.price } : { coins: c.price })} /></> : L('افتح مجاناً', 'Open free')}</button></div>;
      })}</div>}
      {tab === 'ach' && <div className="list">{S.ACHIEVEMENTS.map(([id, icon, ar, en, val, goal, rw]) => {
        const have = Math.min(goal, val(s));
        return <div className="row" key={id}><span className="ico">{icon}</span><b>{L(ar, en)}</b><i><u style={{ width: (have / goal) * 100 + '%' }} /></i><small dir="ltr">{have}/{goal}</small><span className="price">{items(rw)}</span>
          <button className="btn gold" disabled={s.ach[id] || have < goal} onClick={() => give({ ...S.reward(s, rw)[0], ach: { ...s.ach, [id]: true } }, rw)}>{s.ach[id] ? '✓' : L('استلم', 'Claim')}</button></div>;
      })}</div>}
      {prize && <Modal onClose={() => setPrize(null)}>
        <h2 className="ribbon">{prize.fail ? L('رصيدك لا يكفي', 'Not enough balance') : L('مبروك! 🎉', 'Congratulations! 🎉')}</h2>
        {!prize.fail && <><div className="prizebig price">{items(prize)}</div>{gear && <><Preview kind={prize.item.kind} it={gear} big /><p><b>{tx(gear.name)}</b></p></>}</>}
        <button className="btn gold" onClick={() => setPrize(null)}>{L('حسناً', 'OK')}</button>
      </Modal>}
    </Screen>
  );
}

export function Profile({ s, go, set }) {
  const tier = S.tierOf(s.trophies), total = s.wins + s.losses;
  return (
    <Screen title={L('ملفي الشخصي', 'My profile')} s={s} onBack={() => go('home')}>
      <div className="profile">
        <div className="panel card">
          <Avatar s={s} size={150} />
          <input aria-label={L('اسمك', 'Your name')} value={s.name} maxLength={14} placeholder={L('اكتب اسمك', 'Your name')} onChange={(e) => set({ ...s, name: e.target.value })} />
          <XP s={s} />
          <div className="pick">{s.owned.avatar.map((id) => <button key={id} className={id === s.avatar ? 'on' : ''} aria-label={'avatar ' + id} onClick={() => set({ ...s, avatar: id })}><img src={AV[+id.slice(2)]} alt="" /></button>)}</div>
          <button className="btn" onClick={() => go('shop')}>{L('صور وإطارات في المتجر', 'More in the shop')}</button>
        </div>
        <div className="right">
          <div className="numbers">{[[L('الانتصارات', 'Wins'), s.wins], [L('الهزائم', 'Losses'), s.losses], [L('نسبة الفوز', 'Win rate'), total ? Math.round((s.wins / total) * 100) + '%' : '—'], [L('الكؤوس', 'Trophies'), s.trophies], [L('نجوم المراحل', 'Stars'), S.stars(s)], [L('العصي والمضارب', 'Cues & strikers'), s.owned.cue.length + s.owned.striker.length]].map(([a, b]) => <div key={a}><small>{a}</small><b dir="ltr">{b}</b></div>)}</div>
          <div className="tiers" dir="ltr">{S.TIERS.map((t) => <div key={t.min} className={t.min === tier.min ? 'on' : ''}><Badge color={t.color} on={s.trophies >= t.min} /><b>{tx(t.name)}</b><small>{t.min}+</small></div>)}</div>
          <h3>{L('سجل المباريات', 'Match history')}</h3>
          <div className="history">{s.history.length ? s.history.map((h, i) => <div key={i} className={h.won ? 'w' : 'l'}><b>{h.won ? L('فوز', 'Win') : L('خسارة', 'Loss')}</b><span>{h.what}</span><small dir="ltr">{h.date}</small></div>) : <p className="note">{L('لم تلعب أي مباراة بعد', 'No matches yet')}</p>}</div>
        </div>
      </div>
    </Screen>
  );
}

export function SettingsPanel({ s, set, onClose, go = () => {} }) {
  const o = s.settings, put = (k, v) => set({ ...s, settings: { ...o, [k]: v } });
  const [sure, setSure] = useState(false);
  return (
    <Modal onClose={onClose}>
      <h2 className="ribbon">{L('الإعدادات', 'Settings')}</h2>
      {[['music', '🎵', 'الموسيقى', 'Music'], ['sfx', '🔊', 'المؤثرات', 'Effects']].map(([k, i, ar, en]) => <label key={k} className="slider"><span>{i} {L(ar, en)}</span><input type="range" min="0" max="1" step="0.05" dir="ltr" value={o[k]} aria-label={L(ar, en)} onChange={(e) => put(k, +e.target.value)} /></label>)}
      <label className="slider"><span>🖼 {L('الرسوميات', 'Graphics')}</span><select value={o.quality} onChange={(e) => put('quality', e.target.value)}><option value="low">{L('منخفضة (أسرع، أقل استهلاكاً للبطارية)', 'Low (fastest, least battery)')}</option><option value="medium">{L('متوسطة', 'Medium')}</option><option value="high">{L('عالية', 'High')}</option><option value="ultra">{L('فائقة', 'Ultra')}</option></select></label>
      <label className="slider"><span>💡 {L('الإضاءة', 'Lighting')}</span><select value={o.lighting || 'warm'} aria-label={L('الإضاءة', 'Lighting')} onChange={(e) => put('lighting', e.target.value)}>{LIGHTINGS.map((l) => <option key={l.id} value={l.id}>{L(l.name.ar, l.name.en)}</option>)}</select></label>
      <label className="slider"><span>🎥 {L('الكاميرا عند بدء المباراة', 'Camera at match start')}</span><select value={o.cam || 'auto'} aria-label={L('الكاميرا عند بدء المباراة', 'Camera at match start')} onChange={(e) => put('cam', e.target.value)}><option value="auto">{L('تلقائي: منظور الجلوس في الأنماط الإقليمية', 'Auto: seated view for regional modes')}</option><option value="seated">{L('منظور الجلوس دائماً', 'Always seated')}</option><option value="angle">{L('مائلة دائماً', 'Always angled')}</option></select></label>
      <label className="slider"><span>🖐 {L('حساسية الكاميرا', 'Camera sensitivity')}</span><input type="range" min="0.4" max="2" step="0.1" dir="ltr" value={o.camSens ?? 1} aria-label={L('حساسية الكاميرا', 'Camera sensitivity')} onChange={(e) => put('camSens', +e.target.value)} /></label>
      <label className="slider"><span>✨ {L('مساعدة التصويب (خط المسار)', 'Aiming help (trajectory line)')}</span><input type="checkbox" checked={o.assist !== false} aria-label={L('مساعدة التصويب', 'Aiming help')} onChange={(e) => put('assist', e.target.checked)} /></label>
      <label className="slider"><span>📳 {L('اهتزاز خفيف عند الضرب', 'Light vibration on shots')}</span><input type="checkbox" checked={o.haptics !== false} aria-label={L('الاهتزاز', 'Vibration')} onChange={(e) => put('haptics', e.target.checked)} /></label>
      <label className="slider"><span>🧑 {L('إظهار الخصم في المشهد', 'Show opponent in the scene')}</span><input type="checkbox" checked={o.opponent !== false} aria-label={L('إظهار الخصم', 'Show opponent')} onChange={(e) => put('opponent', e.target.checked)} /></label>
      <button className="btn" onClick={() => { onClose(); go('rooms'); }}>{L('القاعات والبيئات', 'Halls & environments')}</button>
      <label className="slider"><span>🌐 {L('اللغة', 'Language')}</span><select value={o.lang} aria-label="language" onChange={(e) => put('lang', e.target.value)}><option value="ar">العربية</option><option value="en">English</option></select></label>
      <label className="slider"><span>🌍 {L('خادم اللعب', 'Game server')}</span><input className="server" dir="ltr" type="url" defaultValue={o.server || ''} placeholder={L('اتركه فارغاً دون إنترنت', 'empty = offline only')} aria-label={L('خادم اللعب', 'Game server')} onBlur={(e) => put('server', e.target.value.trim())} /></label>
      <button className="btn red" onClick={() => { if (!sure) return setSure(true); set({ ...S.fresh(), settings: o }); setSure(false); onClose(); }}>{sure ? L('اضغط مرة أخرى لمسح كل التقدم', 'Tap again to erase everything') : L('مسح التقدم', 'Reset progress')}</button>
      <p className="hint" style={{ textAlign: 'center', marginTop: 10 }}>{L('إعداد وتطوير: صادق الظاهري', 'Prepared & developed by Sadiq Al-Zahiri')}</p>
      <button className="btn gold" onClick={onClose}>{L('تم', 'Done')}</button>
    </Modal>
  );
}
