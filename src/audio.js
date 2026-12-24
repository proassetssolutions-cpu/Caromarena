// كل الأصوات مولّدة داخل اللعبة (WebAudio): لا ملفات ولا حقوق
let ctx, sfxGain, musicGain, noise, timer, step = 0;
const vol = { sfx: 0.8, music: 0.35 };
export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctx = new C(); sfxGain = ctx.createGain(); musicGain = ctx.createGain();
    sfxGain.connect(ctx.destination); musicGain.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setVolume(vol); timer = setInterval(music, 420);
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
}
export function setVolume(v) { Object.assign(vol, v); if (ctx) { sfxGain.gain.value = vol.sfx; musicGain.gain.value = vol.music * 0.35; } }
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
function tone(f, dur, { type = 'sine', v = 0.3, at = 0, to, out = sfxGain } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(f, dur, v, q = 1, at = 0) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(sfxGain); s.start(t); s.stop(t + dur + 0.02);
}
let last = 0;
export function sfx(name, speed = 200, carrom = false) {
  if (!ctx || ctx.state !== 'running' || !vol.sfx) return;
  const k = Math.min(1, 0.12 + speed / 380);
  if (name === 'hit') { if (ctx.currentTime - last < 0.012) return; last = ctx.currentTime; hiss(carrom ? 2300 : 3600, 0.05, k * 0.9, 2); tone(carrom ? 900 : 1900, 0.04, { v: k * 0.25 }); }
  else if (name === 'rail') { hiss(420, 0.09, k * 0.6, 0.8); tone(150, 0.09, { v: k * 0.3, to: 90 }); }
  else if (name === 'pot') { tone(230, 0.22, { v: 0.5, to: 70 }); hiss(700, 0.18, 0.35, 0.7); tone(880, 0.12, { v: 0.12, at: 0.09 }); }
  else if (name === 'strike') { hiss(carrom ? 1500 : 2600, 0.07, k, 1.5); tone(carrom ? 420 : 320, 0.08, { v: k * 0.4, to: 120 }); }
  else if (name === 'click') tone(620, 0.07, { type: 'triangle', v: 0.2, to: 900 });
  else if (name === 'error') tone(220, 0.2, { type: 'sawtooth', v: 0.12, to: 120 });
  else if (name === 'coin') [988, 1319].forEach((f, i) => tone(f, 0.18, { type: 'triangle', v: 0.2, at: i * 0.08 }));
  else if (name === 'chest') { hiss(900, 0.5, 0.3, 0.5); [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, { type: 'triangle', v: 0.22, at: 0.15 + i * 0.09 })); }
  else if (name === 'win') [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: 'triangle', v: 0.25, at: i * 0.13 }));
  else if (name === 'lose') [392, 349, 311, 262].forEach((f, i) => tone(f, 0.4, { type: 'sine', v: 0.25, at: i * 0.18 }));
}
const CHORDS = [[220, 262, 330], [175, 220, 262], [262, 330, 392], [196, 247, 294]];
function music() {
  if (!ctx || ctx.state !== 'running' || !vol.music) return;
  const c = CHORDS[Math.floor(step / 8) % 4];
  if (step % 8 === 0) c.forEach((f) => tone(f / 2, 3.2, { v: 0.16, out: musicGain }));
  tone(c[[0, 1, 2, 1, 0, 2, 1, 2][step % 8]] * 2, 0.5, { type: 'triangle', v: 0.09, out: musicGain });
  step++;
}
