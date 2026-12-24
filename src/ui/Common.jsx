import React from 'react';
import { Icon, Coin, Gem } from './icons.jsx';
import { AV } from './art.js';
import { levelOf } from '../meta/save.js';
import { FRAMES, byId } from '../meta/catalog.js';
import { L, num } from '../i18n.js';

export const Avatar = ({ s, size = 72, i }) => <span className="avatar" style={{ width: size, height: size, borderColor: byId(FRAMES, s.frame).color }}><img src={AV[i ?? +s.avatar.slice(2)]} alt="" /></span>;
export function Wallet({ s }) {
  return <div className="wallet" dir="ltr"><span><Coin /><b data-testid="coins">{num(s.coins)}</b></span><span><Gem /><b data-testid="gems">{num(s.gems)}</b></span></div>;
}
export function XP({ s }) {
  const l = levelOf(s.xp);
  return <div className="xp" dir="ltr"><b>Lv. {l.level}</b><div><i style={{ width: (l.into / l.need) * 100 + '%' }} /><small>{l.into} / {l.need}</small></div></div>;
}
export function Screen({ title, s, onBack, children, className = '' }) {
  return (
    <main className={'screen ' + className}>
      <header>
        <button className="iconbtn" aria-label={L('رجوع', 'Back')} onClick={onBack}><Icon n="back" /></button>
        <h1 className="ribbon">{title}</h1>
        {s ? <Wallet s={s} /> : <span />}
      </header>
      {children}
    </main>
  );
}
export const Price = ({ coins, gems }) => <span className="price" dir="ltr">{coins != null && coins !== 0 && <span><Coin s={18} />{num(coins)}</span>}{gems ? <span><Gem s={18} />{num(gems)}</span> : null}</span>;
export const Modal = ({ children, onClose }) => <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose?.()}><div className="panel small" role="dialog">{children}</div></div>;
