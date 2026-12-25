// شاشة اللعب عبر الإنترنت: الحساب، المطابقة، الغرف الخاصة، الأصدقاء، الترتيب
import React, { useEffect, useState } from 'react';
import { Screen, Modal } from './Common.jsx';
import { AV } from './art.js';
import { net } from '../net.js';
import { L } from '../i18n.js';

import { REGIONS, REGION_IDS } from '../engine/regional.js';
export const GAMES = () => [['carrom', L('الكيرم الكلاسيكي', 'Classic Carrom')], ['8ball', '\u200E8 Ball'], ['9ball', '\u200E9 Ball'], ...REGION_IDS.map((id) => [id, L(REGIONS[id].short.ar, REGIONS[id].short.en) + ' ' + L('ضخم', 'Giant')])];
const RKEYS = [['billiards', L('البلياردو', 'Billiards')], ['carrom', L('الكلاسيكي', 'Classic')], ...REGION_IDS.map((id) => [id, L(REGIONS[id].short.ar, REGIONS[id].short.en)])];
export const PRESET = () => [L('👋 مرحباً', '👋 Hello'), L('👏 ضربة رائعة', '👏 Great shot'), L('🍀 بالتوفيق', '🍀 Good luck'), L('😅 أوه!', '😅 Oops!'), L('🤝 لعبة جيدة', '🤝 Good game'), L('⏳ لحظة من فضلك', '⏳ One moment')];
export const errorText = (code) => ({
  name_taken: L('الاسم محجوز', 'Name is taken'), bad_name: L('الاسم من ٣ إلى ١٦ حرفاً أو رقماً', 'Name: 3–16 letters or digits'), bad_token: L('رمز الاستعادة غير صحيح', 'Wrong recovery code'),
  no_room: L('لا توجد غرفة بهذا الرمز', 'No room with that code'), own_room: L('هذه غرفتك أنت', 'That is your own room'), no_user: L('لم نجد لاعباً بهذا الاسم', 'No such player'),
  already_friends: L('أنتما صديقان بالفعل', 'Already friends'), peer_gone: L('اللاعب غير متاح الآن', 'Player is not available'), already_playing: L('لديك مباراة جارية', 'You are already in a match'),
  offline: L('لا اتصال بالخادم', 'No connection to server'), too_many_accounts: L('حسابات كثيرة، حاول لاحقاً', 'Too many accounts, try later'), expired: L('انتهت المهلة', 'Expired'), maintenance: L('الخادم في الصيانة مؤقتاً', 'Server under maintenance'),
}[code] || L('تعذر تنفيذ الطلب', 'Request failed'));

export function useNet() {
  const [, tick] = useState(0);
  useEffect(() => { const up = () => tick((v) => v + 1); const off = [net.on('status', up), net.on('me', up)]; up(); return () => off.forEach((f) => f()); }, []);
  return net;
}

export default function Online({ s, go }) {
  useNet();
  const [tab, setTab] = useState('play'), [msg, setMsg] = useState(''), [name, setName] = useState(s.name || ''), [code, setCode] = useState(''), [token, setToken] = useState('');
  const [wait, setWait] = useState(null), [friends, setFriends] = useState([]), [friend, setFriend] = useState(''), [game, setGame] = useState('8ball');
  const [board, setBoard] = useState([]), [boardGame, setBoardGame] = useState('billiards'), [sure, setSure] = useState(false), [shown, setShown] = useState(false), [announce, setAnnounce] = useState('');
  const run = (p) => { setMsg(''); return p.catch((e) => { setMsg(errorText(e.message)); setWait(null); }); };
  const me = net.me;
  useEffect(() => net.on('friends', (m) => setFriends(m.list)), []);
  useEffect(() => { if (me) net.refresh().catch(() => {}); }, []);
  useEffect(() => {
    const base = (net.url || '').replace(/^ws/, 'http').replace(/\/ws$/, '');
    if (base) fetch(`${base}/settings`).then((r) => r.json()).then((j) => setAnnounce(j.announcement || '')).catch(() => {});
  }, [net.url]);
  useEffect(() => {
    if (!me) return;
    if (tab === 'friends') run(net.request('friends').then((r) => setFriends(r.list)));
    if (tab === 'board') run(net.request('leaderboard', { game: boardGame }).then((r) => setBoard(r.list)));
  }, [tab, boardGame, me?.id]);
  // مغادرة الشاشة تلغي الانتظار
  useEffect(() => () => { net.request('leave').catch(() => {}); }, []);

  const quick = (g) => run(net.request('queue', { game: g }).then(() => setWait({ kind: 'queue', game: g })));
  const room = () => run(net.request('room.create', { game }).then((r) => setWait({ kind: 'room', game, code: r.code })));
  const cancel = () => { setWait(null); net.request('leave').catch(() => {}); };

  let body;
  if (net.status !== 'open') body = <div className="panel net"><p>{net.status === 'connecting' ? L('جارٍ الاتصال بالخادم…', 'Connecting…') : net.status === 'replaced' ? L('فُتح حسابك على جهاز آخر', 'Your account was opened on another device') : L('لا اتصال بالخادم. نعيد المحاولة تلقائياً.', 'No connection. Retrying automatically.')}</p><p dir="ltr"><small>{net.url}</small></p>{net.status === 'replaced' && <button className="btn gold" onClick={() => net.connect(net.url)}>{L('العب من هنا', 'Play here')}</button>}</div>;
  else if (!me) body = (
    <div className="panel net">
      <h3>{L('اختر اسماً لا يشبه أحداً', 'Pick a unique name')}</h3>
      <div className="row"><input value={name} maxLength={16} placeholder={L('اسم اللاعب', 'Player name')} aria-label={L('اسم اللاعب', 'Player name')} onChange={(e) => setName(e.target.value)} /><button className="btn gold" onClick={() => run(net.register(name, +s.avatar.slice(2)))}>{L('إنشاء الحساب', 'Create account')}</button></div>
      <div className="row"><input dir="ltr" value={token} placeholder={L('رمز الاستعادة', 'Recovery code')} aria-label={L('رمز الاستعادة', 'Recovery code')} onChange={(e) => setToken(e.target.value)} /><button className="btn" onClick={() => run(net.login(token.trim()))}>{L('استعادة حساب', 'Restore account')}</button></div>
      <p className="hint">{L('الحساب محفوظ على الخادم: اسمك وتصنيفك وأصدقاؤك. لا نطلب بريداً ولا رقم هاتف.', 'The server stores your name, rating and friends. No email or phone needed.')}</p>
      {msg && <p className="err" role="alert">{msg}</p>}
    </div>
  );
  else body = (
    <>
      {announce && <p className="announce" role="status">📢 {announce}</p>}
      <div className="tabs">{[['play', L('العب', 'Play')], ['friends', L('الأصدقاء', 'Friends')], ['board', L('الترتيب', 'Ranking')], ['account', L('حسابي', 'Account')]].map(([id, t]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => { setTab(id); setMsg(''); }}>{t}</button>)}</div>
      {msg && <p className="err" role="alert">{msg}</p>}
      {tab === 'play' && (
        <div className="net-cols">
          <div className="panel net">
            <h3>{L('مباراة مصنفة', 'Ranked match')}</h3>
            <p><b>{me.name}</b></p>
            <p className="rates">{RKEYS.map(([k, t]) => <span key={k}>{t}: <b>{(me[k] || {}).rating ?? '—'}</b></span>)}</p>
            {GAMES().map(([g, t]) => <button key={g} className="btn gold" onClick={() => quick(g)}>{t}</button>)}
          </div>
          <div className="panel net">
            <h3>{L('غرفة خاصة (ودية)', 'Private room (unranked)')}</h3>
            <div className="row seg-row">{GAMES().map(([g, t]) => <button key={g} className={'btn' + (game === g ? ' gold' : '')} aria-pressed={game === g} onClick={() => setGame(g)}>{t}</button>)}</div>
            <button className="btn" onClick={room}>{L('إنشاء غرفة', 'Create room')}</button>
            <div className="row"><input dir="ltr" inputMode="numeric" maxLength={6} value={code} placeholder={L('رمز الغرفة', 'Room code')} aria-label={L('رمز الغرفة', 'Room code')} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /><button className="btn gold" onClick={() => run(net.request('room.join', { code }))}>{L('انضمام', 'Join')}</button></div>
          </div>
        </div>
      )}
      {tab === 'friends' && (
        <div className="panel net wide">
          <div className="row"><input value={friend} maxLength={16} placeholder={L('اسم صديقك', "Friend's name")} aria-label={L('اسم صديقك', "Friend's name")} onChange={(e) => setFriend(e.target.value)} /><button className="btn gold" onClick={() => run(net.request('friend.add', { name: friend }).then((r) => { setFriends(r.list); setFriend(''); }))}>{L('إضافة', 'Add')}</button></div>
          <div className="row seg-row">{GAMES().map(([g, t]) => <button key={g} className={'btn' + (game === g ? ' gold' : '')} onClick={() => setGame(g)}>{t}</button>)}</div>
          <div className="list">
            {!friends.length && <p className="hint">{L('لا أصدقاء بعد', 'No friends yet')}</p>}
            {friends.map((f) => (
              <div className="frow" key={f.id}>
                <img src={AV[f.avatar]} alt="" /><b>{f.name}</b>
                <small>{f.status === 'sent' ? L('بانتظار قبوله', 'Pending') : f.status === 'received' ? L('يريد صداقتك', 'Wants to be friends') : f.busy ? L('في مباراة', 'In a match') : f.online ? L('🟢 متصل', '🟢 Online') : L('غير متصل', 'Offline')}</small>
                {f.status === 'received' && <button className="btn gold" onClick={() => run(net.request('friend.accept', { id: f.id }).then((r) => setFriends(r.list)))}>{L('قبول', 'Accept')}</button>}
                {f.status === 'ok' && f.online && !f.busy && <button className="btn gold" onClick={() => run(net.request('invite', { id: f.id, game }).then((r) => setWait({ kind: 'room', game, code: r.code, friend: f.name })))}>{L('دعوة', 'Invite')}</button>}
                <button className="btn" onClick={() => run(net.request('friend.remove', { id: f.id }).then((r) => setFriends(r.list)))}>{L('حذف', 'Remove')}</button>
                <button className="btn red" onClick={() => run(net.request('block', { id: f.id }).then((r) => setFriends(r.list)))}>{L('حظر', 'Block')}</button>
              </div>
            ))}
          </div>
        </div>
      )}
      {tab === 'board' && (
        <div className="panel net wide">
          <div className="row seg-row">{RKEYS.map(([g, t]) => <button key={g} className={'btn' + (boardGame === g ? ' gold' : '')} aria-pressed={boardGame === g} onClick={() => setBoardGame(g)}>{t}</button>)}</div>
          <div className="list">
            {!board.length && <p className="hint">{L('لا مباريات مصنفة بعد', 'No ranked matches yet')}</p>}
            {board.map((p, i) => <div className={'frow' + (p.id === me.id ? ' mine' : '')} key={p.id}><b>{i + 1}</b><img src={AV[p.avatar]} alt="" /><b>{p.name}</b><small dir="ltr">{p.wins}/{p.games}</small><b>{p.rating}</b></div>)}
          </div>
        </div>
      )}
      {tab === 'account' && (
        <div className="panel net wide">
          <h3>{me.name}</h3>
          <p>{L('رمز استعادة حسابك. احفظه ولا تعطه لأحد:', 'Your recovery code. Keep it private:')}</p>
          {shown ? <p dir="ltr" className="token">{net.token()}</p> : <button className="btn" onClick={() => setShown(true)}>{L('إظهار الرمز', 'Show code')}</button>}
          <button className="btn red" onClick={() => { if (!sure) return setSure(true); setSure(false); run(net.request('delete').then(() => net.forget())); }}>{sure ? L('اضغط مرة أخرى: الحذف نهائي', 'Tap again: this is permanent') : L('حذف الحساب وبياناته', 'Delete account and data')}</button>
        </div>
      )}
    </>
  );
  return (
    <Screen title={L('أونلاين', 'Online')} onBack={() => go('home')} className="online">
      {body}
      {wait && net.status === 'open' && (
        <Modal>
          <h2 className="ribbon">{wait.kind === 'queue' ? L('نبحث عن منافس…', 'Finding an opponent…') : L('بانتظار صديقك', 'Waiting for your friend')}</h2>
          <p><b>{GAMES().find((g) => g[0] === wait.game)[1]}</b></p>
          {wait.kind === 'room' && !wait.friend && <><p>{L('أعط صديقك هذا الرمز:', 'Give your friend this code:')}</p><p className="code" dir="ltr" data-testid="room">{wait.code}</p></>}
          {wait.friend && <p>{wait.friend}</p>}
          <button className="btn red" onClick={cancel}>{L('إلغاء', 'Cancel')}</button>
        </Modal>
      )}
    </Screen>
  );
}
