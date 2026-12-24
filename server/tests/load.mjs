// اختبار حمل: مئات اللاعبين المتزامنين يضربون معاً؛ يقيس زمن رد الخادم
import fs from 'node:fs';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { client } from './client.mjs';

const PAIRS = +process.env.PAIRS || 250, ROUNDS = +process.env.ROUNDS || 6, THINK = +process.env.THINK || 8000, PORT = 8931, dbFile = '/tmp/ucb-load.db';
for (const x of ['', '-wal', '-shm']) fs.rmSync(dbFile + x, { force: true });
if (process.argv[2] === 'server') {
  const { createServer } = await import('../app.js');
  await createServer({ port: PORT, dbFile, registerPerHour: 1e9 });
  process.send('ready');
  process.on('message', () => { process.send({ mem: process.memoryUsage().rss, cpu: process.cpuUsage() }); });
} else {
  const srv = fork(fileURLToPath(import.meta.url), ['server']);
  await new Promise((r) => srv.once('message', r));
  const sleep = (t) => new Promise((r) => setTimeout(r, t)), times = [];
  let errors = {}, finished = 0;
  const t0 = Date.now();
  await Promise.all(Array.from({ length: PAIRS }, async (_, i) => {
    await sleep((i / PAIRS) * 4000);
    const P = [client(PORT), client(PORT)], game = ['carrom', '8ball', '9ball'][i % 3];
    for (const [k, c] of P.entries()) await c.req('register', { name: `load ${i} ${k}` });
    const { code } = await P[0].req('room.create', { game });
    await P[1].req('room.join', { code });
    const m0 = await P[0].next('match', 60000), m1 = await P[1].next('match', 60000);
    const S = []; S[m0.seat] = P[0]; S[m1.seat] = P[1];
    let { state, n, id } = m0;
    for (let r = 0; r < ROUNDS && !state.over; r++) {
      await sleep(THINK * (0.5 + Math.random()));
      const shot = { angle: Math.random() * 6.28, power: 0.3 + Math.random() * 0.7, t: 0 }, start = performance.now();
      const res = await S[state.turn].req('shot', { match: id, n, shot });
      if (res.error) { errors[res.error] = (errors[res.error] || 0) + 1; if (res.error === 'not_your_turn') console.log('DBG', JSON.stringify({ game, r, n, turn: state.turn, seats: [m0.seat, m1.seat], srv: S[0].inbox.concat(S[1].inbox).map((x) => [x.t, x.n, x.state?.turn, x.reason]) })); continue; }
      times.push(performance.now() - start);
      const ev = await S[0].next('shot', 60000); await S[1].next('shot', 60000);
      state = ev.state; n = ev.n;
    }
    finished++;
  }));
  times.sort((a, b) => a - b);
  srv.send('stats');
  const st = await new Promise((r) => srv.once('message', r));
  const pct = (p) => Math.round(times[Math.floor((times.length - 1) * p)]);
  console.log({ players: PAIRS * 2, matches: finished, shots: times.length, errors, seconds: Math.round((Date.now() - t0) / 1000), ms: { p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: pct(1) }, serverCpuSeconds: Math.round((st.cpu.user + st.cpu.system) / 1e6), serverMemMB: Math.round(st.mem / 1e6) });
  srv.kill(); process.exit(0);
}
