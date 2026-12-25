// الاتصال بخادم اللعب: إعادة اتصال تلقائية ورمز دخول محفوظ لكل خادم
const KEY = 'ucb.net.v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* */ } };

/* عنوان الخادم: من الإعدادات، أو الخادم الذي قدّم الصفحة نفسه */
export function serverUrl(setting) {
  let v = (setting || '').trim().replace(/\/+$/, '');
  if (!v) return window.UCB_SERVER ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` : '';
  if (!/^wss?:\/\//.test(v)) v = (/^(\d+\.){3}\d+|^localhost/.test(v) ? 'ws://' : 'wss://') + v.replace(/^https?:\/\//, '');
  return v + '/ws';
}

export const net = {
  url: '', ws: null, me: null, status: 'off', rid: 0, waiting: new Map(), handlers: new Map(), retry: 0,
  on(t, f) { const set = this.handlers.get(t) || new Set(); set.add(f); this.handlers.set(t, set); return () => set.delete(f); },
  emit(t, data) { this.handlers.get(t)?.forEach((f) => f(data)); },
  hasAccount() { return !!read()[this.url]; },
  token() { return read()[this.url] || ''; },
  setStatus(s) { this.status = s; this.emit('status', s); },
  connect(url) {
    if (url === this.url && this.ws && this.ws.readyState <= 1) return;
    this.close(); this.url = url;
    if (!url) return;
    this.setStatus('connecting');
    let ws;
    try { ws = new WebSocket(url); } catch { return this.setStatus('offline'); }
    this.ws = ws;
    ws.onopen = async () => {
      this.retry = 0; this.setStatus('open');
      this.ping = setInterval(() => this.request('ping').catch(() => {}), 20000);
      if (this.token()) await this.login(this.token()).catch(() => {});
      this.syncGrants().catch(() => {});
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t !== 'res') return this.emit(m.t, m);
      const w = this.waiting.get(m.rid); this.waiting.delete(m.rid);
      if (w) m.error ? w.reject(new Error(m.error)) : w.resolve(m);
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return;
      clearInterval(this.ping); this.ws = null; this.me = null; this.emit('me', null);
      this.waiting.forEach((w) => w.reject(new Error('offline'))); this.waiting.clear();
      this.setStatus(e.code === 4001 ? 'replaced' : 'offline');
      if (e.code !== 4001) this.timer = setTimeout(() => this.connect(url), Math.min(10000, 1000 * 2 ** this.retry++));
    };
  },
  close() {
    clearTimeout(this.timer); clearInterval(this.ping);
    const ws = this.ws; this.ws = null; this.me = null; ws?.close(); this.setStatus('off');
  },
  request(t, data = {}) {
    if (this.ws?.readyState !== 1) return Promise.reject(new Error('offline'));
    const rid = ++this.rid;
    return new Promise((resolve, reject) => {
      this.waiting.set(rid, { resolve, reject });
      this.ws.send(JSON.stringify({ ...data, t, rid }));
      setTimeout(() => { if (this.waiting.delete(rid)) reject(new Error('offline')); }, 12000);
    });
  },
  setMe(me) { this.me = me; this.emit('me', me); },
  async register(name, avatar) { const r = await this.request('register', { name, avatar }); write({ ...read(), [this.url]: r.token }); this.setMe(r.me); this.syncGrants().catch(() => {}); },
  async login(token) { const r = await this.request('login', { token }); write({ ...read(), [this.url]: token }); this.setMe(r.me); this.syncGrants().catch(() => {}); },
  async refresh() { if (this.me) this.setMe((await this.request('me')).me); },
  /* جلب منح المالك المعلّقة لهذا اللاعب (تُطبَّق في الحفظ مرة واحدة) */
  async syncGrants(after = 0) {
    if (!this.me || !this.token()) return;
    const base = this.url.replace(/^ws/, 'http').replace(/\/ws$/, '');
    const r = await fetch(`${base}/admin/api/grants?user=${this.me.id}&after=${after | 0}`, { headers: { 'x-player-token': this.token() } });
    if (!r.ok) return;
    const { grants } = await r.json();
    if (grants?.length) this.emit('grants', grants);
  },
  forget() { const all = read(); delete all[this.url]; write(all); this.me = null; this.emit('me', null); },
};
