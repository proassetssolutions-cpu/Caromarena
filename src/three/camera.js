// الكاميرا الحرة: منظور الجلوس الحقيقي، التدوير بإصبع، التقريب بإصبعين، المنظر العلوي، وإعادة الضبط
// حركة الكاميرا لا تمس اتجاه الضربة ولا الفيزياء: هنا لا يُقرأ ولا يُكتب أي شيء من المباراة
export const VIEWS = ['seated', 'angle', 'top', 'free'];
export const VIEW_LABEL = { seated: ['منظور الجلوس', 'Seated view'], angle: ['كاميرا مائلة', 'Angled view'], top: ['من الأعلى', 'Top view'], free: ['كاميرا حرة', 'Free camera'] };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* الحالة: yaw (زاوية الدوران حول الطاولة)، pitch (الارتفاع بالراديان)، zoom (1 = كامل الطاولة، أصغر = أقرب)، pan [x, z] */
export class CameraRig {
  constructor() { this.view = 'angle'; this.yaw = 0; this.zoom = 1; this.pan = [0, 0]; this.sens = 1; this.custom = false; }
  /* اتجاه الجالس في مقعده: yawOfSeat(0) = 0 أسفل، 1 = π أعلى، 2 و 3 = يمين ويسار */
  preset(view, base = 0) {
    this.view = view; this.custom = false; this.pan = [0, 0]; this.yaw = 0;
    this.zoom = view === 'seated' ? 1 : 1;
    void base;
  }
  reset() { const v = this.view; this.preset(v === 'free' ? 'seated' : v); }
  rotate(dx, dy) {
    const s = this.sens;
    this.yaw -= (dx * 0.006) * s;
    if (dy) this.pitchOffset = clamp((this.pitchOffset || 0) - dy * 0.004 * s, -0.5, 0.6);
    this.custom = true; if (this.view === 'top') this.view = 'free';
  }
  /* k > 1 تقريب (العدسة تقترب)، k < 1 إبعاد */
  dolly(k) { this.zoom = clamp(this.zoom / k, 0.4, 1.8); this.custom = true; }
  panBy(dx, dy, scale) { const a = this.yaw, c = Math.cos(a), s = Math.sin(a); this.pan = [clamp(this.pan[0] - (dx * c + dy * s) * scale, -1, 1), clamp(this.pan[1] - (-dx * s + dy * c) * scale, -1, 1)]; this.custom = true; }
  /* الزاوية والارتفاع المطلوبان لكل منظور */
  pitchFor(base) {
    const off = this.pitchOffset || 0;
    if (this.view === 'top') return 1.555;
    if (this.view === 'seated') return clamp(base + off, 0.16, 1.2);
    if (this.view === 'free') return clamp(0.72 + off, 0.2, 1.5);
    return clamp(base + off, 0.3, 1.5);
  }
}

/* إدارة الإصبعين على العنصر: يعيد دوالاً للربط بأحداث اللمس */
export function pinchState() { return { pts: new Map(), pinch: null }; }
export function pinchMove(st, id, x, y) {
  st.pts.set(id, [x, y]);
  if (st.pts.size < 2) return null;
  const [a, b] = [...st.pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const out = st.pinch ? { scale: d / st.pinch.d, mx: c[0] - st.pinch.c[0], my: c[1] - st.pinch.c[1] } : { scale: 1, mx: 0, my: 0 };
  st.pinch = { d, c };
  return out;
}
export function pinchEnd(st, id) { st.pts.delete(id); if (st.pts.size < 2) st.pinch = null; }
