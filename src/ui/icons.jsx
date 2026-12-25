import React from 'react';
const P = {
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  cart: 'M3 4h2l2.4 11h10.4l2.2-8H6M9 20h.01M17 20h.01', cup: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 20h8',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 3.6-6 8-6s8 2 8 6', gear: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 12l2 1-2 4-2-1-2 1.500V20h-6v-2.500L7 16l-2 1-2-4 2-1v-1L3 10l2-4 2 1 2-1.500V3h6v2.500L17 7l2-1 2 4-2 1z',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 3 9.500 3S12 7 12 7zm0 0c3 0 5-4 2.500-4S12 7 12 7z', map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14',
  pad: 'M7 8h10a5 5 0 0 1 5 5c0 6-3 6-6 2H8c-3 4-6 4-6-2a5 5 0 0 1 5-5zM7 11v3M5.500 12.500h3M16 12h.01M18 14h.01', back: 'M15 5l-7 7 7 7',
  cam: 'M3 8l4 1 2-3h6l2 3 4-1v10l-4-1-2 3H9l-2-3-4 1zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11v2M11 12h2',
  reset: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5M12 8v4l3 2',
  hand: 'M8 12V6a1.500 1.500 0 0 1 3 0v5M11 11V4.500a1.500 1.500 0 0 1 3 0V11M14 11V6a1.500 1.500 0 0 1 3 0v8c0 4-2 6-5 6s-4-1-6-5l-1.500-3a1.500 1.500 0 0 1 2.500-1.500L8 12',
  crown: 'M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10z',
  book: 'M4 5c3-1 5-1 8 1 3-2 5-2 8-1v13c-3-1-5-1-8 1-3-2-5-2-8-1zM12 6v13',
  eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  pause: 'M8 5v14M16 5v14', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', replay: 'M4 12a8 8 0 1 0 2.500-5.800M4 4v5h5', close: 'M6 6l12 12M18 6 6 18', play: 'M7 4l13 8-13 8z', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3', left: 'M14 6l-6 6 6 6', right: 'M10 6l6 6-6 6',
};
export const Icon = ({ n, s = 28, fill }) => <svg width={s} height={s} viewBox="0 0 24 24" fill={fill || n === 'play' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>;
export const Coin = ({ s = 26 }) => <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#f7b723" stroke="#a86a00" strokeWidth="1.5" /><circle cx="12" cy="12" r="7.500" fill="#ffd45a" /><path d="M12 6.500l1.600 3.600 3.900.400-2.900 2.600.800 3.900-3.400-2-3.400 2 .800-3.900-2.900-2.600 3.900-.400z" fill="#c98a0c" /></svg>;
export const Gem = ({ s = 26 }) => <svg width={s} height={s} viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l5 7-11 12L1 10z" fill="#2fa8ff" /><path d="M6 3l3 7h6l3-7zM1 10h8l3 12z" fill="#8fe0ff" /><path d="M9 10h6l-3 12z" fill="#53c4ff" /></svg>;
export const Trophy = ({ color = '#ffc73a', s = 80 }) => (
  <svg width={s} height={s} viewBox="0 0 64 64" aria-hidden="true">
    <path d="M14 8h36v10c0 13-8 21-18 21S14 31 14 18z" fill={color} /><path d="M20 10h8v8c0 8 2 14 4 17-7-1-12-8-12-17z" fill="#fff" opacity=".35" />
    <path d="M14 12H6c0 10 4 16 12 17M50 12h8c0 10-4 16-12 17" fill="none" stroke={color} strokeWidth="4" /><path d="M28 38h8v9h-8z" fill={color} /><path d="M19 47h26l3 11H16z" fill={color} /><path d="M19 47h26v4H19z" fill="#000" opacity=".2" />
  </svg>
);
export const Badge = ({ color, s = 56, on }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" style={{ opacity: on ? 1 : 0.3 }} aria-hidden="true"><path d="M24 2l19 9v16c0 10-9 16-19 20C14 43 5 37 5 27V11z" fill={color} stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" /><path d="M24 12l3.500 7.500 8 1-6 5.500 1.700 8-7.200-4.200-7.200 4.200 1.700-8-6-5.500 8-1z" fill="#fff" opacity=".85" /></svg>
);
