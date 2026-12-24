import WebSocket from 'ws';
export function client(port) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`), waiting = new Map(), inbox = [], listeners = [];
  let rid = 0;
  ws.on('message', (b) => {
    const m = JSON.parse(b);
    if (m.t === 'res') { waiting.get(m.rid)?.(m); waiting.delete(m.rid); return; }
    inbox.push(m); listeners.splice(0).forEach((f) => f());
  });
  const c = {
    ws, inbox,
    open: new Promise((r) => ws.on('open', r)),
    async req(t, data = {}) { await c.open; const id = ++rid; return new Promise((r) => { waiting.set(id, r); ws.send(JSON.stringify({ t, rid: id, ...data })); }); },
    async next(type, timeout = 8000) {
      const end = Date.now() + timeout;
      for (;;) {
        const i = inbox.findIndex((m) => m.t === type);
        if (i >= 0) return inbox.splice(i, 1)[0];
        if (Date.now() > end) throw new Error('no event ' + type);
        await new Promise((r) => { listeners.push(r); setTimeout(r, 100); });
      }
    },
    close: () => new Promise((r) => { if (ws.readyState === 3) return r(); ws.on('close', r); ws.close(); }),
  };
  return c;
}
